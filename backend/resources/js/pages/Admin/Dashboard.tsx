import { Head } from '@inertiajs/react';
import Card from '@/components/chakula/card';

export default function AdminDashboard({ stats, recentOrders, weeklySales }: { stats: any; recentOrders: any[]; weeklySales: any[] }) {
    return (
        <>
            <Head title="Admin — Dashboard" />
            <div>
                <h1 className="font-black text-3xl mb-6">Tableau de bord</h1>

                <div className="grid md:grid-cols-4 gap-4 mb-8">
                    <Card className="bg-[#EFFF00]">
                        <p className="text-xs font-black uppercase tracking-wider mb-1">CA du jour</p>
                        <p className="text-3xl font-black">{stats.today_sales.toLocaleString()} CDF</p>
                    </Card>
                    <Card>
                        <p className="text-xs font-black uppercase tracking-wider mb-1 text-[#888]">Commandes</p>
                        <p className="text-3xl font-black">{stats.today_orders}</p>
                    </Card>
                    <Card className="bg-[#39FF14]">
                        <p className="text-xs font-black uppercase tracking-wider mb-1">Plat top</p>
                        <p className="text-xl font-black truncate">{stats.top_dish}</p>
                    </Card>
                    <Card>
                        <p className="text-xs font-black uppercase tracking-wider mb-1 text-[#888]">Temps moyen</p>
                        <p className="text-3xl font-black">{stats.avg_prep_time} min</p>
                    </Card>
                </div>

                <div className="grid md:grid-cols-2 gap-6 mb-8">
                    <Card>
                        <h3 className="font-black text-lg mb-4">Ventes sur 7 jours</h3>
                        <div className="flex items-end gap-2 h-40">
                            {weeklySales.map((s: any, i: number) => (
                                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                                    <div className="w-full bg-[#EFFF00] border-[2px] border-[#0B0C0F] rounded-t-lg shadow-[2px_2px_0_#0B0C0F]" style={{ height: `${Math.max(10, (s.amount / Math.max(...weeklySales.map((x: any) => x.amount || 1))) * 100)}%` }} />
                                    <span className="text-[10px] font-bold">{s.date}</span>
                                </div>
                            ))}
                        </div>
                    </Card>

                    <Card>
                        <h3 className="font-black text-lg mb-4">Commandes récentes</h3>
                        <div className="space-y-2">
                            {recentOrders.map((o: any) => (
                                <div key={o.id} className="flex items-center justify-between py-2 border-b border-dashed border-[#E5E5E5]">
                                    <div>
                                        <span className="font-black text-sm">{o.order_number}</span>
                                        <span className="text-xs font-bold text-[#888] ml-2">Table {o.table?.number}</span>
                                    </div>
                                    <span className="text-xs font-bold">{o.status}</span>
                                </div>
                            ))}
                        </div>
                    </Card>
                </div>
            </div>
        </>
    );
}
