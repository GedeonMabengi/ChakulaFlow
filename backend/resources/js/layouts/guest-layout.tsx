import { Link } from '@inertiajs/react';

export default function GuestLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="min-h-screen bg-[#FAFAFA] text-[#0B0C0F]">
            <header className="sticky top-0 z-50 bg-[#FAFAFA]/90 border-b-[3px] border-[#0B0C0F] backdrop-blur-md">
                <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
                    <Link href="/">
                        <img src="/chakula-logo-horizontal.svg" alt="Chakula Flow" className="h-8" />
                    </Link>
                </div>
            </header>
            <main className="max-w-3xl mx-auto px-4 py-6">{children}</main>
        </div>
    );
}
