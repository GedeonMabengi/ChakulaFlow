import { forwardRef } from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    error?: string;
}

const Input = forwardRef<HTMLInputElement, InputProps>(({ className = '', error, ...props }, ref) => {
    return (
        <div className="w-full">
            <input
                ref={ref}
                className={`
                    w-full px-4 py-3.5
                    bg-white
                    border-[3px] border-[#0B0C0F]
                    rounded-2xl
                    font-bold text-[#0B0C0F] text-base
                    shadow-[4px_4px_0_#0B0C0F]
                    placeholder:text-[#888] placeholder:font-semibold
                    focus:outline-none
                    focus:border-[#00F0FF]
                    focus:shadow-[4px_4px_0_#00F0FF]
                    transition-all
                    disabled:opacity-50 disabled:cursor-not-allowed
                    ${error ? 'border-[#FF006E] shadow-[4px_4px_0_#FF006E] focus:border-[#FF006E] focus:shadow-[4px_4px_0_#FF006E]' : ''}
                    ${className}
                `}
                {...props}
            />
            {error && (
                <p className="mt-2 text-sm font-bold text-[#FF006E] flex items-center gap-1">
                    <span>⚠️</span> {error}
                </p>
            )}
        </div>
    );
});

Input.displayName = 'ChakulaInput';

export default Input;
