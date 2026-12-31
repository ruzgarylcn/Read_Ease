"""Yerel SQLite veritabanı katmanı (tüm kullanıcı verisi cihazda tutulur)."""

from __future__ import annotations

import sqlite3
from pathlib import Path
from typing import Any

DB_PATH = Path(__file__).resolve().parent.parent / "readease.db"


def get_connection(db_path: Path = DB_PATH) -> sqlite3.Connection:
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    return conn


def init_db(db_path: Path = DB_PATH) -> None:
    """Gerekli tabloları parametrik ve güvenli biçimde oluşturur."""
    with get_connection(db_path) as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS sessions (
                oturum_id TEXT PRIMARY KEY,
                ogrenci_kodu TEXT NOT NULL,
                tarih TEXT NOT NULL,
                metin_id TEXT NOT NULL,
                mod TEXT NOT NULL,
                seviye INTEGER NOT NULL,
                sure_sn INTEGER NOT NULL,
                kelime INTEGER NOT NULL,
                wpm INTEGER NOT NULL,
                quiz_dogru INTEGER,
                quiz_toplam INTEGER,
                memnuniyet INTEGER,
                olcum_tamam INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS library_texts (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                grade_label TEXT NOT NULL,
                subject TEXT NOT NULL,
                content TEXT NOT NULL,
                word_count INTEGER NOT NULL,
                source TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            """
        )
        # Eski veritabanları için güvenli kolon göçü
        table_info = conn.execute("PRAGMA table_info(sessions)").fetchall()
        existing_cols = {row["name"] for row in table_info}
        if "olcum_tamam" not in existing_cols:
            conn.execute("ALTER TABLE sessions ADD COLUMN olcum_tamam INTEGER NOT NULL DEFAULT 0")
            table_info = conn.execute("PRAGMA table_info(sessions)").fetchall()

        # Eski kurulumlarda quiz_dogru/quiz_toplam NOT NULL ise verileri koruyarak tabloyu yeniden kur
        needs_nullable_migration = any(
            row["name"] in ("quiz_dogru", "quiz_toplam") and row["notnull"] == 1
            for row in table_info
        )
        if needs_nullable_migration:
            conn.executescript(
                """
                CREATE TABLE sessions_new (
                    oturum_id TEXT PRIMARY KEY,
                    ogrenci_kodu TEXT NOT NULL,
                    tarih TEXT NOT NULL,
                    metin_id TEXT NOT NULL,
                    mod TEXT NOT NULL,
                    seviye INTEGER NOT NULL,
                    sure_sn INTEGER NOT NULL,
                    kelime INTEGER NOT NULL,
                    wpm INTEGER NOT NULL,
                    quiz_dogru INTEGER,
                    quiz_toplam INTEGER,
                    memnuniyet INTEGER,
                    olcum_tamam INTEGER NOT NULL DEFAULT 0
                );
                INSERT INTO sessions_new
                    (oturum_id, ogrenci_kodu, tarih, metin_id, mod, seviye, sure_sn, kelime, wpm, quiz_dogru, quiz_toplam, memnuniyet, olcum_tamam)
                SELECT
                    oturum_id, ogrenci_kodu, tarih, metin_id, mod, seviye, sure_sn, kelime, wpm, quiz_dogru, quiz_toplam, memnuniyet, olcum_tamam
                FROM sessions;
                DROP TABLE sessions;
                ALTER TABLE sessions_new RENAME TO sessions;
                """
            )
        conn.commit()


def save_session(row: dict[str, Any], db_path: Path = DB_PATH) -> None:
    with get_connection(db_path) as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO sessions
            (oturum_id, ogrenci_kodu, tarih, metin_id, mod, seviye, sure_sn, kelime, wpm, quiz_dogru, quiz_toplam, memnuniyet, olcum_tamam)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                row["oturum_id"],
                row["ogrenci_kodu"],
                row["tarih"],
                row["metin_id"],
                row["mod"],
                row["seviye"],
                row["sure_sn"],
                row["kelime"],
                row["wpm"],
                row["quiz_dogru"],
                row["quiz_toplam"],
                row.get("memnuniyet"),
                1 if row.get("olcum_tamam") == 1 else 0,
            ),
        )
        conn.commit()


def list_sessions(student_code: str | None = None, db_path: Path = DB_PATH) -> list[dict[str, Any]]:
    with get_connection(db_path) as conn:
        if student_code:
            cur = conn.execute(
                "SELECT * FROM sessions WHERE ogrenci_kodu = ? ORDER BY tarih DESC",
                (student_code,),
            )
        else:
            cur = conn.execute("SELECT * FROM sessions ORDER BY tarih DESC")
        return [dict(r) for r in cur.fetchall()]


def wipe_all_data(db_path: Path = DB_PATH) -> None:
    """Tüm yerel kullanıcı kayıtlarını kalıcı olarak temizler."""
    with get_connection(db_path) as conn:
        conn.execute("DELETE FROM sessions")
        conn.execute("DELETE FROM library_texts")
        conn.execute("DELETE FROM settings")
        conn.commit()
