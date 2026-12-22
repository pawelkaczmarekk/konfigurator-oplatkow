'use client';

import { Suspense, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter, useSearchParams } from 'next/navigation';
import Splash from '@/components/wzory/Splash';
import TemplatePicker from '@/components/wzory/TemplatePicker';
import { ReadyTemplate } from '@/components/wzory/types';
import { useContentProtection } from '@/hooks/useContentProtection';
import { isAllowedEmail } from '@/lib/auth-config';
import { supabase } from '@/lib/supabase-browser';

const ReadyDesignEditor = dynamic(() => import('@/components/wzory/ReadyDesignEditor'), { ssr: false });

/**
 * Osobny numer projektu dla gotowych wzorów. Dzięki temu jedno zamówienie może mieć
 * projekt z pełnego konfiguratora i projekt z tej strony, a w panelu widać, który jest który.
 */
const projectOrderId = (orderId: string) => `${orderId}-wzor`;

interface OpenedProject {
  id: string;
  exists?: boolean;
  locked?: boolean;
}

const pending = new Map<string, Promise<OpenedProject>>();

/** Równoległe wywołania dzielą jedno zapytanie, inaczej powstałyby dwa projekty dla zamówienia. */
function openProject(orderId: string): Promise<OpenedProject> {
  const running = pending.get(orderId);
  if (running) return running;

  const request = fetch('/api/projects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      canvasJson: '{}',
      shape: { type: 'rectangle' },
      orderId: projectOrderId(orderId),
      source: 'baselinker',
    }),
  }).then((res) => {
    if (!res.ok) throw new Error('Błąd otwierania zamówienia');
    return res.json() as Promise<OpenedProject>;
  }).finally(() => pending.delete(orderId));

  pending.set(orderId, request);
  return request;
}

export default function WzoryPage() {
  return (
    <>
      {/* Czcionki użyte w szablonach, których nie ładuje główny layout. */}
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" precedence="default" href="https://fonts.googleapis.com/css2?family=Alex+Brush&family=Sacramento&display=swap" />
      <Suspense fallback={<Splash hiding={false} />}>
        <Wzory />
      </Suspense>
    </>
  );
}

function Wzory() {
  const router = useRouter();
  const orderId = useSearchParams().get('order');
  const [splash, setSplash] = useState<'visible' | 'hiding' | 'done'>('visible');
  const [projectId, setProjectId] = useState<string | null>(null);
  const [orderFailed, setOrderFailed] = useState(false);
  const [template, setTemplate] = useState<ReadyTemplate | null>(null);
  const [picking, setPicking] = useState(true);
  useContentProtection();

  useEffect(() => {
    const hide = setTimeout(() => setSplash('hiding'), 2000);
    const done = setTimeout(() => setSplash('done'), 2400);
    return () => { clearTimeout(hide); clearTimeout(done); };
  }, []);

  useEffect(() => {
    if (!orderId) return;
    let active = true;

    const openOrder = async () => {
      try {
        const data = await openProject(orderId);
        const { data: { session } } = await supabase!.auth.getSession();
        if (!active) return;

        if (data.exists && session?.user?.email && isAllowedEmail(session.user.email)) {
          router.replace('/projekt/' + data.id);
        } else if (data.locked) {
          router.replace('/dziekujemy');
        } else {
          setProjectId(data.id);
        }
      } catch (err) {
        console.error('Błąd otwierania zamówienia:', err);
        if (active) setOrderFailed(true);
      }
    };

    openOrder();
    return () => { active = false; };
  }, [orderId, router]);

  if (splash !== 'done') return <Splash hiding={splash === 'hiding'} />;

  if (orderFailed) {
    return (
      <div className="h-dvh flex items-center justify-center bg-gray-100 p-6 text-center">
        <div>
          <h1 className="text-xl font-bold text-gray-800 mb-2">Nie udało się otworzyć zamówienia</h1>
          <p className="text-gray-600 mb-5">Sprawdź połączenie z internetem i spróbuj jeszcze raz.</p>
          <button onClick={() => window.location.reload()} className="px-5 py-2.5 bg-amber-700 text-white rounded-lg font-medium text-sm hover:bg-amber-800">
            Spróbuj ponownie
          </button>
        </div>
      </div>
    );
  }

  if (orderId && !projectId) {
    return (
      <div className="h-dvh flex items-center justify-center bg-gray-100">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-amber-600" role="status" aria-label="Ładowanie" />
      </div>
    );
  }

  return (
    <>
      {template && (
        <ReadyDesignEditor
          key={template.id}
          template={template}
          orderId={orderId}
          projectId={projectId}
          onChangeTemplate={() => setPicking(true)}
        />
      )}
      {picking && (
        <TemplatePicker
          selectedId={template?.id ?? null}
          onPick={(t) => { setTemplate(t); setPicking(false); }}
          onClose={template ? () => setPicking(false) : undefined}
        />
      )}
    </>
  );
}
