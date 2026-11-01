import { Head, useForm } from '@inertiajs/react';
import Badge from '@/components/chakula/badge';
import Button from '@/components/chakula/button';
import { useEffect, useState } from 'react';

export default function KitchenDashboard({ orders: initialOrders }: { orders: any[] }) {
    const [orders, setOrders] = useState(initialOrders);
    const { put } = useForm();

    const playBeep = () => {
        try {
            const context = new (window.AudioContext || (window as any).webkitAudioContext)();
            const oscillator = context.createOscillator();
            const gain = context.createGain();
            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(880, context.currentTime); // A5
            gain.gain.setValueAtTime(0.1, context.currentTime);
            oscillator.connect(gain);
            gain.connect(context.destination);
            oscillator.start();
            oscillator.stop(context.currentTime + 0.1);
        } catch (e) {
            console.error('Audio beep failed', e);
        }
    };

    useEffect(() => {
        const es = new EventSource('/api/kitchen/stream');
        es.addEventListener('kitchen-update', (e) => {
            const data = JSON.parse(e.data);
            setOrders((prev) => {
                if (data.orders.length > prev.length) {
                    playBeep();
                }
                return data.orders;
            });
        });
        return () => es.close();
    }, []);

    const updateItemStatus = (itemId: number, status: string) => {
        put(`/kitchen/items/${itemId}`, { data: { status } });
    };

    return (
        <>
            <Head title="Cuisine — Commandes" />
            <div>
                <div className="flex items-center justify-between mb-6">
                    <h1 className="font-black text-3xl text-[#EFFF00]">Commandes actives</h1>
                    <Badge variant="primary">{orders.length} en cours</Badge>
                </div>

                {orders.length === 0 && (
                    <div className="text-center py-20 text-[#888] font-bold text-xl">Aucune commande active 🎉</div>
                )}

                <div className="grid gap-4">
                    {orders.map((order) => (
                        <div key={order.id} className="bg-[#181A20] border-[3px] border-[#2A2D36] rounded-2xl p-5 hover:border-[#EFFF00] transition-colors">
                            <div className="flex items-center justify-between mb-4">
                                <div className="flex items-center gap-3">
                                    <span className="font-mono font-bold text-2xl text-[#EFFF00]">{order.order_number}</span>
                                    <Badge variant="dark">Table {order.table?.number || 'N/A'}</Badge>
                                </div>
                                <span className="text-sm font-bold text-[#888]">{new Date(order.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>

                            <div className="space-y-3">
                                {order.items.map((item: any) => (
                                    <div key={item.id} className="bg-[#0B0C0F] border-[2px] border-[#333] rounded-xl p-3 flex items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="font-black text-white">{item.quantity}× {item.dish_name_snapshot}</span>
                                                {item.notes && <span className="text-xs font-bold text-[#EFFF00] truncate">📝 {item.notes}</span>}
                                            </div>
                                            <div className="text-xs font-bold text-[#888] mt-1">
                                                {item.preparation_time_estimated} min estimé
                                                {item.preparation_time_actual && ` • ${item.preparation_time_actual} min réel`}
                                            </div>
                                        </div>
                                        <div className="flex gap-2 flex-shrink-0">
                                            {item.status === 'pending' && (
                                                <Button variant="primary" size="sm" onClick={() => updateItemStatus(item.id, 'preparing')}>
                                                    ▶️ Commencer
                                                </Button>
                                            )}
                                            {item.status === 'preparing' && (
                                                <Button variant="secondary" size="sm" onClick={() => updateItemStatus(item.id, 'ready')}>
                                                    ✅ Prêt !
                                                </Button>
                                            )}
                                            {item.status === 'ready' && (
                                                <Button variant="dark" size="sm" onClick={() => updateItemStatus(item.id, 'served')}>
                                                    🍽️ Servi
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </>
    );
}
