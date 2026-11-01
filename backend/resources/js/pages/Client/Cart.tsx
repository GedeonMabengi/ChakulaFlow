import { Head, useForm } from '@inertiajs/react';
import Button from '@/components/chakula/button';
import { useState, useEffect } from 'react';

export default function Cart({ table }: { table: any }) {
    const [items, setItems] = useState<any[]>([]);
    const { post, processing } = useForm({ items: [] as any[], type: 'dine_in', notes: '' });

    useEffect(() => {
        const cart = JSON.parse(localStorage.getItem('cart_' + table.qr_code_token) || '[]');
        setItems(cart);
    }, [table.qr_code_token]);

    const removeItem = (index: number) => {
        const updated = items.filter((_, i) => i !== index);
        setItems(updated);
        localStorage.setItem('cart_' + table.qr_code_token, JSON.stringify(updated));
    };

    const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const tax = Math.round(subtotal * 0.16);
    const total = subtotal + tax;

    const submitOrder = () => {
        post(`/menu/${table.qr_code_token}/order`, {
            data: { items, type: 'dine_in', notes: '' },
            onSuccess: () => {
                localStorage.removeItem('cart_' + table.qr_code_token);
            },
        });
    };

    return (
        <>
            <Head title="Panier" />
            <div className="pb-8">
                <h1 className="font-black text-2xl mb-6">🛍️ Votre panier</h1>

                {items.length === 0 ? (
                    <div className="text-center py-12">
                        <p className="font-bold text-[#888] mb-4">Votre panier est vide</p>
                        <Button variant="primary" href={`/menu/${table.qr_code_token}`}>Parcourir le menu</Button>
                    </div>
                ) : (
                    <>
                        <div className="space-y-3 mb-6">
                            {items.map((item, idx) => (
                                <div key={idx} className="bg-white border-[3px] border-[#0B0C0F] rounded-2xl p-4 shadow-[4px_4px_0_#0B0C0F] flex items-center gap-3">
                                    <div className="w-14 h-14 bg-gradient-to-br from-[#EFFF00] to-[#39FF14] rounded-xl border-[2px] border-[#0B0C0F] flex items-center justify-center text-xl flex-shrink-0">🍽️</div>
                                    <div className="flex-1 min-w-0">
                                        <h4 className="font-black text-sm truncate">{item.name}</h4>
                                        <p className="text-xs font-bold text-[#888]">{item.quantity}× {item.price.toLocaleString()} CDF</p>
                                        {item.notes && <p className="text-xs font-bold text-[#FF006E] mt-1">📝 {item.notes}</p>}
                                    </div>
                                    <button onClick={() => removeItem(idx)} className="text-[#FF006E] font-black text-xl px-2">🗑</button>
                                </div>
                            ))}
                        </div>

                        <div className="border-t-[3px] border-dashed border-[#0B0C0F] pt-4 mb-6 space-y-2">
                            <div className="flex justify-between font-bold text-sm"><span>Sous-total</span><span>{subtotal.toLocaleString()} CDF</span></div>
                            <div className="flex justify-between font-bold text-sm"><span>TVA 16%</span><span>{tax.toLocaleString()} CDF</span></div>
                            <div className="flex justify-between font-black text-xl bg-[#EFFF00] border-[3px] border-[#0B0C0F] rounded-xl p-3 shadow-[4px_4px_0_#0B0C0F]">
                                <span>Total</span>
                                <span>{total.toLocaleString()} CDF</span>
                            </div>
                        </div>

                        <Button variant="secondary" size="lg" className="w-full" onClick={submitOrder} disabled={processing}>
                            Commander →
                        </Button>
                        <p className="text-xs font-bold text-center text-[#888] mt-3">En commandant, vous acceptez les CGV du restaurant</p>
                    </>
                )}
            </div>
        </>
    );
}
