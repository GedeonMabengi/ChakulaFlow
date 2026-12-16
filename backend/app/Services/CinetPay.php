<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

/** Checkout v2 : seul /payment/check peut confirmer un paiement. */
class CinetPay
{
    public const API = 'https://api-checkout.cinetpay.com/v2/payment';

    private function call(string $path, array $payload): ?array
    {
        try {
            $response = Http::acceptJson()->asJson()->connectTimeout(3)->timeout(8)->post(self::API.$path, [
                'apikey' => config('services.cinetpay.apikey'),
                'site_id' => config('services.cinetpay.site_id'),
                ...$payload,
            ]);
        } catch (ConnectionException) {
            return null;
        }

        $body = $response->json();

        return $response->successful() && is_array($body) ? $body : null;
    }

    public function ensureConfigured(): void
    {
        if (! Settings::cinetpayConfigured() || ! config('services.cinetpay.secret_key')) {
            abort(503, 'Configuration CinetPay incomplète.');
        }
        $url = config('app.url');
        if (! is_string($url) || ! filter_var($url, FILTER_VALIDATE_URL) || parse_url($url, PHP_URL_SCHEME) !== 'https') {
            abort(503, 'Configurez APP_URL avec une adresse HTTPS publique pour CinetPay.');
        }
    }

    /** Centimes internes -> unités du prestataire, sans arrondi ni calcul flottant. */
    public function amount(int $cents, string $currency): string
    {
        if ($cents <= 0 || ! in_array($currency, ['USD', 'CDF', 'XOF', 'XAF', 'GNF'], true)) {
            abort(400, 'Montant ou devise incompatible avec CinetPay.');
        }
        if ($currency !== 'USD' && $cents % 100 !== 0) {
            abort(400, 'Cette devise exige un montant entier pour le paiement CinetPay.');
        }

        return intdiv($cents, 100).($currency === 'USD' ? '.'.str_pad((string) ($cents % 100), 2, '0', STR_PAD_LEFT) : '');
    }

    public function checkout(int $paymentId): string
    {
        $this->ensureConfigured();
        $payment = DB::table('payments')->find($paymentId) ?? abort(404, 'Paiement introuvable.');
        $order = Views::orderRow($payment->order_id);
        $settings = Settings::get();
        $customer = $order->customer_id ? DB::table('users')->find($order->customer_id) : null;
        $url = rtrim(config('app.url'), '/');
        $reply = $this->call('', [
            'transaction_id' => $payment->reference,
            'amount' => $this->amount($payment->amount, $payment->currency),
            'currency' => $payment->currency,
            'description' => preg_replace('/[^\p{L}\p{N} ]/u', '', "Commande {$order->number} {$settings['restaurantName']}"),
            'notify_url' => $url.'/payments/cinetpay/notify',
            'return_url' => $url.'/payments/cinetpay/return',
            'channels' => $payment->method === 'card' ? 'CREDIT_CARD' : 'MOBILE_MONEY',
            'lang' => 'fr',
            'customer_name' => $order->customer_name ?: 'Client',
            'customer_surname' => $order->customer_name ?: 'Client',
            'customer_phone_number' => $order->customer_phone ?: '',
            'customer_email' => $customer?->email ?: $settings['email'],
            'customer_address' => $settings['address'],
            'customer_city' => config('services.cinetpay.customer_city', 'Kinshasa'),
            'customer_country' => config('services.cinetpay.customer_country', 'CD'),
            'customer_state' => config('services.cinetpay.customer_country', 'CD'),
            'customer_zip_code' => '00000',
        ]);
        $paymentUrl = $reply['data']['payment_url'] ?? null;
        if (($reply['code'] ?? null) !== '201' || ! is_string($paymentUrl) || ! filter_var($paymentUrl, FILTER_VALIDATE_URL) || parse_url($paymentUrl, PHP_URL_SCHEME) !== 'https') {
            $this->failPending($paymentId);
            abort(502, 'Le service de paiement est indisponible. Réessayez dans un instant.');
        }

        return $paymentUrl;
    }

    private function failPending(int $id): void
    {
        DB::transaction(function () use ($id) {
            $payment = DB::table('payments')->where('id', $id)->lockForUpdate()->first();
            if ($payment?->status === 'pending') {
                OrderEngine::failPayment($id);
            }
        });
    }

