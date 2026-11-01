import { Head, useForm } from '@inertiajs/react';
import Button from '@/components/chakula/button';
import Card from '@/components/chakula/card';
import { useState } from 'react';

export default function AdminMenu({ categories }: { categories: any[] }) {
    const [showDishForm, setShowDishForm] = useState(false);
    const { data, setData, post, processing } = useForm({
        category_id: '',
        name: '',
        description: '',
        price: '',
        preparation_time: '15',
        is_available: true,
    });

    const submitDish = (e: React.FormEvent) => {
        e.preventDefault();
        post('/admin/dishes', { onSuccess: () => setShowDishForm(false) });
    };

    return (
        <>
            <Head title="Admin — Menu" />
            <div>
                <div className="flex items-center justify-between mb-6">
                    <h1 className="font-black text-3xl">Gestion du menu</h1>
                    <Button variant="primary" onClick={() => setShowDishForm(true)}>+ Ajouter un plat</Button>
                </div>

                {showDishForm && (
                    <Card className="mb-6">
                        <h3 className="font-black text-lg mb-4">Nouveau plat</h3>
                        <form onSubmit={submitDish} className="grid md:grid-cols-2 gap-4">
                            <div>
                                <label className="block font-black text-xs uppercase tracking-wider mb-1">Catégorie</label>
                                <select value={data.category_id} onChange={(e) => setData('category_id', e.target.value)} className="w-full px-3 py-2 border-[3px] border-[#0B0C0F] rounded-xl font-bold shadow-[4px_4px_0_#0B0C0F]">
                                    <option value="">Choisir...</option>
                                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block font-black text-xs uppercase tracking-wider mb-1">Nom</label>
                                <input type="text" value={data.name} onChange={(e) => setData('name', e.target.value)} className="w-full px-3 py-2 border-[3px] border-[#0B0C0F] rounded-xl font-bold shadow-[4px_4px_0_#0B0C0F]" required />
                            </div>
                            <div>
                                <label className="block font-black text-xs uppercase tracking-wider mb-1">Prix (CDF)</label>
                                <input type="number" value={data.price} onChange={(e) => setData('price', e.target.value)} className="w-full px-3 py-2 border-[3px] border-[#0B0C0F] rounded-xl font-bold shadow-[4px_4px_0_#0B0C0F]" required />
                            </div>
                            <div>
                                <label className="block font-black text-xs uppercase tracking-wider mb-1">Temps (min)</label>
                                <input type="number" value={data.preparation_time} onChange={(e) => setData('preparation_time', e.target.value)} className="w-full px-3 py-2 border-[3px] border-[#0B0C0F] rounded-xl font-bold shadow-[4px_4px_0_#0B0C0F]" required />
                            </div>
                            <div className="md:col-span-2 flex gap-3">
                                <Button variant="secondary" type="submit" disabled={processing}>Enregistrer</Button>
                                <Button variant="ghost" onClick={() => setShowDishForm(false)}>Annuler</Button>
                            </div>
                        </form>
                    </Card>
                )}

                <div className="space-y-6">
                    {categories.map((cat) => (
                        <div key={cat.id}>
                            <h2 className="font-black text-xl mb-3 flex items-center gap-2">
                                <span className="w-3 h-3 bg-[#EFFF00] border-[2px] border-[#0B0C0F] rounded-full inline-block" />
                                {cat.name}
                            </h2>
                            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {cat.dishes.map((dish: any) => (
                                    <Card key={dish.id} className={dish.is_available ? '' : 'opacity-50'}>
                                        <div className="h-24 bg-gradient-to-br from-[#EFFF00] to-[#39FF14] rounded-xl border-[2px] border-[#0B0C0F] mb-3 flex items-center justify-center text-3xl">🍽️</div>
                                        <h4 className="font-black">{dish.name}</h4>
                                        <p className="text-sm font-bold text-[#888] line-clamp-1">{dish.description}</p>
                                        <div className="flex items-center justify-between mt-2">
                                            <span className="font-black text-[#FF006E]">{dish.price.toLocaleString()} CDF</span>
                                            <span className="text-xs font-bold">{dish.preparation_time} min</span>
                                        </div>
                                    </Card>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </>
    );
}
