import React from 'react';
import { Image, StyleProp, Text, View, ViewStyle } from 'react-native';
import { color, font } from '../theme';

const tints = ['#EFE3D3', '#E5E9DF', '#F1DED6', '#E4E1EC', '#EDE6D8', '#DFE7E6'];

/** Photo du plat, ou monogramme serif sur fond doux quand il n'y a pas d'image. */
export function DishImage({ uri, name, size, style, radius = 0 }: {
  uri: string | null; name: string; size?: number; style?: StyleProp<ViewStyle>; radius?: number;
}) {
  const box: StyleProp<ViewStyle> = [
    size ? { width: size, height: size } : { width: '100%', aspectRatio: 4 / 3 },
    { borderRadius: radius, overflow: 'hidden' },
    style,
  ];
  if (uri) {
    return (
      <View style={box}>
        <Image source={{ uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessibilityLabel={name} />
      </View>
    );
  }
  const tint = tints[[...name].reduce((h, c) => h + c.charCodeAt(0), 0) % tints.length];
  return (
    <View style={[box, { backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }]} accessibilityLabel={name}>
      <Text style={{ fontFamily: font.displayItalic, fontSize: size ? size * 0.42 : 56, color: color.inkSoft, opacity: 0.55 }}>
        {name.trim().charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}
