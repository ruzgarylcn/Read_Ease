import { FontId, ThemeId } from './types';

export interface ThemeMeta {
  id: ThemeId;
  label: string;
  bg: string;
  text: string;
  contrastRatio: string;
  description: string;
}

export const THEMES: ThemeMeta[] = [
  {
    id: 'cream',
    label: 'Krem',
    bg: '#FAF3E0',
    text: '#2B2B2B',
    contrastRatio: '12.5:1',
    description: 'Varsayılan yumuşak okuma zemini',
  },
  {
    id: 'blue',
    label: 'Açık Mavi',
    bg: '#E8F0F8',
    text: '#1A2733',
    contrastRatio: '13.2:1',
    description: 'Göz yorgunluğunu azaltan serin ton',
  },
  {
    id: 'mint',
    label: 'Mint',
    bg: '#E6F2E6',
    text: '#1F2D1F',
    contrastRatio: '12.9:1',
    description: 'Sakin ve dengeli açık yeşil ton',
  },
  {
    id: 'dark',
    label: 'Koyu',
    bg: '#1E1E24',
    text: '#E8E6E0',
    contrastRatio: '13.4:1',
    description: 'Düşük ışıklı ortamlar için',
  },
];

export interface FontMeta {
  id: FontId;
  label: string;
  cssFamily: string;
  note: string;
}

export const FONTS: FontMeta[] = [
  {
    id: 'Times New Roman',
    label: 'Times New Roman',
    cssFamily: '"Times New Roman", Times, Georgia, serif',
    note: 'Orijinal metin varsayılan fontu (sistem)',
  },
  {
    id: 'OpenDyslexic',
    label: 'OpenDyslexic',
    cssFamily: '"OpenDyslexic", "Lexend", "Verdana", "Arial", sans-serif',
    note: 'Yerel paketlenmiş disleksi fontu',
  },
  {
    id: 'Lexend',
    label: 'Lexend',
    cssFamily: '"Lexend", "Atkinson Hyperlegible", "Verdana", sans-serif',
    note: 'Yerel paketlenmiş yüksek okunabilirlik',
  },
  {
    id: 'Atkinson Hyperlegible',
    label: 'Atkinson Hyperlegible',
    cssFamily: '"Atkinson Hyperlegible", "Verdana", "Arial", sans-serif',
    note: 'Ayrıştırıcı harf biçimleri',
  },
  {
    id: 'Verdana',
    label: 'Verdana',
    cssFamily: '"Verdana", "Arial", sans-serif',
    note: 'Sistem yedek fontu',
  },
  {
    id: 'Arial',
    label: 'Arial',
    cssFamily: '"Arial", "Helvetica", sans-serif',
    note: 'Sistem yedek fontu',
  },
  {
    id: 'Comic Sans MS',
    label: 'Comic Sans MS',
    cssFamily: '"Comic Sans MS", "Lexend", "Verdana", sans-serif',
    note: 'Farklılaşmış el yazısı benzeri harfler',
  },
];

export const DYSLEXIA_FONT_CSS =
  FONTS.find((f) => f.id === 'OpenDyslexic')!.cssFamily;

export function getFontCss(fontId: FontId): string {
  return FONTS.find((f) => f.id === fontId)?.cssFamily ?? FONTS[0].cssFamily;
}
