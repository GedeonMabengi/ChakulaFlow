import { Form, Head } from '@inertiajs/react';
import ChakulaButton from '@/components/chakula/button';
import ChakulaInput from '@/components/chakula/input';
import TextLink from '@/components/text-link';
import { login } from '@/routes';
import { email } from '@/routes/password';

export default function ForgotPassword({ status }: { status?: string }) {
    return (
        <>
            <Head title="Mot de passe oublié" />

            {status && (
                <div className="mb-5 p-3 bg-[#39FF14]/10 border-l-4 border-[#39FF14] rounded-r-xl">
                    <p className="text-sm font-bold text-[#0B0C0F]">{status}</p>
                </div>
            )}

            <Form {...email.form()} className="flex flex-col gap-5">
                {({ processing, errors }) => (
                    <>
                        <ChakulaInput
                            id="email"
                            type="email"
                            name="email"
                            autoComplete="off"
                            autoFocus
                            placeholder="votre@email.com"
                            error={errors.email}
                        />

                        <ChakulaButton type="submit" variant="primary" size="lg" className="w-full" disabled={processing}>
                            {processing ? 'Envoi...' : '📧 Envoyer le lien de réinitialisation'}
                        </ChakulaButton>

                        <p className="text-center text-sm font-bold text-[#888]">
                            <TextLink href={login()} className="text-[#FF006E] hover:underline font-black">
                                ← Retour à la connexion
                            </TextLink>
                        </p>
                    </>
                )}
            </Form>

        </>
    );
}

ForgotPassword.layout = {
    title: 'Mot de passe oublié',
    description: 'Entrez votre email pour recevoir un lien de réinitialisation.',
};
