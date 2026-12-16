<?php

namespace App\Http\Controllers;

use App\Services\CinetPay;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CinetPayController extends Controller
{
    public function notify(Request $request, CinetPay $cinetpay)
    {
        $reference = $cinetpay->authenticateNotification($request);
        $payment = DB::table('payments')->where('reference', $reference)->where('provider', 'cinetpay')->first();
        if ($payment && ! $cinetpay->verify($payment->id)) {
            // Demande un nouvel essai au prestataire ; ne jamais acquitter une panne comme un succès.
            abort(503, 'Vérification CinetPay temporairement indisponible.');
        }

        return response()->json(['ok' => true]);
    }

    public function ping()
    {
        return response()->json(['ok' => true]);
    }

    public function back()
    {
        // Le retour navigateur n'est jamais une preuve de paiement.
        return response('<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Paiement</title></head><body><main><h1>Retour à votre commande</h1><p>Vous pouvez revenir dans l’application pour consulter le statut vérifié de votre paiement.</p></main></body></html>')->header('Content-Type', 'text/html; charset=UTF-8');
    }
}
