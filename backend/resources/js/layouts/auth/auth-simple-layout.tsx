import { Link } from '@inertiajs/react';
import type { AuthLayoutProps } from '@/types';

export default function AuthSimpleLayout({ children, title, description }: AuthLayoutProps) {
    return (
        <div className="min-h-screen bg-[#FAFAFA] flex flex-col items-center justify-center p-4 md:p-8 relative overflow-hidden">
            {/* Background decorative shapes */}
            <div className="absolute top-[-100px] right-[-100px] w-[300px] h-[300px] bg-[#EFFF00] rounded-full opacity-20 blur-[80px] pointer-events-none" />
            <div className="absolute bottom-[-80px] left-[-80px] w-[250px] h-[250px] bg-[#39FF14] rounded-full opacity-15 blur-[80px] pointer-events-none" />

            <div className="w-full max-w-md relative z-10">
                {/* Card */}
                <div className="bg-white border-[3px] border-[#0B0C0F] rounded-3xl p-8 md:p-10 shadow-[8px_8px_0_#0B0C0F]">
                    {/* Header */}
                    <div className="flex flex-col items-center gap-4 mb-8">
                        <Link href="/" className="flex flex-col items-center gap-2">
                            <img src="/chakula-logo-horizontal.svg" alt="Chakula Flow" className="h-10" />
                        </Link>

                        <div className="text-center space-y-1">
                            <h1 className="text-2xl font-black tracking-tight text-[#0B0C0F]">{title}</h1>
                            {description && (
                                <p className="text-sm font-bold text-[#888] leading-relaxed">{description}</p>
                            )}
                        </div>
                    </div>

                    {children}
                </div>

                {/* Footer */}
                <p className="text-center text-xs font-bold text-[#888] mt-6">
                    © 2026 Chakula Flow — GMK_dev
                </p>
            </div>
        </div>
    );
}
