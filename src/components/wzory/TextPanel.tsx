'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, IText } from 'fabric';
import { ensureFont, FONT_GROUPS } from '@/lib/fonts';

const MIN_SIZE = 12;
const MAX_SIZE = 300;

interface TextPanelProps {
  canvas: Canvas;
  texts: IText[];
}

const readText = (t: IText) => ({
  text: t.text,
  font: t.fontFamily,
  size: Math.round(t.fontSize * t.scaleY),
  color: typeof t.fill === 'string' && /^#[0-9a-f]{6}$/i.test(t.fill) ? t.fill : '#000000',
});

export default function TextPanel({ canvas, texts }: TextPanelProps) {
  const [active, setActive] = useState<IText | null>(null);
  const [values, setValues] = useState<ReturnType<typeof readText> | null>(null);
  const [originals] = useState(() => texts.map((t) => t.text));
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const sync = useCallback(() => {
    const obj = canvas.getActiveObject();
    const text = obj instanceof IText ? obj : null;
    setActive(text);
    setValues(text && readText(text));
  }, [canvas]);

  useEffect(() => {
    const focusInput = () => { if (canvas.getActiveObject()) inputRef.current?.focus(); };
    const offs = [
      canvas.on('selection:created', sync),
      canvas.on('selection:updated', sync),
      canvas.on('selection:cleared', sync),
      canvas.on('object:scaling', sync),
      canvas.on('mouse:dblclick', focusInput),
    ];
    return () => offs.forEach((off) => off());
  }, [canvas, sync]);

  /** Zmienia napis tak, aby jego środek został w tym samym miejscu. */
  const change = (apply: (t: IText) => void) => {
    if (!active) return;
    const center = active.getCenterPoint();
    apply(active);
    active.initDimensions();
    active.setPositionByOrigin(center, 'center', 'center');
    active.setCoords();
    canvas.requestRenderAll();
    setValues(readText(active));
  };

  const changeFont = async (family: string) => {
    await ensureFont(family);
    change((t) => t.set('fontFamily', family));
  };

  const changeSize = (size: number) => change((t) => {
    const factor = Math.min(MAX_SIZE, Math.max(MIN_SIZE, size)) / (t.fontSize * t.scaleY);
    t.set({ scaleX: t.scaleX * factor, scaleY: t.scaleY * factor });
  });

  const select = (t: IText) => {
    canvas.setActiveObject(t);
    canvas.requestRenderAll();
  };

  const finish = () => {
    canvas.discardActiveObject();
    canvas.requestRenderAll();
  };

  if (texts.length === 0) {
    return (
      <p className="text-sm text-gray-600 leading-relaxed">
        Ten wzór nie ma napisów do zmiany. Wydrukujemy go dokładnie tak, jak widzisz.
      </p>
    );
  }

  if (!active || !values) {
    return (
      <div>
        {texts.some((t, i) => t.text === originals[i]) ? (
          <p className="text-sm text-amber-900 bg-amber-50 rounded-lg px-3 py-2 mb-3">
            Napisy są przykładowe. Kliknij napis i wpisz własny.
          </p>
        ) : (
          <p className="text-sm text-gray-600 mb-3">Kliknij napis, jeśli chcesz go jeszcze poprawić.</p>
        )}
        <div className="flex flex-wrap md:flex-col gap-2">
          {texts.map((t, i) => (
            <button
              key={i}
              onClick={() => select(t)}
              className="max-w-full truncate text-left px-3 py-2.5 rounded-lg border-2 border-gray-200 bg-white text-sm font-medium text-gray-800 hover:border-amber-400"
            >
              {t.text.trim() || '(pusty napis)'}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const fieldClass = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-base bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-amber-500';
  const labelClass = 'block text-sm font-medium text-gray-700 mb-1';
  const knownFont = FONT_GROUPS.some((g) => g.fonts.includes(values.font));
  const stepClass = 'w-11 h-11 shrink-0 rounded-lg border border-gray-300 bg-white text-xl text-gray-700 hover:bg-gray-50';

  return (
    <div className="space-y-3 md:space-y-4">
      <div>
        <label htmlFor="wzory-text" className={labelClass}>Treść napisu</label>
        <textarea
          id="wzory-text"
          ref={inputRef}
          rows={2}
          value={values.text}
          onChange={(e) => { const text = e.target.value; change((t) => t.set('text', text)); }}
          className={`${fieldClass} resize-none`}
        />
      </div>

      <div className="flex gap-3">
        <div className="flex-1 min-w-0">
          <label htmlFor="wzory-font" className={labelClass}>Czcionka</label>
          <select id="wzory-font" value={values.font} onChange={(e) => changeFont(e.target.value)} className={`${fieldClass} h-11`}>
            {!knownFont && <option value={values.font}>{values.font}</option>}
            {FONT_GROUPS.map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.fonts.map((f) => <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>)}
              </optgroup>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="wzory-color" className={labelClass}>Kolor</label>
          <input
            id="wzory-color"
            type="color"
            value={values.color}
            onChange={(e) => { const fill = e.target.value; change((t) => t.set('fill', fill)); }}
            className="w-14 h-11 p-1 rounded-lg border border-gray-300 bg-white cursor-pointer"
          />
        </div>
      </div>

      <div>
        <label htmlFor="wzory-size" className={labelClass}>Wielkość</label>
        <div className="flex items-center gap-2">
          <button onClick={() => changeSize(values.size - 4)} aria-label="Zmniejsz napis" className={stepClass}>−</button>
          <input
            id="wzory-size"
            type="range"
            min={MIN_SIZE}
            max={MAX_SIZE}
            value={values.size}
            onChange={(e) => changeSize(Number(e.target.value))}
            className="flex-1 min-w-0 accent-amber-600"
          />
          <button onClick={() => changeSize(values.size + 4)} aria-label="Powiększ napis" className={stepClass}>+</button>
        </div>
      </div>

      <button
        onClick={finish}
        className="w-full px-4 py-2.5 rounded-lg border-2 border-amber-600 bg-white text-amber-800 text-sm font-medium hover:bg-amber-50"
      >
        {texts.length > 1 ? 'Gotowe, wróć do napisów' : 'Gotowe'}
      </button>

      <p className="hidden md:block text-sm text-gray-600">Położenie zmienisz, przeciągając napis na opłatku.</p>
    </div>
  );
}
