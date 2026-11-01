import { Form, Head, setLayoutProps } from '@inertiajs/react';
import { REGEXP_ONLY_DIGITS } from 'input-otp';
import { useMemo, useState } from 'react';
import ChakulaButton from '@/components/chakula/button';
import ChakulaInput from '@/components/chakula/input';
import {
    InputOTP,
    InputOTPGroup,
    InputOTPSlot,
} from '@/components/ui/input-otp';
import { OTP_MAX_LENGTH } from '@/hooks/use-two-factor-auth';
import { store } from '@/routes/two-factor/login';

export default function TwoFactorChallenge() {
    const [showRecoveryInput, setShowRecoveryInput] = useState<boolean>(false);
    const [code, setCode] = useState<string>('');

    const authConfigContent = useMemo<{
        title: string;
        description: string;
        toggleText: string;
    }>(() => {
        if (showRecoveryInput) {
            return {
                title: 'Code de récupération',
                description: 'Entrez un de vos codes de récupération d\'urgence.',
                toggleText: 'utiliser un code d\'authentification',
            };
        }
        return {
            title: 'Code d\'authentification',
            description: 'Entrez le code généré par votre application d\'authentification.',
            toggleText: 'utiliser un code de récupération',
        };
    }, [showRecoveryInput]);

    setLayoutProps({
        title: authConfigContent.title,
        description: authConfigContent.description,
    });

    const toggleRecoveryMode = (clearErrors: () => void): void => {
        setShowRecoveryInput(!showRecoveryInput);
        clearErrors();
        setCode('');
    };

    return (
        <>
            <Head title="Authentification à deux facteurs" />

            <Form {...store.form()} className="flex flex-col gap-5" resetOnError resetOnSuccess={!showRecoveryInput}>
                {({ errors, processing, clearErrors }) => (
                    <>
                        {showRecoveryInput ? (
                            <>
                                <ChakulaInput
                                    name="recovery_code"
                                    type="text"
                                    placeholder="Code de récupération"
                                    autoFocus={showRecoveryInput}
                                    required
                                    error={errors.recovery_code}
                                />
                            </>
                        ) : (
                            <div className="flex flex-col items-center justify-center gap-3">
                                <InputOTP
                                    name="code"
                                    maxLength={OTP_MAX_LENGTH}
                                    value={code}
                                    onChange={(value) => setCode(value)}
                                    disabled={processing}
                                    pattern={REGEXP_ONLY_DIGITS}
                                    autoFocus
                                >
                                    <InputOTPGroup className="gap-2">
                                        {Array.from({ length: OTP_MAX_LENGTH }, (_, index) => (
                                            <InputOTPSlot
                                                key={index}
                                                index={index}
                                                className="w-12 h-14 text-xl font-black border-[3px] border-[#0B0C0F] rounded-xl shadow-[3px_3px_0_#0B0C0F] bg-white data-[active=true]:border-[#00F0FF] data-[active=true]:shadow-[3px_3px_0_#00F0FF]"
                                            />
                                        ))}
                                    </InputOTPGroup>
                                </InputOTP>
                                {errors.code && (
                                    <p className="text-sm font-bold text-[#FF006E]">⚠️ {errors.code}</p>
                                )}
                            </div>
                        )}

                        <ChakulaButton type="submit" variant="primary" size="lg" className="w-full" disabled={processing}>
                            {processing ? 'Vérification...' : 'Continuer'}
                        </ChakulaButton>

                        <div className="text-center text-sm font-bold text-[#888]">
                            <span>ou vous pouvez </span>
                            <button
                                type="button"
                                className="cursor-pointer text-[#FF006E] font-black hover:underline"
                                onClick={() => toggleRecoveryMode(clearErrors)}
                            >
                                {authConfigContent.toggleText}
                            </button>
                        </div>
                    </>
                )}
            </Form>
        </>
    );
}
