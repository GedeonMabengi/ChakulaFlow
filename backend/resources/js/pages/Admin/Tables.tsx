import { Head, useForm } from '@inertiajs/react';
import Button from '@/components/chakula/button';
import Card from '@/components/chakula/card';
import { useState } from 'react';

export default function AdminTables({ tables }: { tables: any[] }) {
    const [showForm, setShowForm] = useState(false);
    const { data, setData, post, processing } = useForm({ number: '', capacity: 4, location: '' });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/admin/tables', { onSuccess: () => { setShowForm(false); setData({ number: '', capacity: 4, location: '' }); } });
    };

    return (
        <>
            <Head title="Admin — Tables" />
            <div>
                <div className="flex items-center justify-between mb-6">
                    <h1 className="font-black text-3xl">Tables & QR Codes</h1>
                    <div className="flex gap-2">
                        <Button variant="secondary" href="/admin/tables/download-all-qr">📥 Tous les QR (PDF)</Button>
                        <Button variant="primary" onClick={() => setShowForm(true)}>+ Nouvelle table</Button>
                    </div>
                </div>

                {showForm && (
                    <Card className="mb-6">
                        <h3 className="font-black text-lg mb-4">Nouvelle table</h3>
                        <form onSubmit={submit} className="flex gap-3 items-end">
                            <div className="flex-1">
                                <label className="block font-black text-xs uppercase tracking-wider mb-1">Numéro</label>
                                <input type="text" value={data.number} onChange={(e) => setData('number', e.target.value)} className="w-full px-3 py-2 border-[3px] border-[#0B0C0F] rounded-xl font-bold shadow-[4px_4px_0_#0B0C0F]" required />
                            </div>
                            <div className="w-32">
                                <label className="block font-black text-xs uppercase tracking-wider mb-1">Places</label>
                                <input type="number" value={data.capacity} onChange={(e) => setData('capacity', e.target.value)} className="w-full px-3 py-2 border-[3px] border-[#0B0C0F] rounded-xl font-bold shadow-[4px_4px_0_#0B0C0F]" />
                            </div>
                            <Button variant="secondary" type="submit" disabled={processing}>Ajouter</Button>
                            <Button variant="ghost" onClick={() => setShowForm(false)}>Annuler</Button>
                        </form>
                    </Card>
                )}

                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {tables.map((table) => (
                        <Card key={table.id}>
                            <div className="flex items-center justify-between mb-3">
                                <h3 className="font-black text-xl">Table {table.number}</h3>
                                <span className={`text-xs font-black px-2 py-1 rounded-full border-[2px] border-[#0B0C0F] ${table.is_active ? 'bg-[#39FF14]' : 'bg-[#E5E5E5]'}`}>
                                    {table.is_active ? 'Active' : 'Inactive'}
                                </span>
                            </div>
                            <p className="text-sm font-bold text-[#888] mb-3">{table.capacity} places • {table.orders_count} commandes</p>
                            <div className="bg-white border-[2px] border-[#0B0C0F] rounded-xl p-3 mb-3 text-center">
                                <div className="font-mono text-xs font-bold text-[#888] break-all">{table.qr_code_token}</div>
                            </div>
                            <div className="flex gap-2">
                                <Button variant="info" size="sm" className="flex-1" href={`/admin/tables/${table.id}/download-qr`}>📥 QR</Button>
                                <Button variant="primary" size="sm" className="flex-1">🔄</Button>
                            </div>
                        </Card>
                    ))}
                </div>
            </div>
        </>
    );
}
