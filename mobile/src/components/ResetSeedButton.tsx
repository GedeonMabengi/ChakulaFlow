// Debug phase locale : remet les données de démo à zéro (menu, tables, commandes, stock) pour les 4 rôles.
import React from 'react';
import { REMOTE_MODE, resetSeed } from '../lib/data';
import { confirmAsync, TextLink, useToast } from '../ui';
import { color } from '../theme';

export function ResetSeedButton() {
  const toast = useToast();
  if (REMOTE_MODE) return null;
  return (
    <TextLink
      title="Réinitialiser les données de démo"
      icon="rotate-ccw"
      color={color.muted}
      onPress={async () => {
        const ok = await confirmAsync(
          'Réinitialiser les données ?',
          'Commandes, stock, tables et comptes reviennent à leur état de démo, sur cet appareil.',
          'Réinitialiser',
          true,
        );
        if (!ok) return;
        resetSeed();
        toast('Données de démo réinitialisées', 'info');
      }}
    />
  );
}