    /** false = panne/réponse non exploitable ; aucune mutation dans ce cas. */
    public function verify(int $id): bool
    {
        $payment = DB::table('payments')->find($id);
        if (! $payment || $payment->provider !== 'cinetpay' || in_array($payment->status, ['success', 'refunded'], true) || ! Settings::cinetpayConfigured()) {
            return true;
        }
        // Les tentatives locales antérieures à L4 n'ont pas de devise prestataire figée.
        if (! $payment->currency) {
            return true;
        }
        $reply = $this->call('/check', ['transaction_id' => $payment->reference]);
        $data = $reply['data'] ?? null;
        if (! is_array($data) || ! is_string($data['status'] ?? null)) {
            return false;
        }
        $status = $data['status'];
        if ($status === 'ACCEPTED' && ($reply['code'] ?? null) !== '00') {
            return false;
        }
        if ($status === 'ACCEPTED' && ($reply['code'] ?? null) === '00') {
            $received = $this->cents($data['amount'] ?? null);
            if ($received !== (int) $payment->amount || ($data['currency'] ?? null) !== $payment->currency) {
                $this->failPending($id);

                return true;
            }
            // /check est interrogé par référence ; rejeter également une référence différente si elle est renvoyée.
            if (isset($data['transaction_id']) && $data['transaction_id'] !== $payment->reference) {
                return false;
            }
            DB::transaction(function () use ($id, $payment) {
                DB::table('orders')->where('id', $payment->order_id)->lockForUpdate()->first();
                $fresh = DB::table('payments')->where('id', $id)->lockForUpdate()->first();
                if ($fresh && ! in_array($fresh->status, ['success', 'refunded'], true)) {
                    // Un paiement réellement reçu peut arriver après annulation locale/relance.
                    OrderEngine::confirmPayment($id);
                }
            });
        } elseif (in_array($status, ['REFUSED', 'CANCELED', 'CANCELLED'], true) && in_array($reply['code'] ?? null, ['00', '600'], true)) {
            $this->failPending($id);
        }

        return true;
    }

    private function cents(mixed $amount): ?int
    {
        if ((! is_string($amount) && ! is_int($amount) && ! is_float($amount)) || ! preg_match('/^\d{1,12}(?:\.(\d{1,2})0*)?$/D', (string) $amount, $m)) {
            return null;
        }
        $parts = explode('.', (string) $amount, 2);

        return (int) $parts[0] * 100 + (int) str_pad(substr($parts[1] ?? '', 0, 2), 2, '0');
    }

    /** Utilise le corps POST brut : TrimStrings/ConvertEmptyStringsToNull ne doivent pas altérer le HMAC. */
    public function authenticateNotification(Request $request): string
    {
        if (! Settings::cinetpayConfigured() || ! ($secret = config('services.cinetpay.secret_key'))) {
            abort(503, 'Configuration CinetPay incomplète.');
        }
        if (strlen($request->getContent()) > 16384) {
            abort(413, 'Notification trop volumineuse.');
        }
        $type = strtolower(trim(explode(';', $request->header('Content-Type', ''))[0]));
        if ($type !== 'application/x-www-form-urlencoded') {
            abort(415, 'La notification doit être un formulaire POST.');
        }
        parse_str($request->getContent(), $payload);
        foreach ($payload as $value) {
            if (! is_string($value)) {
                abort(400, 'Notification invalide.');
            }
        }
        $token = $request->header('x-token', '');
        if (! preg_match('/^[a-fA-F0-9]{64}$/D', $token) || ! hash_equals(hash_hmac('sha256', implode('', $payload), $secret), strtolower($token))) {
            abort(403, 'Signature CinetPay invalide.');
        }
        if (($payload['cpm_site_id'] ?? null) !== (string) config('services.cinetpay.site_id')) {
            abort(403, 'Site CinetPay invalide.');
        }
        $reference = $payload['cpm_trans_id'] ?? null;
        if (! is_string($reference) || ! preg_match('/^[A-Za-z0-9]{1,64}$/D', $reference)) {
            abort(400, 'Référence CinetPay invalide.');
        }

        return $reference;
    }
}
