<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>QR Codes - {{ $restaurant }}</title>
<style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Inter', Arial, sans-serif; background: #fff; color: #0B0C0F; }
    .page { width: 210mm; min-height: 297mm; padding: 20mm; page-break-after: always; }
    .page:last-child { page-break-after: auto; }
    .header { text-align: center; margin-bottom: 10mm; border-bottom: 3px solid #0B0C0F; padding-bottom: 5mm; }
    .header h1 { font-size: 24px; font-weight: 900; }
    .header p { font-size: 12px; font-weight: 700; color: #888; }
    .grid { display: flex; flex-wrap: wrap; gap: 10mm; justify-content: center; }
    .qr-card { width: 80mm; height: 80mm; border: 3px solid #0B0C0F; border-radius: 8mm; padding: 5mm; text-align: center; display: flex; flex-direction: column; align-items: center; justify-content: center; }
    .qr-card svg { width: 50mm; height: 50mm; }
    .qr-card h2 { font-size: 18px; font-weight: 900; margin-top: 3mm; }
    .qr-card p { font-size: 9px; font-weight: 700; color: #888; word-break: break-all; }
    .cut-line { border-top: 2px dashed #ccc; margin-top: 5mm; }
</style>
</head>
<body>
    <div class="page">
        <div class="header">
            <h1>🍲 {{ $restaurant }}</h1>
            <p>Scannez le QR code pour ouvrir le menu digital</p>
        </div>
        <div class="grid">
            @foreach($tables as $table)
            <div class="qr-card">
                {!! $table['svg'] !!}
                <h2>Table {{ $table['number'] }}</h2>
                <p>{{ $table['url'] }}</p>
            </div>
            @endforeach
        </div>
    </div>
</body>
</html>
