import { Head, useForm } from '@inertiajs/react';
import Button from '@/components/chakula/button';

export default function Payment({ order }: { order: any }) {
    const { data, setData, post, processing } = useForm({ method: 'mobile_money', provider: 'mpesa', phone: '' });

    const submit = () => {
        post(`/order/${order.order_number}/payment`, {
            onSuccess: () => {
                window.location.href = `/order/${order.order_number}/invoice`;
            },
        });
    };

    return (
        <>
            <Head title="Paiement" />
            <div className="pb-8">
                <h1 className="font-black text-2xl mb-6">💳 Paiement</h1>

                <div className="bg-white border-[3px] border-[#0B0C0F] rounded-2xl p-5 shadow-[4px_4px_0_#0B0C0F] mb-6">
                    <h3 className="font-black mb-3">Récapitulatif</h3>
                    {order.items.map((item: any, idx: number) => (
                        <div key={idx} className="flex justify-between text-sm font-bold py-2 border-b border-dashed border-[#E5E5E5]">
                            <span>{item.quantity}× {item.dish_name_snapshot}</span>
                            <span>{(item.quantity * item.unit_price).toLocaleString()} CDF</span>
                        </div>
                    ))}
                    <div className="flex justify-between font-black text-xl bg-[#EFFF00] border-[3px] border-[#0B0C0F] rounded-xl p-3 mt-3 shadow-[4px_4px_0_#0B0C0F]">
                        <span>Total</span>
                        <span>{order.total_amount.toLocaleString()} CDF</span>
                    </div>
                </div>

                <div className="space-y-3 mb-6">
                    {[{ id: 'mpesa', label: '📱 MPesa', color: '#EFFF00' }, { id: 'airtel', label: '📱 Airtel Money', color: '#FF006E' }, { id: 'orange', label: '📱 Orange Money', color: '#00F0FF' }, { id: 'cash', label: '💵 Espèces', color: '#39FF14' }].map((m) => (
                        <button
                            key={m.id}
                            onClick={() => setData({ ...data, provider: m.id })}
                            className={`w-full text-left px-5 py-4 border-[3px] border-[#0B0C0F] rounded-2xl font-black shadow-[4px_4px_0_#0B0C0F] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] transition-all ${
                                data.provider === m.id ? 'bg-[#EFFF00]' : 'bg-white'
                            }`}
                        >
                            {m.label}
                        </button>
                    ))}
                </div>

                {data.provider !== 'cash' && (
                    <div className="mb-6">
                        <label className="block font-black text-sm uppercase tracking-wider mb-2">Numéro de téléphone</label>
                        <input
                            type="tel"
                            value={data.phone}
                            onChange={(e) => setData('phone', e.target.value)}
                            placeholder="+243..."
                            className="w-full px-4 py-3 border-[3px] border-[#0B0C0F] rounded-2xl font-bold shadow-[4px_4px_0_#0B0C0F] focus:outline-none focus:border-[#00F0FF] focus:shadow-[4px_4px_0_#00F0FF]"
                        />
                    </div>
                )}

                <Button variant="secondary" size="lg" className="w-full" onClick={submit} disabled={processing}>
                    {processing ? 'Traitement...' : 'Valider le paiement'}
                </Button>
            </div>
        </>
    );
}
