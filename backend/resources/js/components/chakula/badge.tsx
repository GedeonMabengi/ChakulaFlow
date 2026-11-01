const variants = {
    primary: 'bg-[#EFFF00]',
    secondary: 'bg-[#39FF14]',
    accent: 'bg-[#FF006E] text-white',
    info: 'bg-[#00F0FF]',
    dark: 'bg-[#0B0C0F] text-[#FAFAFA]',
    ghost: 'bg-white',
};

export default function Badge({ variant = 'primary', children, className = '' }: { variant?: keyof typeof variants; children: React.ReactNode; className?: string }) {
    return (
        <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full font-black text-xs border-[2px] border-[#0B0C0F] shadow-[2px_2px_0_#0B0C0F] ${variants[variant]} ${className}`}>
            {children}
        </span>
    );
}
