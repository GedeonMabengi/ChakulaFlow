export default function Card({ children, className = '', hover = true }: { children: React.ReactNode; className?: string; hover?: boolean }) {
    return (
        <div
            className={`bg-white border-[3px] border-[#0B0C0F] rounded-3xl p-6 shadow-[8px_8px_0_#0B0C0F] ${
                hover ? 'hover:translate-x-[-4px] hover:translate-y-[-4px] hover:shadow-[12px_12px_0_#0B0C0F] transition-all' : ''
            } ${className}`}
        >
            {children}
        </div>
    );
}
