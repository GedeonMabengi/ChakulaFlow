import { Head, useForm } from '@inertiajs/react';
import Button from '@/components/chakula/button';
import Card from '@/components/chakula/card';
import { useState } from 'react';

export default function AdminStaff({ staff }: { staff: any[] }) {
    const [showForm, setShowForm] = useState(false);
    const { data, setData, post, processing } = useForm({ name: '', phone: '', email: '', role: 'server', password: '' });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/admin/staff', { onSuccess: () => { setShowForm(false); setData({ name: '', phone: '', email: '', role: 'server', password: '' }); } });
    };

    return (
        <>
            <Head title="Admin — Employés" />
            <div>
                <div className="flex items-center justify-between mb-6">
                    <h1 className="font-black text-3xl">Gestion des employés</h1>
                    <Button variant="primary" onClick={() => setShowForm(true)}>+ Ajouter</Button>
                </div>

                {showForm && (
                    <Card className="mb-6">
                        <h3 className="font-black text-lg mb-4">Nouvel employé</h3>
                        <form onSubmit={submit} className="grid md:grid-cols-3 gap-3">
                            <input type="text" placeholder="Nom" value={data.name} onChange={(e) => setData('name', e.target.value)} className="px-3 py-2 border-[3px] border-[#0B0C0F] rounded-xl font-bold shadow-[4px_4px_0_#0B0C0F]" required />
                            <input type="tel" placeholder="Téléphone" value={data.phone} onChange={(e) => setData('phone', e.target.value)} className="px-3 py-2 border-[3px] border-[#0B0C0F] rounded-xl font-bold shadow-[4px_4px_0_#0B0C0F]" required />
                            <input type="email" placeholder="Email (opt.)" value={data.email} onChange={(e) => setData('email', e.target.value)} className="px-3 py-2 border-[3px] border-[#0B0C0F] rounded-xl font-bold shadow-[4px_4px_0_#0B0C0F]" />
                            <select value={data.role} onChange={(e) => setData('role', e.target.value)} className="px-3 py-2 border-[3px] border-[#0B0C0F] rounded-xl font-bold shadow-[4px_4px_0_#0B0C0F]">
                                <option value="server">Serveur</option>
                                <option value="chef">Cuisinier</option>
                                <option value="cashier">Caissier</option>
                            </select>
                            <input type="password" placeholder="Mot de passe temp." value={data.password} onChange={(e) => setData('password', e.target.value)} className="px-3 py-2 border-[3px] border-[#0B0C0F] rounded-xl font-bold shadow-[4px_4px_0_#0B0C0F]" required />
                            <div className="flex gap-2">
                                <Button variant="secondary" type="submit" disabled={processing}>Enregistrer</Button>
                                <Button variant="ghost" onClick={() => setShowForm(false)}>Annuler</Button>
                            </div>
                        </form>
                    </Card>
                )}

                <div className="grid gap-3">
                    {staff.map((user) => (
                        <Card key={user.id} className="flex items-center justify-between">
                            <div>
                                <h4 className="font-black">{user.name}</h4>
                                <p className="text-xs font-bold text-[#888]">{user.phone} • {user.role}</p>
                            </div>
                            <div className="flex gap-2">
                                <Button variant="info" size="sm">🔄 MDP</Button>
                                <Button variant="accent" size="sm">❌</Button>
                            </div>
                        </Card>
                    ))}
                </div>
            </div>
        </>
    );
}
