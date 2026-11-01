import { Head, useForm } from '@inertiajs/react';
import Button from '@/components/chakula/button';
import Badge from '@/components/chakula/badge';
import { useState } from 'react';

export default function DishDetail({ table, dish }: { table: any; dish: any }) {
    const [qty, setQty] = useState(1);
    const { data, setData, post, processing } = useForm({
        dish_id: dish.id,
        quantity: 1,
        notes: '',
    });

    const addToCart = () => {
        const cart = JSON.parse(localStorage.getItem('cart_' + table.qr_code_token) || '[]');
        const existing = cart.find((i: any) => i.dish_id === dish.id);
        if (existing) {
            existing.quantity += qty;
            existing.notes = data.notes;
        } else {
            cart.push({
                dish_id: dish.id,
                name: dish.name,
                price: dish.price,
                quantity: qty,
                notes: data.notes,
                preparation_time: dish.preparation_time,
            });
        }
        localStorage.setItem('cart_' + table.qr_code_token, JSON.stringify(cart));
        post(`/menu/${table.qr_code_token}/cart`);
    };

    return (
        <>
            <Head title={dish.name} />
            <div className="pb-8">
                <div className="h-56 bg-gradient-to-br from-[#EFFF00] to-[#39FF14] border-b-[3px] border-[#0B0C0F] -mx-4 -mt-6 mb-6 flex items-center justify-center text-6xl">
                    🍽️
                </div>

                <h1 className="font-black text-2xl mb-2">{dish.name}</h1>
                <p className="text-sm font-semibold text-[#888] mb-4">{dish.description}</p>

                <div className="flex items-center gap-3 mb-6">
                    <span className="font-black text-3xl text-[#FF006E]">{dish.price.toLocaleString()} CDF</span>
                    <Badge variant="primary">⏱ {dish.preparation_time} min</Badge>
                </div>

                {/* Quantity */}
                <div className="flex items-center gap-3 mb-6">
                    <button onClick={() => setQty(Math.max(1, qty - 1))} className="w-12 h-12 border-[3px] border-[#0B0C0F] rounded-xl font-black text-xl shadow-[3px_3px_0_#0B0C0F] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] bg-white">-</button>
                    <span className="font-black text-2xl w-8 text-center">{qty}</span>
                    <button onClick={() => setQty(qty + 1)} className="w-12 h-12 border-[3px] border-[#0B0C0F] rounded-xl font-black text-xl shadow-[3px_3px_0_#0B0C0F] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] bg-white">+</button>
                </div>

                {/* Notes */}
                <div className="mb-6">
                    <label className="block font-black text-sm uppercase tracking-wider mb-2">Note pour la cuisine</label>
                    <input
                        type="text"
                        value={data.notes}
                        onChange={(e) => setData('notes', e.target.value)}
                        placeholder="Sans piment, bien cuit..."
                        className="w-full px-4 py-3 border-[3px] border-[#0B0C0F] rounded-2xl font-bold shadow-[4px_4px_0_#0B0C0F] focus:outline-none focus:border-[#00F0FF] focus:shadow-[4px_4px_0_#00F0FF]"
                    />
                </div>

                <Button variant="primary" size="lg" className="w-full mb-3" onClick={addToCart} disabled={processing}>
                    + Ajouter au panier
                </Button>
            </div>
        </>
    );
}
