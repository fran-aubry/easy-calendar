export interface GoogleFontOption {
  family: string;
  category: 'Serif' | 'Sans-serif' | 'Display & Script' | 'Monospace';
  fallback: string;
  weights?: number[];
}

export const GOOGLE_FONT_OPTIONS: GoogleFontOption[] = [
  // Serif
  { family: 'Fraunces', category: 'Serif', fallback: 'Georgia, serif', weights: [400, 500, 600, 700] },
  { family: 'Playfair Display', category: 'Serif', fallback: 'Georgia, serif', weights: [400, 500, 600, 700] },
  { family: 'Cormorant Garamond', category: 'Serif', fallback: 'Georgia, serif', weights: [400, 500, 600, 700] },
  { family: 'Lora', category: 'Serif', fallback: 'Georgia, serif', weights: [400, 500, 600, 700] },
  { family: 'Merriweather', category: 'Serif', fallback: 'Georgia, serif', weights: [400, 700] },
  { family: 'EB Garamond', category: 'Serif', fallback: 'Georgia, serif', weights: [400, 500, 600, 700] },
  { family: 'Libre Baskerville', category: 'Serif', fallback: 'Georgia, serif', weights: [400, 700] },
  { family: 'DM Serif Display', category: 'Serif', fallback: 'Georgia, serif', weights: [400] },
  { family: 'Bodoni Moda', category: 'Serif', fallback: 'Georgia, serif', weights: [400, 500, 600, 700] },
  { family: 'Cinzel', category: 'Serif', fallback: 'Georgia, serif', weights: [400, 500, 600, 700] },
  { family: 'Source Serif 4', category: 'Serif', fallback: 'Georgia, serif', weights: [400, 500, 600, 700] },
  { family: 'Bitter', category: 'Serif', fallback: 'Georgia, serif', weights: [400, 500, 600, 700] },
  { family: 'Noto Serif', category: 'Serif', fallback: 'Georgia, serif', weights: [400, 500, 600, 700] },

  // Sans-serif
  { family: 'Plus Jakarta Sans', category: 'Sans-serif', fallback: 'sans-serif', weights: [400, 500, 600, 700] },
  { family: 'Inter', category: 'Sans-serif', fallback: 'sans-serif', weights: [400, 500, 600, 700] },
  { family: 'DM Sans', category: 'Sans-serif', fallback: 'sans-serif', weights: [400, 500, 600, 700] },
  { family: 'Montserrat', category: 'Sans-serif', fallback: 'sans-serif', weights: [400, 500, 600, 700] },
  { family: 'Lato', category: 'Sans-serif', fallback: 'sans-serif', weights: [400, 700] },
  { family: 'Poppins', category: 'Sans-serif', fallback: 'sans-serif', weights: [400, 500, 600, 700] },
  { family: 'Outfit', category: 'Sans-serif', fallback: 'sans-serif', weights: [400, 500, 600, 700] },
  { family: 'Work Sans', category: 'Sans-serif', fallback: 'sans-serif', weights: [400, 500, 600, 700] },
  { family: 'Raleway', category: 'Sans-serif', fallback: 'sans-serif', weights: [400, 500, 600, 700] },
  { family: 'Nunito', category: 'Sans-serif', fallback: 'sans-serif', weights: [400, 500, 600, 700] },
  { family: 'Quicksand', category: 'Sans-serif', fallback: 'sans-serif', weights: [400, 500, 600, 700] },
  { family: 'Josefin Sans', category: 'Sans-serif', fallback: 'sans-serif', weights: [400, 500, 600, 700] },
  { family: 'Noto Sans', category: 'Sans-serif', fallback: 'sans-serif', weights: [400, 500, 600, 700] },

  // Display & Script
  { family: 'Abril Fatface', category: 'Display & Script', fallback: 'Georgia, serif', weights: [400] },
  { family: 'Caveat', category: 'Display & Script', fallback: 'cursive', weights: [400, 500, 600, 700] },
  { family: 'Dancing Script', category: 'Display & Script', fallback: 'cursive', weights: [400, 500, 600, 700] },
  { family: 'Pacifico', category: 'Display & Script', fallback: 'cursive', weights: [400] },
  { family: 'Great Vibes', category: 'Display & Script', fallback: 'cursive', weights: [400] },
  { family: 'Amatic SC', category: 'Display & Script', fallback: 'cursive', weights: [400, 700] },

  // Monospace
  { family: 'JetBrains Mono', category: 'Monospace', fallback: 'monospace', weights: [400, 500, 600, 700] },
  { family: 'Space Mono', category: 'Monospace', fallback: 'monospace', weights: [400, 700] },
  { family: 'IBM Plex Mono', category: 'Monospace', fallback: 'monospace', weights: [400, 500, 600, 700] },
  { family: 'Roboto Mono', category: 'Monospace', fallback: 'monospace', weights: [400, 500, 600, 700] },
];

