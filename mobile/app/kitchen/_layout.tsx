import React from 'react';
import { Stack } from 'expo-router';
import { StaffGate } from '@/components/Staff';
import { color } from '@/theme';

export default function KitchenLayout() {
  return (
    <StaffGate roles={['kitchen', 'admin']}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg } }} />
    </StaffGate>
  );
}
