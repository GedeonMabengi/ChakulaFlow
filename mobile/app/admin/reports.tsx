// Rapports & statistiques : ventes, produits, opérations, stock — sur le jour, 7 jours ou 30 jours.
import React, { useState } from 'react';
import { View } from 'react-native';
import { useReports } from '@/lib/data';
import { money } from '@/lib/format';
import { useRestaurant } from '@/lib/session';
import type { ReportPeriod, Reports } from '@/lib/types';
import { Card, Chips, Row, Section, Stat, T } from '@/ui';
import { color, space } from '@/theme';
import { AdminPage, Grid, minutes, MiniStat, Panel, QueryState } from '@/components/admin/AdminPage';
import { Bar, HBars, maxIndex, VBars } from '@/components/admin/Bars';

const PERIOD_LABEL: Record<ReportPeriod, string> = { day: "Aujourd'hui", week: '7 derniers jours', month: '30 derniers jours' };

export default function AdminReports() {
  const [period, setPeriod] = useState<ReportPeriod>('week');
  const q = useReports(period);

  return (
    <AdminPage eyebrow="Analyse" title="Rapports" subtitle={PERIOD_LABEL[period]}>
      <Chips<ReportPeriod>
        style={{ marginBottom: space.xl }}
        value={period}
        onChange={setPeriod}
        options={[{ key: 'day', label: 'Jour' }, { key: 'week', label: 'Semaine' }, { key: 'month', label: 'Mois' }]}
      />
      <QueryState q={q}>{(r) => <Report r={r} />}</QueryState>
    </AdminPage>
  );
}

function salesLabel(iso: string, period: ReportPeriod) {
  const d = new Date(iso);
  if (period === 'day') return `${d.getHours()}h`;
  if (period === 'week') return d.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '');
  return String(d.getDate());
}

function Report({ r }: { r: Reports }) {
  const { settings } = useRestaurant();
  const cur = settings.currency;
  const m = (c: number) => money(c, cur);

  const sales: Bar[] = r.sales.map((s) => ({ label: salesLabel(s.date, r.period), value: s.revenue, display: m(s.revenue) }));
  const best = maxIndex(sales);
  const empty = (text: string) => <T variant="small">{text}</T>;

  return (
    <View>
      <Section title="Ventes">
        <Row wrap gap={space.md} style={{ marginBottom: space.lg }}>
          <Stat icon="trending-up" label="Chiffre d'affaires" value={m(r.revenue)} />
          <Stat icon="inbox" label="Commandes" value={r.orders} />
          <Stat icon="shopping-bag" label="Panier moyen" value={m(r.avgBasket)} />
        </Row>
        <Panel title={r.period === 'day' ? 'CA par heure' : 'CA par jour'}>
          {r.revenue > 0 ? (
            <>
              <VBars data={sales} highlight={best >= 0 && sales[best].value > 0 ? best : undefined} height={200} />
              {best >= 0 && sales[best].value > 0 ? (
                <T variant="caption" style={{ marginTop: space.md }}>
                  Meilleur{r.period === 'day' ? 'e heure' : ' jour'} : {sales[best].label} · {sales[best].display}
                </T>
              ) : null}
            </>
          ) : empty('Aucune vente payée sur la période.')}
        </Panel>
      </Section>

      <Section title="Produits">
        <Grid min={320}>
          <Panel title="Plus vendus">
            {r.topItems.length
              ? <HBars highlight={0} data={r.topItems.map((t) => ({ label: t.name, value: t.quantity, display: `${t.quantity} · ${m(t.revenue)}` }))} />
              : empty('Aucune vente.')}
          </Panel>
          <Panel title="Moins vendus">
            {r.flopItems.length
              ? <HBars data={r.flopItems.map((t) => ({ label: t.name, value: t.quantity, display: t.quantity ? String(t.quantity) : 'Aucune' }))} />
              : empty('Aucun article.')}
          </Panel>
          <Panel title="Catégories">
            {r.topCategories.length
              ? <HBars highlight={0} data={r.topCategories.map((c) => ({ label: c.name, value: c.revenue, display: m(c.revenue) }))} />
              : empty('Aucune vente.')}
          </Panel>
        </Grid>
      </Section>

      <Section title="Opérations">
        <Card>
          <Row wrap gap={space.lg}>
            <MiniStat label="Préparation moy." value={minutes(r.avgPrepMinutes)} />
            <MiniStat label="Attente avant service" value={minutes(r.avgServeMinutes)} />
            <MiniStat label="Annulées" value={r.cancelled} tone={r.cancelled ? color.danger : undefined} />
            <MiniStat label="Servies en retard" value={r.late} tone={r.late ? color.warning : undefined} />
          </Row>
          <T variant="caption" style={{ marginTop: space.sm }}>
            En retard : attente entre « prête » et « servie » supérieure au délai défini dans Paramètres.
          </T>
        </Card>
      </Section>

      <Section title="Stock">
        <Row wrap gap={space.md} style={{ marginBottom: space.lg }}>
          <Stat
            icon="package"
            label="Unités vendues"
            value={r.stock.consumption.reduce((n, x) => n + x.quantity, 0)}
          />
          <Stat
            icon="minus-circle"
            label="Pertes"
            value={r.stock.losses.reduce((n, x) => n + x.quantity, 0)}
            tone={r.stock.losses.length ? color.warning : undefined}
          />
          <Stat icon="x-circle" label="En rupture" value={r.stock.outOfStock} tone={r.stock.outOfStock ? color.danger : undefined} hint="Actuellement" />
        </Row>
        <Grid min={320}>
          <Panel title="Forte rotation">
            {r.stock.highRotation.length
              ? <HBars highlight={0} data={r.stock.highRotation.map((x) => ({ label: x.name, value: x.quantity }))} />
              : empty('Aucune sortie de stock liée aux ventes.')}
          </Panel>
          <Panel title="Pertes">
            {r.stock.losses.length
              ? <HBars data={r.stock.losses.slice(0, 6).map((x) => ({ label: x.name, value: x.quantity }))} />
              : empty('Aucune perte déclarée.')}
          </Panel>
        </Grid>
      </Section>
    </View>
  );
}
