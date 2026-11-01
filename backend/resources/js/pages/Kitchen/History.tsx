import { Head } from '@inertiajs/react';
import Badge from '@/components/chakula/badge';

export default function KitchenHistory({ orders }: { orders: any }) {
    return (
        <>
            <Head title="Cuisine — Historique" />
            <div>
                <h1 className="font-black text-3xl text-[#EFFF00] mb-6">Historique du jour</h1>

                <div className="grid gap-3">
                    {orders.data?.map((order: any) => (
                        <div key={order.id} className="bg-[#181A20] border-[3px] border-[#2A2D36] rounded-2xl p-4">
                            <div className="flex items-center justify-between mb-2">
                                <span className="font-mono font-bold text-lg text-[#EFFF00]">{order.order_number}</span>
                                <Badge variant={order.status === 'completed' ? 'secondary' : order.status === 'cancelled' ? 'accent' : 'primary'}>
                                    {order.status}
                                </Badge>
                            </div>
                            <p className="text-sm font-bold text-[#888]">Table {order.table?.number} • {order.items?.length} plats</p>
                        </div>
                    ))}
                </div>
            </div>
        </>
    );
}
