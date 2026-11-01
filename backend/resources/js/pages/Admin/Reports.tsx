import { Head } from '@inertiajs/react';
import Card from '@/components/chakula/card';
import Button from '@/components/chakula/button';

export default function AdminReports({ range, orders, summary, topDishes, paymentMethods }: { range: string; orders: any[]; summary: any; topDishes: any[]; paymentMethods: any }) {
    return (
        <>
            <Head title="Admin — Rapports" />
            <div>
                <div className="flex items-center justify-between mb-6">
                    <h1 className="font-black text-3xl">Rapports & Ventes</h1>
                    <div className="flex gap-2">
                        {['today', 'yesterday', 'week', 'month'].map((r) => (
                            <Button key={r} variant={range === r ? 'primary' : 'ghost'} size="sm" href={`/admin/reports?range=${r}`}>
                                {r === 'today' ? 'Auj.' : r === 'yesterday' ? 'Hier' : r === 'week' ? 'Semaine' : 'Mois'}
                            </Button>
                        ))}
                    </div>
                </div>

                <div className="grid md:grid-cols-3 gap-4 mb-6">
                    <Card className="bg-[#EFFF00]">
                        <p className="text-xs font-black uppercase tracking-wider">Total ventes</p>
                        <p className="text-3xl font-black">{summary.total_sales.toLocaleString()} CDF</p>
                    </Card>
                    <Card>
                        <p className="text-xs font-black uppercase tracking-wider text-[#888]">Commandes</p>
                        <p className="text-3xl font-black">{summary.total_orders}</p>
                    </Card>
                    <Card className="bg-[#39FF14]">
                        <p className="text-xs font-black uppercase tracking-wider">Panier moyen</p>
                        <p className="text-3xl font-black">{Math.round(summary.avg_order).toLocaleString()} CDF</p>
                    </Card>
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                    <Card>
                        <h3 className="font-black text-lg mb-4">Top plats</h3>
                        <div className="space-y-2">
                            {topDishes.map((d: any, i: number) => (
                                <div key={i} className="flex items-center justify-between py-2 border-b border-dashed border-[#E5E5E5]">
                                    <span className="font-bold text-sm">{i + 1}. {d.dish_name_snapshot}</span>
                                    <span className="text-xs font-black">{d.qty} vendus</span>
                                </div>
                            ))}
                        </div>
                    </Card>

                    <Card>
                        <h3 className="font-black text-lg mb-4">Modes de paiement</h3>
                        <div className="space-y-2">
                            {Object.entries(paymentMethods || {}).map(([method, count]: [string, any]) => (
                                <div key={method} className="flex items-center justify-between py-2 border-b border-dashed border-[#E5E5E5]">
                                    <span className="font-bold text-sm capitalize">{method}</span>
                                    <span className="text-xs font-black">{count}</span>
                                </div>
                            ))}
                        </div>
                    </Card>
                </div>
            </div>
        </>
    );
}
