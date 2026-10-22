import React from 'react';
import { Stack } from 'expo-router';
import { StaffGate } from '@/components/Staff';
import { color } from '@/theme';

export default function WaiterLayout() {
  return (
    <StaffGate roles={['waiter', 'admin']}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg } }} />
    </StaffGate>
  );
}
