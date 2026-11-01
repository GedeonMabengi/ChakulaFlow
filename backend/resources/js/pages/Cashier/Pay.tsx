import { Head, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';
import Card from '@/components/chakula/card';
import Button from '@/components/chakula/button';

const METHODS = [
    { key: 'cash', label: '💵 Espèces' },
    { key: 'mobile_money', label: '📱 Mobile Money' },
    { key: 'card', label: '💳 Carte' },
    { key: 'bank_transfer', label: '🏦 Virement' },
];

export default function CashierPay({ order, paidAmount, remaining }: {
    order: any;
    paidAmount: number;
    remaining: number;
}) {
    const { data, setData, post, processing, errors } = useForm({
        amount: remaining,
        method: 'cash',
        reference: '',
    });

    function submit(e: FormEvent) {
        e.preventDefault();
        post(`/cashier/orders/${order.id}/pay`);
    }

    return (
        <>
            <Head title={`Caisse — ${order.order_number}`} />

            <div className="max-w-md mx-auto">
                {/* Order summary */}
                <Card className="mb-4 bg-[#0B0C0F] text-white">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-bold text-[#888]">Commande</span>
                        <span className="font-black text-lg">{order.order_number}</span>
                    </div>
                    <div className="flex items-center justify-between mb-1">
                        <span className="text-sm text-[#AAA]">Table</span>
                        <span className="font-bold">{order.table?.number ?? '—'}</span>
                    </div>
                    <div className="border-t border-[#333] my-3" />
                    <div className="flex items-center justify-between mb-1">
                        <span className="text-sm text-[#AAA]">Total</span>
                        <span className="font-bold">{Number(order.total_amount).toLocaleString()} CDF</span>
                    </div>
                    {paidAmount > 0 && (
                        <div className="flex items-center justify-between mb-1">
                            <span className="text-sm text-[#AAA]">Déjà payé</span>
                            <span className="font-bold text-[#39FF14]">{paidAmount.toLocaleString()} CDF</span>
                        </div>
                    )}
                    <div className="flex items-center justify-between mt-2">
                        <span className="text-sm font-black uppercase text-[#EFFF00]">Reste dû</span>
                        <span className="font-black text-2xl text-[#EFFF00]">{remaining.toLocaleString()} CDF</span>
                    </div>
                </Card>

                {/* Items recap */}
                <Card className="mb-4">
                    <h3 className="font-black text-sm uppercase tracking-wider mb-3">Détail</h3>
                    <div className="space-y-2">
                        {order.items?.map((item: any) => (
                            <div key={item.id} className="flex items-center justify-between text-sm">
                                <span className="font-bold">{item.quantity}x {item.dish_name_snapshot ?? item.dish?.name}</span>
                                <span className="font-mono">{Number(item.total_price).toLocaleString()} CDF</span>
                            </div>
                        ))}
                    </div>
                </Card>

                {/* Payment form */}
                <Card>
                    <form onSubmit={submit} className="space-y-4">
                        <div>
                            <label className="block text-xs font-black uppercase tracking-wider mb-2">Mode de paiement</label>
                            <div className="grid grid-cols-2 gap-2">
                                {METHODS.map((m) => (
                                    <button
                                        key={m.key}
                                        type="button"
                                        onClick={() => setData('method', m.key)}
                                        className={`border-3 p-3 text-sm font-bold text-left transition-all ${
                                            data.method === m.key
                                                ? 'bg-[#EFFF00] border-[#0B0C0F] shadow-[4px_4px_0_#0B0C0F]'
                                                : 'bg-white border-[#DDD] hover:border-[#0B0C0F]'
                                        }`}
                                    >
                                        {m.label}
                                    </button>
                                ))}
                            </div>
                            {errors.method && <p className="text-[#FF006E] text-xs font-bold mt-1">{errors.method}</p>}
                        </div>

                        <div>
                            <label className="block text-xs font-black uppercase tracking-wider mb-2">Montant (CDF)</label>
                            <input
                                type="number"
                                step="0.01"
                                min="0.01"
                                max={remaining}
                                value={data.amount}
                                onChange={(e) => setData('amount', parseFloat(e.target.value))}
                                className="w-full border-3 border-[#0B0C0F] bg-white px-4 py-3 font-mono font-bold text-lg focus:outline-none focus:shadow-[4px_4px_0_#0B0C0F] transition-shadow"
                            />
                            {errors.amount && <p className="text-[#FF006E] text-xs font-bold mt-1">{errors.amount}</p>}
                        </div>

                        <div>
                            <label className="block text-xs font-black uppercase tracking-wider mb-2">Référence (optionnel)</label>
                            <input
                                type="text"
                                value={data.reference}
                                onChange={(e) => setData('reference', e.target.value)}
                                placeholder="N° transaction, nom client..."
                                className="w-full border-3 border-[#0B0C0F] bg-white px-4 py-3 font-bold text-sm focus:outline-none focus:shadow-[4px_4px_0_#0B0C0F] transition-shadow"
                            />
                        </div>

                        <div className="flex gap-3 pt-2">
                            <Button variant="ghost" href="/cashier" className="flex-1">Annuler</Button>
                            <Button type="submit" variant="primary" size="lg" className="flex-[2]" disabled={processing}>
                                {processing ? 'Enregistrement...' : `💰 Encaisser ${Number(data.amount).toLocaleString()} CDF`}
                            </Button>
                        </div>
                    </form>
                </Card>
            </div>
        </>
    );
}
