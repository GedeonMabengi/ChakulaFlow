// QR des tables : rendu hors écran en haute définition, conversion en image, impression (une ou toutes les tables).
import React, { useEffect, useRef } from 'react';
import { Platform, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import * as Print from 'expo-print';
import { tableQrPayload } from '@/lib/qr';
import type { DiningTable } from '@/lib/types';

/** Ce que `getRef` expose (react-native-svg). */
type QrHandle = { toDataURL: (cb: (data: string) => void) => void };

export type QrImage = { number: number; img: string };

function toDataUrl(ref: QrHandle | undefined): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!ref || typeof ref.toDataURL !== 'function') {
      reject(new Error("Impossible de générer l'image du QR sur cet appareil."));
      return;
    }
    const timer = setTimeout(() => reject(new Error("La génération du QR a pris trop de temps. Réessayez.")), 5000);
    try {
      ref.toDataURL((data) => {
        clearTimeout(timer);
        resolve(data.startsWith('data:') ? data : `data:image/png;base64,${data}`);
      });
    } catch (e) {
      clearTimeout(timer);
      reject(e);
    }
  });
}

/**
 * Monte les QR des `tables` hors écran, les convertit en PNG puis appelle `onDone` une seule fois
 * (tableau d'images, ou l'erreur). Démonter le composant ensuite.
 */
export function QrBatch({ tables, onDone }: { tables: DiningTable[]; onDone: (r: QrImage[] | Error) => void }) {
  const refs = useRef(new Map<number, QrHandle>());
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    let alive = true;
    // Laisse un rendu au SVG avant la capture.
    const t = setTimeout(async () => {
      try {
        const out: QrImage[] = [];
        for (const tb of tables) out.push({ number: tb.number, img: await toDataUrl(refs.current.get(tb.id)) });
        if (alive) done.current(out);
      } catch (e) {
        if (alive) done.current(e instanceof Error ? e : new Error('Impression impossible.'));
      }
    }, 80);
    return () => { alive = false; clearTimeout(t); };
    // Capture unique au montage : le parent remonte le composant pour un nouveau lot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: -10000, top: 0, opacity: 0 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {tables.map((tb) => (
        <QRCode
          key={tb.id}
          value={tableQrPayload(tb.qrToken)}
          size={560}
          quietZone={24}
          color="#1A1916"
          backgroundColor="#FFFFFF"
          getRef={(c: QrHandle | null) => { if (c) refs.current.set(tb.id, c); }}
        />
      ))}
    </View>
  );
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Une page A4 par table : nom du restaurant, « TABLE 10 », QR, consigne. */
export function qrSheetsHtml(restaurant: string, images: QrImage[]): string {
  const pages = images.map(({ number, img }) => `
    <section class="page">
      <div class="brand">${esc(restaurant)}</div>
      <h1>TABLE ${String(number).padStart(2, '0')}</h1>
      <img src="${img}" alt="QR table ${number}" />
      <p>Scanner ce code pour<br/>préciser votre table.</p>
    </section>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    @page { margin: 24px; }
    body { margin: 0; color: #1A1916; font-family: Georgia, 'Times New Roman', serif; }
    .page { height: 96vh; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; page-break-after: always; break-after: page; }
    .page:last-child { page-break-after: auto; break-after: auto; }
    .brand { font-family: -apple-system, 'Helvetica Neue', Arial, sans-serif; font-size: 13px; letter-spacing: 3px; text-transform: uppercase; color: #8A857D; }
    h1 { font-size: 64px; font-weight: 600; letter-spacing: -1px; margin: 12px 0 28px; }
    img { width: 340px; height: 340px; }
    p { font-size: 22px; line-height: 1.4; margin-top: 28px; }
  </style></head><body>${pages}</body></html>`;
}

/** Imprime un document HTML. Sur le web, expo-print imprime la page courante : on passe par une fenêtre dédiée. */
export async function printHtml(html: string) {
  if (Platform.OS === 'web') {
    const w = window.open('', '_blank');
    if (!w) throw new Error("Autorisez les fenêtres pop-up pour imprimer.");
    w.document.open();
    w.document.write(html);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 300);
    return;
  }
  await Print.printAsync({ html });
}
