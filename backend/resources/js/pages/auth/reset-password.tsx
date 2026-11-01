import { Form, Head } from '@inertiajs/react';
import ChakulaButton from '@/components/chakula/button';
import ChakulaInput from '@/components/chakula/input';
import PasswordInput from '@/components/chakula/password-input';
import { update } from '@/routes/password';

type Props = {
    token: string;
    email: string;
};

export default function ResetPassword({ token, email }: Props) {
    return (
        <>
            <Head title="Réinitialiser le mot de passe" />

            <Form {...update.form()} transform={(data) => ({ ...data, token, email })} resetOnSuccess={['password', 'password_confirmation']} className="flex flex-col gap-5">
                {({ processing, errors }) => (
                    <>
                        <ChakulaInput
                            id="email"
                            type="email"
                            name="email"
                            autoComplete="email"
                            value={email}
                            readOnly
                            placeholder="Email"
                            error={errors.email}
                        />

                        <PasswordInput
                            id="password"
                            name="password"
                            autoComplete="new-password"
                            autoFocus
                            placeholder="Nouveau mot de passe"
                            error={errors.password}
                        />

                        <PasswordInput
                            id="password_confirmation"
                            name="password_confirmation"
                            autoComplete="new-password"
                            placeholder="Confirmer le mot de passe"
                            error={errors.password_confirmation}
                        />

                        <ChakulaButton type="submit" variant="primary" size="lg" className="w-full" disabled={processing}>
                            {processing ? 'Mise à jour...' : '🔒 Réinitialiser le mot de passe'}
                        </ChakulaButton>
                    </>
                )}
            </Form>

        </>
    );
}

ResetPassword.layout = {
    title: 'Réinitialiser le mot de passe',
    description: 'Choisissez un nouveau mot de passe sécurisé.',
};
