import { Head, Link } from '@inertiajs/react';
import Card from '@/components/chakula/card';
import Button from '@/components/chakula/button';
import Badge from '@/components/chakula/badge';

export default function CashierDashboard({ orders, todayTotal, pendingCount }: {
    orders: any[];
    todayTotal: number;
    pendingCount: number;
}) {
    return (
        <>
            <Head title="Caisse — Commandes" />

            {/* Stats */}
            <div className="grid grid-cols-2 gap-4 mb-6">
                <Card className="bg-[#EFFF00]">
                    <p className="text-xs font-black uppercase tracking-wider">Encaissé auj.</p>
                    <p className="text-3xl font-black">{todayTotal.toLocaleString()} CDF</p>
                </Card>
                <Card>
                    <p className="text-xs font-black uppercase tracking-wider text-[#888]">À payer</p>
                    <p className="text-3xl font-black">{pendingCount}</p>
                </Card>
            </div>

            {/* Orders list */}
            <div className="space-y-3">
                {orders.length === 0 && (
                    <Card className="text-center py-12">
                        <p className="text-4xl mb-3">🎉</p>
                        <p className="font-black text-lg">Aucune commande en attente</p>
                        <p className="text-sm text-[#888] mt-1">Tout est payé. Prenez une pause !</p>
                    </Card>
                )}

                {orders.map((order: any) => (
                    <Card key={order.id} className="flex items-center justify-between gap-4">
                        <div className="min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                                <span className="font-black text-lg">{order.order_number}</span>
                                <Badge variant={order.status === 'ready' ? 'info' : 'accent'}>
                                    {order.status === 'ready' ? 'Prête' : 'Servie'}
                                </Badge>
                            </div>
                            <p className="text-sm text-[#666] truncate">
                                Table {order.table?.number ?? '—'} · {order.items?.length ?? 0} plat(s)
                            </p>
                            <p className="text-sm font-bold mt-1">
                                Total: {Number(order.total_amount).toLocaleString()} CDF
                                {order.paid_amount > 0 && (
                                    <span className="text-[#888] font-normal ml-2">
                                        (payé: {order.paid_amount.toLocaleString()} CDF)
                                    </span>
                                )}
                            </p>
                        </div>
                        <div className="flex flex-col items-end gap-2 shrink-0">
                            <span className="font-black text-xl text-[#FF006E]">
                                {order.remaining.toLocaleString()} CDF
                            </span>
                            <Button variant="primary" size="sm" href={`/cashier/orders/${order.id}`}>
                                Payer →
                            </Button>
                        </div>
                    </Card>
                ))}
            </div>
        </>
    );
}
