import { Form, Head } from '@inertiajs/react';
import TextLink from '@/components/text-link';
import ChakulaButton from '@/components/chakula/button';
import { logout } from '@/routes';
import { send } from '@/routes/verification';

export default function VerifyEmail({ status }: { status?: string }) {
    return (
        <>
            <Head title="Vérification de l'email" />

            {status === 'verification-link-sent' && (
                <div className="mb-5 p-3 bg-[#39FF14]/10 border-l-4 border-[#39FF14] rounded-r-xl">
                    <p className="text-sm font-bold text-[#0B0C0F]">
                        Un nouveau lien de vérification a été envoyé à votre adresse email.
                    </p>
                </div>
            )}

            <Form {...send.form()} className="flex flex-col gap-5 items-center">
                {({ processing }) => (
                    <>
                        <ChakulaButton type="submit" variant="secondary" size="lg" className="w-full" disabled={processing}>
                            {processing ? 'Envoi...' : '📧 Renvoyer l\'email de vérification'}
                        </ChakulaButton>

                        <TextLink href={logout()} className="text-sm font-bold text-[#FF006E] hover:underline">
                            Se déconnecter
                        </TextLink>
                    </>
                )}
            </Form>

        </>
    );
}

VerifyEmail.layout = {
    title: 'Vérifier votre email',
    description: 'Cliquez sur le lien envoyé à votre adresse pour activer votre compte.',
};
