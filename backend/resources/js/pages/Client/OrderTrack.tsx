import { Head, Link } from '@inertiajs/react';
import Button from '@/components/chakula/button';
import Badge from '@/components/chakula/badge';
import { useEffect, useState } from 'react';

export default function OrderTrack({ order: initialOrder }: { order: any }) {
    const [order, setOrder] = useState(initialOrder);
    const statuses = ['pending', 'preparing', 'ready', 'served'];
    const currentIndex = statuses.indexOf(order.status);

    useEffect(() => {
        const es = new EventSource(`/api/orders/${order.order_number}/stream`);
        es.addEventListener('order-update', (e) => {
            const data = JSON.parse(e.data);
            
            setOrder((prev: any) => {
                if (data.order.status === 'ready' && prev.status !== 'ready') {
                    if ('vibrate' in navigator) {
                        navigator.vibrate([200, 100, 200]);
                    }
                    if (Notification.permission === 'granted') {
                        new Notification('🍽️ Chakula Flow', {
                            body: 'Votre commande est prête !',
                            icon: '/favicon.svg'
                        });
                    }
                }
                
                return {
                    ...prev,
                    status: data.order.status,
                    items: prev.items.map((item: any) => {
                        const updated = data.items.find((i: any) => i.id === item.id);
                        return updated ? { ...item, ...updated } : item;
                    }),
                };
            });
        });

        // Request notification permission
        if (Notification.permission === 'default') {
            Notification.requestPermission();
        }

        return () => es.close();
    }, [order.order_number]);

    return (
        <>
            <Head title={`Commande ${order.order_number}`} />
            <div className="pb-8">
                <div className="bg-white border-[3px] border-[#0B0C0F] rounded-2xl p-5 shadow-[4px_4px_0_#0B0C0F] mb-6">
                    <div className="flex items-center justify-between mb-2">
                        <h1 className="font-black text-xl">Commande #{order.order_number}</h1>
                        <Badge variant={order.status === 'ready' ? 'secondary' : order.status === 'served' ? 'dark' : 'primary'}>
                            {order.status === 'pending' && '⏳ En attente'}
                            {order.status === 'preparing' && '⏱ En préparation'}
                            {order.status === 'ready' && '✅ Prête !'}
                            {order.status === 'served' && '🍽️ Servie'}
                        </Badge>
                    </div>
                    <p className="text-sm font-bold text-[#888]">Table {order.table?.number || '-'}</p>
                </div>

                {/* Timeline */}
                <div className="space-y-4 mb-8">
                    {order.items.map((item: any, idx: number) => (
                        <div key={idx} className={`border-[3px] border-[#0B0C0F] rounded-2xl p-4 shadow-[4px_4px_0_#0B0C0F] ${
                            item.status === 'ready' ? 'bg-[#39FF14]' : item.status === 'preparing' ? 'bg-[#EFFF00]' : 'bg-white'
                        }`}>
                            <div className="flex items-center justify-between">
                                <div>
                                    <h4 className="font-black">{item.dish_name_snapshot}</h4>
                                    <p className="text-xs font-bold">{item.quantity}× • {item.preparation_time_estimated} min estimé</p>
                                </div>
                                <Badge variant={item.status === 'ready' ? 'secondary' : item.status === 'preparing' ? 'primary' : 'ghost'}>
                                    {item.status === 'pending' && '⏳ En attente'}
                                    {item.status === 'preparing' && '⏱ En cours'}
                                    {item.status === 'ready' && '✅ Prêt !'}
                                    {item.status === 'served' && '🍽️ Servi'}
                                </Badge>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Progress */}
                <div className="bg-white border-[3px] border-[#0B0C0F] rounded-2xl p-5 shadow-[4px_4px_0_#0B0C0F] mb-6">
                    <p className="font-black text-sm mb-2">Progression</p>
                    <div className="h-4 bg-[#E5E5E5] rounded-full border-[2px] border-[#0B0C0F] overflow-hidden">
                        <div className="h-full bg-[#EFFF00] transition-all" style={{ width: `${((currentIndex + 1) / statuses.length) * 100}%` }} />
                    </div>
                </div>

                {order.status === 'served' && (
                    <Link href={`/order/${order.order_number}/payment`}>
                        <Button variant="primary" size="lg" className="w-full">💳 Demander l'addition</Button>
                    </Link>
                )}
            </div>
        </>
    );
}
