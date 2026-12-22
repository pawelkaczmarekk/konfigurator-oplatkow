'use client';

import { useEffect, useRef, useState } from 'react';
import { Canvas, IText } from 'fabric';
import FabricCanvas from '@/components/FabricCanvas';
import SaveOrderButton from '@/components/SaveOrderButton';
import SaveShareButton from '@/components/SaveShareButton';
import { applyShapeToCanvas } from '@/lib/canvas-shape';
import { CARD_HEIGHT_PX, CARD_WIDTH_PX, ShapeConfig } from '@/types';
import { ensureFont } from './fonts';
import TextPanel from './TextPanel';
import { ReadyTemplate } from './types';

interface ReadyDesignEditorProps {
  template: ReadyTemplate;
  orderId: string | null;
  projectId: string | null;
  onChangeTemplate: () => void;
}

const RECTANGLE: ShapeConfig = { type: 'rectangle' };

/** Klient może ruszać tylko napisy. Te ustawienia nie trafiają do zapisanego projektu. */
function lockToTextOnly(canvas: Canvas): IText[] {
  canvas.selection = false;
  const texts: IText[] = [];
  for (const obj of canvas.getObjects()) {
    if (obj instanceof IText) {
      obj.set({ editable: false, selectable: true, evented: true, borderColor: '#d97706', cornerColor: '#d97706', cornerStyle: 'circle', transparentCorners: false, cornerSize: 12, touchCornerSize: 32 });
      obj.setControlsVisibility({ mt: false, mb: false, ml: false, mr: false });
      texts.push(obj);
    } else {
      obj.set({ selectable: false, evented: false });
    }
  }
  return texts;
}

export default function ReadyDesignEditor({ template, orderId, projectId, onChangeTemplate }: ReadyDesignEditorProps) {
  const [canvas, setCanvas] = useState<Canvas | null>(null);
  const [shape, setShape] = useState<ShapeConfig>(RECTANGLE);
  const [texts, setTexts] = useState<IText[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const areaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!canvas) return;
    const abort = new AbortController();

    const load = async () => {
      try {
        const res = await fetch(`/api/templates?id=${template.id}`, { method: 'PUT', signal: abort.signal });
        if (!res.ok) throw new Error('Błąd pobierania wzoru');
        const data = await res.json();
        const json = typeof data.canvasJson === 'string' ? JSON.parse(data.canvasJson) : data.canvasJson;
        if (!json) throw new Error('Wzór jest pusty');
        const nextShape: ShapeConfig = data.shapeConfig?.type ? data.shapeConfig : RECTANGLE;

        const fonts = new Set<string>((json.objects ?? []).map((o: { fontFamily?: string }) => o.fontFamily).filter(Boolean));
        await Promise.all([...fonts].map(ensureFont));
        if (abort.signal.aborted) return;

        await canvas.loadFromJSON(json, undefined, { signal: abort.signal });
        if (abort.signal.aborted) return;
        setShape(nextShape);
        applyShapeToCanvas(canvas, nextShape);
        setTexts(lockToTextOnly(canvas));
        canvas.requestRenderAll();
      } catch (err) {
        if (abort.signal.aborted) return;
        console.error('Błąd ładowania wzoru:', err);
        setFailed(true);
      }
    };

    load();
    return () => abort.abort();
  }, [canvas, template.id, attempt]);

  useEffect(() => {
    if (!canvas) return;
    // Środek napisu zostaje na arkuszu, żeby nie dało się go zgubić poza krawędzią.
    const offMoving = canvas.on('object:moving', ({ target }) => {
      const c = target.getCenterPoint();
      c.x = Math.min(CARD_WIDTH_PX, Math.max(0, c.x));
      c.y = Math.min(CARD_HEIGHT_PX, Math.max(0, c.y));
      target.setPositionByOrigin(c, 'center', 'center');
    });

    const area = areaRef.current;
    if (!area) return offMoving;
    const observer = new ResizeObserver(() => {
      const scale = Math.min(area.clientWidth / CARD_WIDTH_PX, area.clientHeight / CARD_HEIGHT_PX);
      if (scale <= 0) return;
      canvas.setDimensions({ width: CARD_WIDTH_PX * scale, height: CARD_HEIGHT_PX * scale });
      canvas.setZoom(scale);
    });
    observer.observe(area);
    return () => { offMoving(); observer.disconnect(); };
  }, [canvas]);

  const readyCanvas = texts ? canvas : null;

  return (
    <div className="h-dvh flex flex-col bg-gray-100 overflow-hidden">
      <header className="bg-white border-b border-gray-200 px-4 py-2.5 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="font-bold text-gray-800 md:text-lg truncate">Konfigurator opłatków</h1>
          {orderId && (
            <span className="hidden sm:inline text-xs text-amber-800 bg-amber-50 px-2 py-1 rounded font-medium">Zamówienie #{orderId}</span>
          )}
        </div>
        <button onClick={onChangeTemplate} className="shrink-0 px-3 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50">
          Zmień wzór
        </button>
      </header>

      <div className="flex-1 min-h-0 flex flex-col md:flex-row">
        <main className="relative flex-1 min-h-0 min-w-0 p-3 md:p-6" data-protected>
          <div ref={areaRef} className="w-full h-full overflow-hidden">
            <FabricCanvas onReady={setCanvas} shape={shape} />
          </div>
          {!texts && (
            <div className="absolute inset-0 bg-gray-100 flex items-center justify-center text-center p-6">
              {failed ? (
                <div className="text-gray-600">
                  <p>Nie udało się wczytać wzoru.</p>
                  <button
                    onClick={() => { setFailed(false); setAttempt((n) => n + 1); }}
                    className="mt-4 px-5 py-2.5 bg-amber-700 text-white rounded-lg font-medium text-sm hover:bg-amber-800"
                  >
                    Spróbuj ponownie
                  </button>
                </div>
              ) : (
                <div>
                  <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-amber-600 mx-auto mb-3" />
                  <p className="text-sm text-gray-600">Przygotowujemy Twój wzór...</p>
                </div>
              )}
            </div>
          )}
        </main>

        <aside className="bg-white border-t md:border-t-0 md:border-l border-gray-200 md:w-80 shrink-0 max-h-[55dvh] md:max-h-none overflow-y-auto p-4 md:p-5 flex flex-col gap-4">
          {canvas && texts && (
            <section>
              <h2 className="hidden md:block font-semibold text-gray-800 mb-2">Napisy</h2>
              <TextPanel key={template.id} canvas={canvas} texts={texts} />
            </section>
          )}
          <div className="md:mt-auto">
            {orderId ? (
              <SaveOrderButton canvas={readyCanvas} shape={shape} projectId={projectId} />
            ) : (
              <SaveShareButton canvas={readyCanvas} shape={shape} />
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
