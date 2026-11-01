import { Form, Head } from '@inertiajs/react';
import ChakulaButton from '@/components/chakula/button';
import ChakulaInput from '@/components/chakula/input';
import PasswordInput from '@/components/chakula/password-input';
import TextLink from '@/components/text-link';
import { login } from '@/routes';
import { store } from '@/routes/register';

export default function Register() {
    return (
        <>
            <Head title="Inscription" />

            <Form {...store.form()} resetOnSuccess={['password', 'password_confirmation']} disableWhileProcessing className="flex flex-col gap-5">
                {({ processing, errors }) => (
                    <>
                        <ChakulaInput
                            id="name"
                            type="text"
                            name="name"
                            required
                            autoFocus
                            autoComplete="name"
                            placeholder="Nom complet"
                            error={errors.name}
                        />

                        <ChakulaInput
                            id="email"
                            type="email"
                            name="email"
                            required
                            autoComplete="email"
                            placeholder="votre@email.com"
                            error={errors.email}
                        />

                        <PasswordInput
                            id="password"
                            name="password"
                            required
                            autoComplete="new-password"
                            placeholder="Mot de passe"
                            error={errors.password}
                        />

                        <PasswordInput
                            id="password_confirmation"
                            name="password_confirmation"
                            required
                            autoComplete="new-password"
                            placeholder="Confirmer le mot de passe"
                            error={errors.password_confirmation}
                        />

                        <ChakulaButton type="submit" variant="primary" size="lg" className="w-full" disabled={processing}>
                            {processing ? 'Création...' : '🚀 Créer mon compte'}
                        </ChakulaButton>

                        <p className="text-center text-sm font-bold text-[#888]">
                            Déjà un compte ?{' '}
                            <TextLink href={login()} className="text-[#FF006E] hover:underline font-black">
                                Se connecter
                            </TextLink>
                        </p>
                    </>
                )}
            </Form>

        </>
    );
}

Register.layout = {
    title: 'Inscription',
    description: 'Créez votre compte restaurateur en 30 secondes.',
};
