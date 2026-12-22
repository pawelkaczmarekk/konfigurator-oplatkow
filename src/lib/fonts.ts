import { cache } from 'fabric';

// Te same czcionki, które ładuje layout i oferuje pełny konfigurator.
export const FONT_GROUPS: { label: string; fonts: string[] }[] = [
  { label: 'Ozdobne', fonts: ['Dancing Script', 'Lobster', 'Caveat', 'Pacifico', 'Kalam', 'Marck Script', 'Bad Script', 'Ruslan Display', 'Ruthie'] },
  { label: 'Eleganckie', fonts: ['Playfair Display', 'Cormorant Garamond', 'Lora', 'Merriweather', 'Cormorant', 'EB Garamond'] },
  { label: 'Podstawowe', fonts: ['Arial', 'Times New Roman', 'Georgia', 'Verdana', 'Courier New', 'Impact', 'Trebuchet MS'] },
];

const LAYOUT_FONTS = new Set(FONT_GROUPS.flatMap((g) => g.fonts));
const requested = new Map<string, Promise<void>>();

/** Szablony bywają zrobione czcionką spoza layoutu, taką dociągamy z Google Fonts. */
function requestStylesheet(family: string): Promise<void> {
  if (LAYOUT_FONTS.has(family)) return Promise.resolve();
  let request = requested.get(family);
  if (!request) {
    request = new Promise((resolve) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}&display=swap`;
      link.onload = link.onerror = () => resolve();
      document.head.appendChild(link);
    });
    requested.set(family, request);
  }
  return request;
}

/** Canvas mierzy litery w chwili rysowania, więc czcionka musi być wczytana wcześniej. */
export async function ensureFont(family: string) {
  try {
    await Promise.race([
      requestStylesheet(family).then(() =>
        Promise.all(['400', '700'].map((w) => document.fonts.load(`${w} 48px "${family}"`, 'Aąż')))
      ),
      new Promise((resolve) => setTimeout(resolve, 8000)),
    ]);
  } catch {
    // Brak czcionki nie może zablokować projektu, przeglądarka użyje zastępczej.
  }
  cache.clearFontCache(family);
}

/** Wczytuje wszystkie czcionki użyte w zapisanym projekcie. Wywołaj przed loadFromJSON. */
export async function ensureProjectFonts(json: { objects?: { fontFamily?: string }[] }) {
  const families = new Set((json.objects ?? []).flatMap((o) => o.fontFamily ?? []));
  await Promise.all([...families].map(ensureFont));
}
