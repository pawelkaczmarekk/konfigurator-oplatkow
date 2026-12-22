'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ReadyTemplate } from './types';

interface TemplatePickerProps {
  selectedId: string | null;
  onPick: (template: ReadyTemplate) => void;
  /** Podane tylko wtedy, gdy klient ma już wybrany wzór i może wrócić bez zmiany. */
  onClose?: () => void;
}

const ALL = '';
const inFolder = (folder: string, category: string) =>
  category === ALL || folder === category || folder.startsWith(category + '/');
const leafName = (folder: string) => folder.slice(folder.lastIndexOf('/') + 1);

export default function TemplatePicker({ selectedId, onPick, onClose }: TemplatePickerProps) {
  const [templates, setTemplates] = useState<ReadyTemplate[] | null>(null);
  const [order, setOrder] = useState<Record<string, number>>({});
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [category, setCategory] = useState(ALL);
  const [search, setSearch] = useState('');
  const gridRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/templates')
      .then((res) => {
        if (!res.ok) throw new Error('Błąd pobierania wzorów');
        return res.json();
      })
      .then((data: ReadyTemplate[]) => {
        if (active) setTemplates(data.filter((t) => t.name !== '.gitkeep'));
      })
      .catch((err) => {
        console.error(err);
        if (active) setFailed(true);
      });
    // Kolejność kategorii to dodatek: gdy jej brak, zostaje kolejność z listy.
    fetch('/api/category-order?tab=templates')
      .then((res) => (res.ok ? res.json() : {}))
      .then((data) => { if (active) setOrder(data); })
      .catch(() => {});
    return () => { active = false; };
  }, [attempt]);

  const paths = useMemo(() => {
    const set = new Set<string>();
    for (const t of templates ?? []) {
      const parts = t.folder.split('/');
      parts.forEach((_, i) => set.add(parts.slice(0, i + 1).join('/')));
    }
    return [...set].sort((a, b) => (order[a] ?? 9999) - (order[b] ?? 9999));
  }, [templates, order]);

  const topCategories = paths.filter((p) => !p.includes('/'));
  const activeTop = category.split('/')[0];
  const subCategories = paths.filter((p) => activeTop && p.startsWith(activeTop + '/'));

  const query = search.trim().toLowerCase();
  const visible = (templates ?? []).filter((t) =>
    inFolder(t.folder, category) &&
    (!query || [t.name, t.folder, ...t.tags].some((s) => s.toLowerCase().includes(query)))
  );

  const choose = (next: string) => {
    setCategory(next);
    gridRef.current?.scrollTo({ top: 0 });
  };

  const categoryButton = (path: string, label: string, sub = false) => {
    const active = sub ? category === path : path === ALL ? category === ALL : activeTop === path;
    return (
      <button
        key={path || 'all'}
        onClick={() => choose(path)}
        aria-pressed={active}
        className={`shrink-0 whitespace-nowrap md:whitespace-normal flex items-center justify-between gap-2 text-left rounded-lg border-2 transition-colors ${
          sub ? 'px-3 py-2 md:py-1.5 text-sm' : 'px-3 py-2.5 text-sm font-medium'
        } ${
          active
            ? 'border-amber-500 bg-amber-50 text-amber-900'
            : 'border-gray-200 md:border-transparent bg-white text-gray-700 hover:bg-gray-50'
        }`}
      >
        {label}
        <span className="text-xs font-normal text-gray-500">
          {(templates ?? []).filter((t) => inFolder(t.folder, path)).length}
        </span>
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-40 bg-gray-100 flex flex-col" data-protected>
      <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between gap-3 shrink-0">
        <span className="font-bold text-gray-800 md:text-lg">Konfigurator opłatków</span>
        {onClose && (
          <button onClick={onClose} className="px-3 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50">
            Wróć do projektu
          </button>
        )}
      </header>

      <div className="flex-1 min-h-0 flex flex-col md:flex-row">
        {templates && (
          <nav aria-label="Kategorie wzorów" className="bg-white border-b md:border-b-0 md:border-r border-gray-200 md:w-64 shrink-0 md:overflow-y-auto py-2.5 md:p-4">
            <div className="flex md:flex-col gap-2 md:gap-1 overflow-x-auto px-4 md:px-0">
              {categoryButton(ALL, 'Wszystkie wzory')}
              {topCategories.map((top) => (
                <div key={top} className="shrink-0 md:contents">
                  {categoryButton(top, top)}
                  {top === activeTop && subCategories.length > 0 && (
                    <div className="hidden md:flex flex-col gap-0.5 ml-3 pl-2 my-1 border-l border-gray-200">
                      {subCategories.map((p) => categoryButton(p, leafName(p), true))}
                    </div>
                  )}
                </div>
              ))}
            </div>
            {subCategories.length > 0 && (
              <div className="md:hidden flex gap-2 overflow-x-auto px-4 pt-2">
                {subCategories.map((p) => categoryButton(p, leafName(p), true))}
              </div>
            )}
          </nav>
        )}

        <main ref={gridRef} className="flex-1 min-w-0 overflow-y-auto p-4 md:p-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-gray-800">Wybierz wzór opłatka</h1>
              <p className="text-gray-600 mt-1">Kliknij wzór, aby zobaczyć go na opłatku.</p>
            </div>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Szukaj, np. dinozaur"
              aria-label="Szukaj wzoru"
              className="w-full lg:w-64 px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-base placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {failed ? (
            <div className="py-16 text-center text-gray-600">
              <p>Nie udało się wczytać wzorów.</p>
              <button
                onClick={() => { setFailed(false); setAttempt((n) => n + 1); }}
                className="mt-4 px-5 py-2.5 bg-amber-700 text-white rounded-lg font-medium text-sm hover:bg-amber-800"
              >
                Spróbuj ponownie
              </button>
            </div>
          ) : !templates ? (
            <div className="py-16 text-center text-gray-600">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-amber-600 mx-auto mb-3" />
              <p className="text-sm">Ładowanie wzorów...</p>
            </div>
          ) : visible.length === 0 ? (
            <div className="py-16 text-center text-gray-600">
              <p>Nie znaleźliśmy takiego wzoru.</p>
              <button onClick={() => { setSearch(''); choose(ALL); }} className="mt-3 text-amber-800 font-medium underline">
                Pokaż wszystkie wzory
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 md:gap-5">
              {visible.map((t) => (
                <button
                  key={t.id}
                  onClick={() => onPick(t)}
                  aria-pressed={t.id === selectedId}
                  className={`p-2 md:p-2.5 rounded-xl border-2 text-center transition-colors focus-visible:outline-2 focus-visible:outline-amber-600 ${
                    t.id === selectedId ? 'border-amber-500 bg-amber-50' : 'border-gray-200 bg-white hover:border-amber-400'
                  }`}
                >
                  <span className="block aspect-[210/297] bg-white border border-gray-100 rounded overflow-hidden">
                    {t.thumbnail && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={t.thumbnail} alt="" loading="lazy" draggable={false} className="w-full h-full object-contain" />
                    )}
                  </span>
                  <span className="block mt-2 text-sm font-medium text-gray-800">{leafName(t.folder)}</span>
                  <span className="block text-xs text-gray-500 break-words">{t.name}</span>
                </button>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
