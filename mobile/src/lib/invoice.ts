// Facture PDF générée sur l'appareil (expo-print) à partir d'un InvoiceDoc serveur.
import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { date, methodLabel, money, time } from './format';
import type { InvoiceDoc } from './types';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function invoiceHtml({ invoice, order, restaurant: r }: InvoiceDoc): string {
  const m = (c: number) => esc(money(c, r.currency));
  const rows = order.items.map((i) => `
    <tr><td>${esc(i.name)}</td><td class="n">${i.quantity}</td><td class="n">${m(i.unitPrice)}</td><td class="n">${m(i.total)}</td></tr>`).join('');
  const pay = order.payment;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    @page { margin: 32px; }
    body { font-family: Georgia, 'Times New Roman', serif; color: #1A1916; margin: 0; }
    .sans { font-family: -apple-system, 'Helvetica Neue', Arial, sans-serif; }
    h1 { font-weight: 600; font-size: 30px; letter-spacing: -0.5px; margin: 0; }
    .muted { color: #8A857D; font-size: 12px; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid #1A1916; padding-bottom: 20px; }
    .meta { margin: 24px 0; display: flex; gap: 40px; }
    .meta div b { display: block; font-size: 10px; letter-spacing: 1.4px; text-transform: uppercase; color: #8A857D; font-weight: 600; margin-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th { text-align: left; font-size: 10px; letter-spacing: 1.4px; text-transform: uppercase; color: #8A857D; font-weight: 600; padding: 8px 0; border-bottom: 1px solid #E6E0D5; }
    td { padding: 10px 0; border-bottom: 1px solid #F0ECE4; }
    .n { text-align: right; font-variant-numeric: tabular-nums; }
    .totals { margin-left: auto; width: 260px; margin-top: 16px; font-size: 13px; }
    .totals div { display: flex; justify-content: space-between; padding: 5px 0; }
    .grand { border-top: 1px solid #1A1916; margin-top: 6px; padding-top: 10px !important; font-size: 18px; font-family: Georgia, serif; }
    .foot { margin-top: 40px; font-size: 11px; color: #8A857D; text-align: center; }
  </style></head><body>
    <div class="head">
      <div><h1>${esc(r.restaurantName)}</h1>
        <div class="muted sans">${esc(r.address)}<br/>${esc(r.phone)} · ${esc(r.email)}</div></div>
      <div style="text-align:right"><div class="muted sans">FACTURE</div><div style="font-size:18px">${esc(invoice.number)}</div></div>
    </div>
    <div class="meta sans">
      <div><b>Commande</b>#${order.number}</div>
      <div><b>Date</b>${esc(date(invoice.createdAt))} · ${esc(time(invoice.createdAt))}</div>
      <div><b>Table</b>${order.tableNumber}</div>
      ${order.customerName ? `<div><b>Client</b>${esc(order.customerName)}</div>` : ''}
    </div>
    <table class="sans"><thead><tr><th>Article</th><th class="n">Qté</th><th class="n">Prix unitaire</th><th class="n">Total</th></tr></thead>
      <tbody>${rows}</tbody></table>
    <div class="totals sans">
      <div><span>Sous-total</span><span>${m(order.subtotal)}</span></div>
      <div><span>TVA ${Math.round(order.vatRate * 100)} %</span><span>${m(order.vat)}</span></div>
      ${order.discount > 0 ? `<div><span>Réduction</span><span>− ${m(order.discount)}</span></div>` : ''}
      <div class="grand"><span>Total</span><span>${m(order.total)}</span></div>
    </div>
    <div class="meta sans" style="margin-top:28px">
      ${pay ? `<div><b>Moyen de paiement</b>${esc(methodLabel[pay.method])}</div>` : ''}
      ${pay?.reference ? `<div><b>Référence transaction</b>${esc(pay.reference)}</div>` : ''}
    </div>
    <div class="foot sans">Merci de votre visite.</div>
  </body></html>`;
}

/** Imprime un document HTML. Sur le web, expo-print imprime la page courante : on passe par une fenêtre dédiée. */
export async function printHtml(html: string) {
  if (Platform.OS === 'web') {
    const w = window.open('', '_blank');
    if (!w) throw new Error('Autorisez les fenêtres pop-up pour imprimer.');
    w.document.open();
    w.document.write(html);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 300);
    return;
  }
  await Print.printAsync({ html });
}

/** Web : boîte d'impression (« Enregistrer en PDF »). Mobile : PDF partagé / enregistré. */
export async function downloadInvoice(doc: InvoiceDoc) {
  const html = invoiceHtml(doc);
  if (Platform.OS === 'web') {
    await printHtml(html);
    return;
  }
  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: doc.invoice.number });
  } else {
    await Print.printAsync({ uri });
  }
}
