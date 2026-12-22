import { cache } from 'fabric';

// Te same czcionki, które ładuje layout i oferuje pełny konfigurator.
export const FONT_GROUPS: { label: string; fonts: string[] }[] = [
  { label: 'Ozdobne', fonts: ['Dancing Script', 'Lobster', 'Caveat', 'Pacifico', 'Kalam', 'Marck Script', 'Bad Script', 'Ruslan Display', 'Ruthie'] },
  { label: 'Eleganckie', fonts: ['Playfair Display', 'Cormorant Garamond', 'Lora', 'Merriweather', 'Cormorant', 'EB Garamond'] },
  { label: 'Podstawowe', fonts: ['Arial', 'Times New Roman', 'Georgia', 'Verdana', 'Courier New', 'Impact', 'Trebuchet MS'] },
];

/** Canvas mierzy litery w chwili rysowania, więc czcionka musi być wczytana wcześniej. */
export async function ensureFont(family: string) {
  try {
    await Promise.race([
      Promise.all(['400', '700'].map((w) => document.fonts.load(`${w} 48px "${family}"`, 'Aąż'))),
      new Promise((resolve) => setTimeout(resolve, 4000)),
    ]);
  } catch {
    // Brak czcionki nie może zablokować projektu, przeglądarka użyje zastępczej.
  }
  cache.clearFontCache(family);
}
