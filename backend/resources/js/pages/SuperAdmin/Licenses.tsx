import { Head, useForm } from '@inertiajs/react';
import Button from '@/components/chakula/button';
import Card from '@/components/chakula/card';
import { useState } from 'react';

export default function Licenses({ licenses, restaurantsWithoutLicense }: { licenses: any[]; restaurantsWithoutLicense: any[] }) {
    const [showForm, setShowForm] = useState(false);
    const { data, setData, post, processing } = useForm({ restaurant_id: '', type: 'trial', max_tables: 0, max_users: 0, expires_at: '' });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/superadmin/licenses', { onSuccess: () => setShowForm(false) });
    };

    return (
        <>
            <Head title="SuperAdmin — Licences" />
            <div>
                <div className="flex items-center justify-between mb-6">
                    <h1 className="font-black text-3xl">Gestion des licences</h1>
                    <Button variant="primary" onClick={() => setShowForm(true)}>+ Générer licence</Button>
                </div>

                {showForm && (
                    <Card className="mb-6">
                        <h3 className="font-black text-lg mb-4">Nouvelle licence</h3>
                        <form onSubmit={submit} className="grid md:grid-cols-4 gap-3 items-end">
                            <div>
                                <label className="block font-black text-xs uppercase tracking-wider mb-1">Restaurant</label>
                                <select value={data.restaurant_id} onChange={(e) => setData('restaurant_id', e.target.value)} className="w-full px-3 py-2 border-[3px] border-[#0B0C0F] rounded-xl font-bold shadow-[4px_4px_0_#0B0C0F]" required>
                                    <option value="">Choisir...</option>
                                    {restaurantsWithoutLicense.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block font-black text-xs uppercase tracking-wider mb-1">Type</label>
                                <select value={data.type} onChange={(e) => setData('type', e.target.value)} className="w-full px-3 py-2 border-[3px] border-[#0B0C0F] rounded-xl font-bold shadow-[4px_4px_0_#0B0C0F]">
                                    <option value="trial">Essai</option>
                                    <option value="license">Licence</option>
                                    <option value="saas">SaaS</option>
                                </select>
                            </div>
                            <div>
                                <label className="block font-black text-xs uppercase tracking-wider mb-1">Expiration</label>
                                <input type="date" value={data.expires_at} onChange={(e) => setData('expires_at', e.target.value)} className="w-full px-3 py-2 border-[3px] border-[#0B0C0F] rounded-xl font-bold shadow-[4px_4px_0_#0B0C0F]" />
                            </div>
                            <div className="flex gap-2">
                                <Button variant="secondary" type="submit" disabled={processing}>Créer</Button>
                                <Button variant="ghost" onClick={() => setShowForm(false)}>Annuler</Button>
                            </div>
                        </form>
                    </Card>
                )}

                <div className="grid gap-3">
                    {licenses.map((license) => (
                        <Card key={license.id} className="flex items-center justify-between">
                            <div>
                                <h4 className="font-black">{license.restaurant?.name || 'N/A'}</h4>
                                <p className="text-xs font-bold text-[#888]">
                                    {license.license_key} • {license.type} • {license.status}
                                    {license.expires_at && ` • Exp: ${new Date(license.expires_at).toLocaleDateString('fr-FR')}`}
                                </p>
                            </div>
                            <div className="flex gap-2">
                                <span className={`w-3 h-3 rounded-full border-[2px] border-[#0B0C0F] ${license.status === 'active' ? 'bg-[#39FF14]' : 'bg-[#FF006E]'}`} />
                            </div>
                        </Card>
                    ))}
                </div>
            </div>
        </>
    );
}
