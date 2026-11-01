import { Head } from '@inertiajs/react';
import Button from '@/components/chakula/button';

export default function Invoice({ order }: { order: any }) {
    return (
        <>
            <Head title="Facture" />
            <div className="pb-8">
                <div className="bg-[#39FF14] border-[3px] border-[#0B0C0F] rounded-2xl p-4 mb-6 text-center shadow-[4px_4px_0_#0B0C0F]">
                    <h2 className="font-black text-lg">✅ Paiement confirmé</h2>
                </div>

                <div className="bg-white border-[3px] border-[#0B0C0F] rounded-2xl p-6 shadow-[4px_4px_0_#0B0C0F] mb-6">
                    <div className="text-center border-b-[2px] border-dashed border-[#E5E5E5] pb-4 mb-4">
                        <h3 className="font-black text-xl">🍲 {order.restaurant?.name}</h3>
                        <p className="text-xs font-bold text-[#888]">{new Date(order.created_at).toLocaleDateString('fr-FR')} • Table {order.table?.number}</p>
                    </div>

                    {order.items.map((item: any, idx: number) => (
                        <div key={idx} className="flex justify-between text-sm font-bold py-2 border-b border-dashed border-[#E5E5E5]">
                            <span>{item.quantity}× {item.dish_name_snapshot}</span>
                            <span>{(item.quantity * item.unit_price).toLocaleString()} CDF</span>
                        </div>
                    ))}

                    <div className="flex justify-between font-bold text-sm py-2 border-b-[2px] border-dashed border-[#0B0C0F]">
                        <span>TVA 16%</span>
                        <span>{order.tax_amount.toLocaleString()} CDF</span>
                    </div>

                    <div className="flex justify-between font-black text-xl bg-[#EFFF00] border-[3px] border-[#0B0C0F] rounded-xl p-3 mt-4 shadow-[4px_4px_0_#0B0C0F]">
                        <span>TOTAL</span>
                        <span>{order.total_amount.toLocaleString()} CDF</span>
                    </div>
                </div>

                <div className="grid gap-3">
                    <Button variant="primary" className="w-full">📥 Télécharger PDF</Button>
                    <Button variant="info" className="w-full">📱 Recevoir par SMS</Button>
                    <Button variant="ghost" className="w-full">✉️ Recevoir par Email</Button>
                    <Button variant="dark" href={`/menu/${order.table?.qr_code_token}`}>🔄 Nouvelle commande</Button>
                </div>
            </div>
        </>
    );
}
