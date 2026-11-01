import { Form, Head } from '@inertiajs/react';
import ChakulaButton from '@/components/chakula/button';
import ChakulaInput from '@/components/chakula/input';
import PasswordInput from '@/components/chakula/password-input';
import TextLink from '@/components/text-link';
import { register } from '@/routes';
import { store } from '@/routes/login';
import { request } from '@/routes/password';

type Props = {
    status?: string;
    canResetPassword: boolean;
    canRegister: boolean;
};

export default function Login({ status, canResetPassword, canRegister }: Props) {
    return (
        <>
            <Head title="Connexion" />

            <Form {...store.form()} resetOnSuccess={['password']} className="flex flex-col gap-5">
                {({ processing, errors }) => (
                    <>
                        <ChakulaInput
                            id="email"
                            type="email"
                            name="email"
                            required
                            autoFocus
                            autoComplete="email"
                            placeholder="votre@email.com"
                            error={errors.email}
                        />

                        <div>
                            <PasswordInput
                                id="password"
                                name="password"
                                required
                                autoComplete="current-password"
                                placeholder="Mot de passe"
                                error={errors.password}
                            />
                            {canResetPassword && (
                                <div className="mt-2 text-right">
                                    <TextLink href={request()} className="text-sm font-bold text-[#FF006E] hover:underline">
                                        Mot de passe oublié ?
                                    </TextLink>
                                </div>
                            )}
                        </div>

                        <label className="flex items-center gap-3 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                name="remember"
                                className="w-5 h-5 border-[3px] border-[#0B0C0F] rounded-lg accent-[#EFFF00] cursor-pointer"
                            />
                            <span className="text-sm font-bold text-[#0B0C0F]">Se souvenir de moi</span>
                        </label>

                        <ChakulaButton type="submit" variant="primary" size="lg" className="w-full" disabled={processing}>
                            {processing ? 'Connexion...' : '🔐 Se connecter'}
                        </ChakulaButton>

                        {canRegister && (
                            <p className="text-center text-sm font-bold text-[#888]">
                                Pas encore de compte ?{' '}
                                <TextLink href={register()} className="text-[#FF006E] hover:underline font-black">
                                    S'inscrire
                                </TextLink>
                            </p>
                        )}
                    </>
                )}
            </Form>

            {status && (
                <div className="mt-4 p-3 bg-[#39FF14]/10 border-l-4 border-[#39FF14] rounded-r-xl">
                    <p className="text-sm font-bold text-[#0B0C0F]">{status}</p>
                </div>
            )}

        </>
    );
}

Login.layout = {
    title: 'Connexion',
    description: 'Entrez vos identifiants pour accéder à votre restaurant.',
};
