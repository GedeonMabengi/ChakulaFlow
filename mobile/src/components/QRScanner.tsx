import React, { useRef } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, IconButton, T } from '../ui';
import { color, radius, space } from '../theme';

/**
 * Vue caméra avec cadre de visée. Appelle `onScan` une fois par QR ; `paused` gèle la détection
 * pendant le traitement du résultat.
 */
export function QRScannerView({ onScan, paused = false, hint = 'Placez le QR dans le cadre' }: {
  onScan: (data: string) => void; paused?: boolean; hint?: string;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  const last = useRef<{ data: string; at: number } | null>(null);

  if (!permission) return <View style={st.camera} />;
  if (!permission.granted) {
    return (
      <View style={[st.camera, st.center]}>
        <T variant="heading" color={color.onInk} align="center">Accès à la caméra</T>
        <T variant="small" color="#CFC9BF" align="center" style={{ marginVertical: space.md, maxWidth: 280 }}>
          Autorisez la caméra pour scanner un QR Code.
        </T>
        <Button title="Autoriser" variant="secondary" full={false} onPress={requestPermission} />
      </View>
    );
  }

  return (
    <View style={st.camera}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={paused ? undefined : ({ data }) => {
          const now = Date.now();
          if (last.current && last.current.data === data && now - last.current.at < 2500) return;
          last.current = { data, at: now };
          onScan(data);
        }}
      />
      <View style={[StyleSheet.absoluteFill, st.center]} pointerEvents="none">
        <View style={st.frame}>
          {(['tl', 'tr', 'bl', 'br'] as const).map((c) => <View key={c} style={[st.corner, st[c]]} />)}
        </View>
        <T variant="bodyStrong" color={color.onInk} style={{ marginTop: space.xl }}>{hint}</T>
      </View>
    </View>
  );
}

/** Scanner plein écran en modale (ex. QR de table). */
export function QRScannerModal({ visible, onClose, onScan, title = 'Scanner le QR', hint, paused }: {
  visible: boolean; onClose: () => void; onScan: (data: string) => void; title?: string; hint?: string; paused?: boolean;
}) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: color.ink }}>
        {visible ? <QRScannerView onScan={onScan} hint={hint} paused={paused} /> : null}
        <SafeAreaView edges={['top']} style={st.topBar} pointerEvents="box-none">
          <T variant="heading" color={color.onInk}>{title}</T>
          <IconButton icon="x" label="Fermer" onPress={onClose} />
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const C = 28;
const st = StyleSheet.create({
  camera: { flex: 1, backgroundColor: color.ink, overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center', padding: space.xl },
  frame: { width: 240, height: 240, borderRadius: radius.lg },
  corner: { position: 'absolute', width: C, height: C, borderColor: color.onInk },
  tl: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: radius.md },
  tr: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: radius.md },
  bl: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: radius.md },
  br: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: radius.md },
  topBar: {
    position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingHorizontal: space.xl, paddingTop: space.md,
  },
});
