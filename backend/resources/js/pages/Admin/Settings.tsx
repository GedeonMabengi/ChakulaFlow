import { Head, useForm } from '@inertiajs/react';
import Button from '@/components/chakula/button';
import Card from '@/components/chakula/card';

export default function AdminSettings({ restaurant }: { restaurant: any }) {
    const { data, setData, post, processing } = useForm({
        name: restaurant.name,
        address: restaurant.address || '',
        city: restaurant.city || '',
        phone: restaurant.phone || '',
        email: restaurant.email || '',
        tax_rate: restaurant.tax_rate,
        currency: restaurant.currency,
        wifi_name: restaurant.wifi_name || '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/admin/settings', { method: 'put' });
    };

    return (
        <>
            <Head title="Admin — Paramètres" />
            <div>
                <h1 className="font-black text-3xl mb-6">Paramètres du restaurant</h1>

                <Card>
                    <form onSubmit={submit} className="grid md:grid-cols-2 gap-5">
                        <div>
                            <label className="block font-black text-xs uppercase tracking-wider mb-1">Nom du restaurant</label>
                            <input type="text" value={data.name} onChange={(e) => setData('name', e.target.value)} className="w-full px-3 py-2 border-[3px] border-[#0B0C0F] rounded-xl font-bold shadow-[4px_4px_0_#0B0C0F]" required />
                        </div>
                        <div>
                            <label className="block font-black text-xs uppercase tracking-wider mb-1">Téléphone</label>
                            <input type="text" value={data.phone} onChange={(e) => setData('phone', e.target.value)} className="w-full px-3 py-2 border-[3px] border-[#0B0C0F] rounded-xl font-bold shadow-[4px_4px_0_#0B0C0F]" />
                        </div>
                        <div>
                            <label className="block font-black text-xs uppercase tracking-wider mb-1">Email</label>
                            <input type="email" value={data.email} onChange={(e) => setData('email', e.target.value)} className="w-full px-3 py-2 border-[3px] border-[#0B0C0F] rounded-xl font-bold shadow-[4px_4px_0_#0B0C0F]" />
                        </div>
                        <div>
                            <label className="block font-black text-xs uppercase tracking-wider mb-1">Adresse</label>
                            <input type="text" value={data.address} onChange={(e) => setData('address', e.target.value)} className="w-full px-3 py-2 border-[3px] border-[#0B0C0F] rounded-xl font-bold shadow-[4px_4px_0_#0B0C0F]" />
                        </div>
                        <div>
                            <label className="block font-black text-xs uppercase tracking-wider mb-1">TVA (%)</label>
                            <input type="number" step="0.01" value={data.tax_rate} onChange={(e) => setData('tax_rate', e.target.value)} className="w-full px-3 py-2 border-[3px] border-[#0B0C0F] rounded-xl font-bold shadow-[4px_4px_0_#0B0C0F]" required />
                        </div>
                        <div>
                            <label className="block font-black text-xs uppercase tracking-wider mb-1">Devise</label>
                            <select value={data.currency} onChange={(e) => setData('currency', e.target.value)} className="w-full px-3 py-2 border-[3px] border-[#0B0C0F] rounded-xl font-bold shadow-[4px_4px_0_#0B0C0F]">
                                <option value="CDF">CDF</option>
                                <option value="USD">USD</option>
                            </select>
                        </div>
                        <div className="md:col-span-2">
                            <label className="block font-black text-xs uppercase tracking-wider mb-1">Nom WiFi (affiché sur le menu)</label>
                            <input type="text" value={data.wifi_name} onChange={(e) => setData('wifi_name', e.target.value)} className="w-full px-3 py-2 border-[3px] border-[#0B0C0F] rounded-xl font-bold shadow-[4px_4px_0_#0B0C0F]" />
                        </div>
                        <div className="md:col-span-2">
                            <Button variant="primary" type="submit" disabled={processing}>💾 Enregistrer</Button>
                        </div>
                    </form>
                </Card>
            </div>
        </>
    );
}
