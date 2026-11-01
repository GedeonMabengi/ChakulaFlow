import { Link, usePage } from '@inertiajs/react';
import { type PropsWithChildren } from 'react';
import { CreditCard, LayoutDashboard, LogOut, Receipt } from 'lucide-react';

export default function CashierLayout({ children }: PropsWithChildren) {
    const { auth } = usePage().props as any;
    const user = auth?.user;

    return (
        <div className="min-h-screen bg-[#FAFAFA] text-[#0B0C0F]">
            {/* Header */}
            <header className="sticky top-0 z-30 bg-[#0B0C0F] text-white border-b-3 border-[#EFFF00]">
                <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-[#EFFF00] border-2 border-white flex items-center justify-center">
                            <Receipt className="w-4 h-4 text-[#0B0C0F]" />
                        </div>
                        <span className="font-black text-lg tracking-tight">Caisse</span>
                    </div>
                    <div className="flex items-center gap-4">
                        <span className="hidden sm:inline text-sm font-bold text-[#888]">{user?.name}</span>
                        <Link
                            href="/logout"
                            method="post"
                            as="button"
                            className="p-2 hover:bg-white/10 rounded-none transition-colors"
                            title="Déconnexion"
                        >
                            <LogOut className="w-4 h-4" />
                        </Link>
                    </div>
                </div>
            </header>

            {/* Nav tabs */}
            <nav className="bg-white border-b-3 border-[#0B0C0F]">
                <div className="max-w-5xl mx-auto px-4">
                    <div className="flex gap-0">
                        <NavLink href="/cashier" icon={<LayoutDashboard className="w-4 h-4" />} label="À payer" />
                    </div>
                </div>
            </nav>

            {/* Main */}
            <main className="max-w-5xl mx-auto px-4 py-6">
                {children}
            </main>
        </div>
    );
}

function NavLink({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
    const { url } = usePage();
    const active = url.startsWith(href);
    return (
        <Link
            href={href}
            className={`flex items-center gap-2 px-5 py-3 text-sm font-bold border-r-3 border-[#0B0C0F] transition-all ${
                active
                    ? 'bg-[#EFFF00] text-[#0B0C0F]'
                    : 'text-[#666] hover:bg-[#F5F5F5]'
            }`}
        >
            {icon}
            {label}
        </Link>
    );
}
