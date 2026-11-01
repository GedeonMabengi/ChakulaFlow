import { forwardRef, useState } from 'react';
import Input from './input';

const PasswordInput = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
    ({ className = '', ...props }, ref) => {
        const [show, setShow] = useState(false);

        return (
            <div className="relative w-full">
                <Input
                    ref={ref}
                    type={show ? 'text' : 'password'}
                    className={`pr-14 ${className}`}
                    {...props}
                />
                <button
                    type="button"
                    onClick={() => setShow(!show)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 font-black text-sm text-[#0B0C0F] hover:text-[#FF006E] transition-colors"
                >
                    {show ? '🙈' : '👁️'}
                </button>
            </div>
        );
    }
);

PasswordInput.displayName = 'ChakulaPasswordInput';

export default PasswordInput;
