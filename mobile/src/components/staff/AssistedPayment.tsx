// Encaissement par le serveur : Espèces (montant reçu + monnaie) ou Autre.
import React from 'react';
import { View } from 'react-native';
import { money, parseMoney } from '@/lib/format';
import { useRestaurant } from '@/lib/session';
import type { PaymentMethod } from '@/lib/types';
import { Button, Field, RadioList, Row, T } from '@/ui';
import { color, font, space } from '@/theme';

export type AssistMethod = Extract<PaymentMethod, 'cash' | 'other'>;

/** Billets « ronds » proposés au-dessus du total (unités de devise). */
const STEPS = [5, 10, 20, 50, 100, 500, 1000, 5000, 10000, 20000, 50000];

/** Total exact puis arrondis supérieurs : 33,04 -> 33,04 · 35 · 40 · 50. */
export function quickAmounts(total: number): number[] {
  const out = [total];
  for (const s of STEPS) {
    const c = Math.ceil(total / (s * 100)) * s * 100;
    if (c > total && !out.includes(c)) out.push(c);
    if (out.length === 4) break;
  }
  return out;
}

/** Centimes -> saisie « 33,04 » / « 35 ». */
const toInput = (cents: number) => (cents / 100).toFixed(2).replace('.', ',').replace(/,00$/, '');

/** Vérifie le montant reçu. Vide = non renseigné (facultatif). */
export function checkCash(total: number, method: AssistMethod, received: string, currency: string): {
  amountReceived: number | undefined; change: number | null; error: string | null;
} {
  if (method !== 'cash' || !received.trim()) return { amountReceived: undefined, change: null, error: null };
  const v = parseMoney(received);
  if (!Number.isFinite(v) || v < 0) return { amountReceived: undefined, change: null, error: 'Montant invalide.' };
  if (v < total) return { amountReceived: v, change: null, error: `Montant insuffisant : il manque ${money(total - v, currency)}.` };
  return { amountReceived: v, change: v - total, error: null };
}

export function AssistedPayment({ total, method, onMethod, received, onReceived }: {
  total: number; method: AssistMethod; onMethod: (m: AssistMethod) => void; received: string; onReceived: (s: string) => void;
}) {
  const { settings } = useRestaurant();
  const cur = settings.currency;
  const check = checkCash(total, method, received, cur);
  return (
    <View>
      <RadioList<AssistMethod>
        value={method}
        onChange={onMethod}
        options={[
          { key: 'cash', label: 'Espèces', icon: 'dollar-sign', disabled: !settings.paymentMethods.cash },
          { key: 'other', label: 'Autre', hint: 'Terminal, mobile money au comptoir…', icon: 'credit-card', disabled: !settings.paymentMethods.other },
        ]}
      />
      {method === 'cash' ? (
        <View style={{ marginTop: space.xl }}>
          <Field
            label="Montant reçu"
            value={received}
            onChangeText={onReceived}
            keyboardType="decimal-pad"
            placeholder={toInput(total)}
            error={check.error}
            hint="Facultatif — pour calculer la monnaie"
          />
          {total > 0 ? (
            <Row wrap gap={space.sm} style={{ marginTop: -space.sm, marginBottom: space.lg }}>
              {quickAmounts(total).map((c, i) => (
                <Button
                  key={c}
                  title={i === 0 ? 'Montant exact' : money(c, cur)}
                  variant="secondary"
                  size="sm"
                  full={false}
                  onPress={() => onReceived(toInput(c))}
                />
              ))}
            </Row>
          ) : null}
          {check.change != null ? (
            <Row style={{ justifyContent: 'space-between', paddingVertical: space.sm }}>
              <T variant="label">Monnaie à rendre</T>
              <T variant="number" style={{ fontFamily: font.display }} color={check.change > 0 ? color.accent : color.ink}>
                {money(check.change, cur)}
              </T>
            </Row>
          ) : null}
        </View>
      ) : (
        <T variant="small" style={{ marginTop: space.md }}>Le paiement est encaissé hors application, puis confirmé ici.</T>
      )}
    </View>
  );
}