export const FONT_CATEGORIES: Array<GoogleFontOption['category']> = [
  'Serif',
  'Sans-serif',
  'Display & Script',
  'Monospace',
];

export interface FontPairingPreset {
  id: string;
  name: string;
  monthFont: string;
  daysFont: string;
  numbersFont: string;
}

export const DEFAULT_FONTS = {
  monthFont: 'Fraunces',
  daysFont: 'Plus Jakarta Sans',
  numbersFont: 'Plus Jakarta Sans',
} as const;

export const FONT_PAIRING_PRESETS: FontPairingPreset[] = [
  {
    id: 'editorial',
    name: 'Atelier Editorial',
    monthFont: DEFAULT_FONTS.monthFont,
    daysFont: DEFAULT_FONTS.daysFont,
    numbersFont: DEFAULT_FONTS.numbersFont,
  },
  {
    id: 'classic-serif',
    name: 'Classic Serif',
    monthFont: 'Playfair Display',
    daysFont: 'Lora',
    numbersFont: 'Cormorant Garamond',
  },
  {
    id: 'modern-clean',
    name: 'Modern Clean',
    monthFont: 'Outfit',
    daysFont: 'Inter',
    numbersFont: 'DM Sans',
  },
  {
    id: 'handwritten',
    name: 'Handwritten',
    monthFont: 'Caveat',
    daysFont: 'Quicksand',
    numbersFont: 'Nunito',
  },
  {
    id: 'swiss-mono',
    name: 'Swiss Mono',
    monthFont: 'DM Serif Display',
    daysFont: 'Work Sans',
    numbersFont: 'JetBrains Mono',
  },
  {
    id: 'botanical-script',
    name: 'Botanical Script',
    monthFont: 'Dancing Script',
    daysFont: 'Lato',
    numbersFont: 'Playfair Display',
  },
];

const PRELOADED_FAMILIES = new Set([
  'Fraunces',
  'Plus Jakarta Sans',
  'JetBrains Mono',
]);

const loadedStylesheets = new Map<string, Promise<void>>();

export function getFontCssStack(family: string): string {
  const clean = family.trim() || 'Plus Jakarta Sans';
  const known = GOOGLE_FONT_OPTIONS.find(
    (f) => f.family.toLowerCase() === clean.toLowerCase()
  );
  const fallback = known?.fallback ?? 'sans-serif';
  return `"${clean}", ${fallback}`;
}

export function buildGoogleFontsHref(family: string): string {
  const clean = family.trim();
  const known = GOOGLE_FONT_OPTIONS.find(
    (f) => f.family.toLowerCase() === clean.toLowerCase()
  );
  const encoded = encodeURIComponent(known ? known.family : clean).replace(/%20/g, '+');

  if (known?.weights && known.weights.length > 0) {
    if (known.weights.length === 1 && known.weights[0] === 400) {
      return `https://fonts.googleapis.com/css2?family=${encoded}&display=swap`;
    }
    return `https://fonts.googleapis.com/css2?family=${encoded}:wght@${known.weights.join(';')}&display=swap`;
  }

  // For custom user-entered Google Font names, omit explicit weight axes so single-weight fonts don't 400
  return `https://fonts.googleapis.com/css2?family=${encoded}&display=swap`;
}

export function ensureGoogleFontLoaded(family: string): Promise<void> {
  const clean = family.trim();
  if (!clean || PRELOADED_FAMILIES.has(clean)) {
    return Promise.resolve();
  }

  const key = clean.toLowerCase();
  const existing = loadedStylesheets.get(key);
  if (existing) return existing;

  const promise = new Promise<void>((resolve) => {
    if (typeof document === 'undefined') {
      resolve();
      return;
    }

    const linkId = `gfont-${key.replace(/[^a-z0-9]+/g, '-')}`;
    if (document.getElementById(linkId)) {
      resolve();
      return;
    }

    const link = document.createElement('link');
    link.id = linkId;
    link.rel = 'stylesheet';
    link.href = buildGoogleFontsHref(clean);
    link.onload = () => resolve();
    link.onerror = () => resolve();
    document.head.appendChild(link);
  });

  loadedStylesheets.set(key, promise);
  return promise;
}

export async function waitForFontsReady(families: string[]): Promise<void> {
  const unique = Array.from(new Set(families.map((f) => f.trim()).filter(Boolean)));
  await Promise.all(unique.map((f) => ensureGoogleFontLoaded(f)));

  if (typeof document !== 'undefined' && document.fonts) {
    await Promise.all(
      unique.flatMap((family) => [
        document.fonts.load(`400 16px "${family}"`).catch(() => []),
        document.fonts.load(`600 16px "${family}"`).catch(() => []),
      ])
    );
    await document.fonts.ready;
  }
}
