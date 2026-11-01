import { Link } from '@inertiajs/react';

const variants = {
    primary: 'bg-[#EFFF00] text-[#0B0C0F]',
    secondary: 'bg-[#39FF14] text-[#0B0C0F]',
    accent: 'bg-[#FF006E] text-white',
    info: 'bg-[#00F0FF] text-[#0B0C0F]',
    dark: 'bg-[#0B0C0F] text-[#FAFAFA]',
    ghost: 'bg-white text-[#0B0C0F]',
};

const sizes = {
    sm: 'px-5 py-2 text-sm',
    md: 'px-7 py-3 text-base',
    lg: 'px-9 py-4 text-lg',
};

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: keyof typeof variants;
    size?: keyof typeof sizes;
    href?: string;
}

export default function Button({ variant = 'primary', size = 'md', href, className = '', children, ...props }: ButtonProps) {
    const classes = `inline-flex items-center justify-center gap-2 font-black border-[3px] border-[#0B0C0F] rounded-full shadow-[4px_4px_0_#0B0C0F] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] transition-all ${variants[variant]} ${sizes[size]} ${className}`;

    if (href) {
        return (
            <Link href={href} className={classes}>
                {children}
            </Link>
        );
    }

    return (
        <button className={classes} {...props}>
            {children}
        </button>
    );
}
