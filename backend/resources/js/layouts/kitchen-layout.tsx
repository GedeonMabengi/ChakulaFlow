import { Link } from '@inertiajs/react';

export default function KitchenLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="min-h-screen bg-[#0B0C0F] text-[#FAFAFA]">
            <header className="sticky top-0 z-50 bg-[#0B0C0F] border-b-[3px] border-[#EFFF00]">
                <div className="px-6 py-4 flex items-center justify-between">
                    <Link href="/kitchen">
                        <img src="/chakula-logo-horizontal.svg" alt="Chakula Flow" className="h-8" style={{ filter: 'brightness(0) invert(1)' }} />
                    </Link>
                    <nav className="flex gap-3">
                        <Link href="/kitchen" className="px-4 py-2 bg-[#EFFF00] text-[#0B0C0F] font-black border-[3px] border-[#0B0C0F] rounded-full shadow-[4px_4px_0_#0B0C0F] active:shadow-none active:translate-x-[2px] active:translate-y-[2px]">
                            Commandes
                        </Link>
                        <Link href="/kitchen/history" className="px-4 py-2 bg-[#0B0C0F] text-[#FAFAFA] font-black border-[3px] border-[#FAFAFA] rounded-full shadow-[4px_4px_0_#FAFAFA] active:shadow-none active:translate-x-[2px] active:translate-y-[2px]">
                            Historique
                        </Link>
                    </nav>
                </div>
            </header>
            <main className="p-6">{children}</main>
        </div>
    );
}
