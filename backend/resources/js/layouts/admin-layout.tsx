import { Link } from '@inertiajs/react';

const navItems = [
    { label: 'Dashboard', href: '/admin', icon: '📊' },
    { label: 'Menu', href: '/admin/menu', icon: '🍽️' },
    { label: 'Tables', href: '/admin/tables', icon: '🪑' },
    { label: 'Employés', href: '/admin/staff', icon: '👥' },
    { label: 'Rapports', href: '/admin/reports', icon: '📈' },
    { label: 'Paramètres', href: '/admin/settings', icon: '⚙️' },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="min-h-screen bg-[#FAFAFA] text-[#0B0C0F] flex">
            <aside className="w-64 bg-[#0B0C0F] text-[#FAFAFA] flex-shrink-0 border-r-[3px] border-[#0B0C0F]">
                <div className="p-6">
                    <Link href="/admin">
                        <img src="/chakula-logo-horizontal.svg" alt="Chakula Flow" className="h-8" style={{ filter: 'brightness(0) invert(1)' }} />
                    </Link>
                    <p className="text-xs font-bold text-[#888] mt-1 uppercase tracking-wider">Administration</p>
                </div>
                <nav className="px-4 pb-6 space-y-2">
                    {navItems.map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            className="flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm hover:bg-[#EFFF00] hover:text-[#0B0C0F] transition-colors"
                        >
                            <span>{item.icon}</span>
                            {item.label}
                        </Link>
                    ))}
                </nav>
            </aside>
            <div className="flex-1 flex flex-col">
                <header className="bg-white border-b-[3px] border-[#0B0C0F] px-8 py-4 flex items-center justify-between">
                    <h1 className="font-black text-lg">Tableau de bord</h1>
                    <div className="flex items-center gap-4">
                        <span className="text-sm font-bold text-[#888]">{new Date().toLocaleDateString('fr-FR')}</span>
                        <Link href="/logout" method="post" as="button" className="text-sm font-bold text-[#FF006E] hover:underline">
                            Déconnexion
                        </Link>
                    </div>
                </header>
                <main className="flex-1 p-8 overflow-auto">{children}</main>
            </div>
        </div>
    );
}
