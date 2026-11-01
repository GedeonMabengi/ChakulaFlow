import { Form, Head } from '@inertiajs/react';
import ChakulaButton from '@/components/chakula/button';
import PasswordInput from '@/components/chakula/password-input';
import { store } from '@/routes/password/confirm';

export default function ConfirmPassword() {
    return (
        <>
            <Head title="Confirmer le mot de passe" />

            <Form {...store.form()} resetOnSuccess={['password']} className="flex flex-col gap-5">
                {({ processing, errors }) => (
                    <>
                        <PasswordInput
                            id="password"
                            name="password"
                            placeholder="Mot de passe"
                            autoComplete="current-password"
                            autoFocus
                            error={errors.password}
                        />

                        <ChakulaButton type="submit" variant="primary" size="lg" className="w-full" disabled={processing}>
                            {processing ? 'Vérification...' : '🔐 Confirmer'}
                        </ChakulaButton>
                    </>
                )}
            </Form>

        </>
    );
}

ConfirmPassword.layout = {
    title: 'Zone sécurisée',
    description: 'Cette zone est protégée. Veuillez confirmer votre mot de passe pour continuer.',
};
