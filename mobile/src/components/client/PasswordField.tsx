import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Field, Row, T } from '@/ui';
import { color } from '@/theme';

/** Champ mot de passe avec bascule « Afficher / Masquer » sur la ligne du libellé. */
export function PasswordField({ label = 'Mot de passe', ...props }: React.ComponentProps<typeof Field>) {
  const [shown, setShown] = useState(false);
  return (
    <View>
      <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
        <T variant="caption" color={color.inkSoft}>{label}</T>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={shown ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          hitSlop={8}
          onPress={() => setShown((v) => !v)}
        >
          <Row gap={4}>
            <Feather name={shown ? 'eye-off' : 'eye'} size={13} color={color.muted} />
            <T variant="caption">{shown ? 'Masquer' : 'Afficher'}</T>
          </Row>
        </Pressable>
      </Row>
      <Field icon="lock" autoCapitalize="none" autoCorrect={false} {...props} secureTextEntry={!shown} />
    </View>
  );
}
