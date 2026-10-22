import type { OrderStatus, PaymentStatus, TableState } from './lib/types';

// Palette éditoriale : papier crème, encre chaude, un seul accent terracotta.
export const color = {
  bg: '#F7F4EF',
  surface: '#FFFFFF',
  surfaceAlt: '#F0ECE4',
  sunk: '#EAE5DB',
  ink: '#1A1916',
  inkSoft: '#57534B',
  muted: '#9A948A',
  line: '#E6E0D5',
  lineStrong: '#D6CFC2',
  accent: '#B85C38',
  accentSoft: '#F4E6DE',
  onInk: '#F7F4EF',
  success: '#2F7D5B',
  successSoft: '#E2EFE8',
  warning: '#B97A1F',
  warningSoft: '#F6ECDB',
  danger: '#B5483C',
  dangerSoft: '#F5E3E0',
  info: '#3D6A99',
  infoSoft: '#E3EBF4',
  overlay: 'rgba(26,25,22,0.45)',
} as const;

export const font = {
  display: 'Fraunces_600SemiBold',
  displayItalic: 'Fraunces_400Regular_Italic',
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

export const radius = { sm: 10, md: 16, lg: 24, pill: 999 } as const;

export const shadow = {
  soft: {
    shadowColor: '#1A1916',
    shadowOpacity: 0.06,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2,
  },
  lifted: {
    shadowColor: '#1A1916',
    shadowOpacity: 0.14,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 14 },
    elevation: 8,
  },
} as const;

type Tone = { fg: string; bg: string };

export const statusTone: Record<OrderStatus, Tone> = {
  pending_payment: { fg: color.muted, bg: color.surfaceAlt },
  received: { fg: color.info, bg: color.infoSoft },
  preparing: { fg: color.warning, bg: color.warningSoft },
  ready: { fg: color.success, bg: color.successSoft },
  served: { fg: color.inkSoft, bg: color.sunk },
  cancelled: { fg: color.danger, bg: color.dangerSoft },
};

export const paymentTone: Record<PaymentStatus, Tone> = {
  pending: { fg: color.warning, bg: color.warningSoft },
  success: { fg: color.success, bg: color.successSoft },
  failed: { fg: color.danger, bg: color.dangerSoft },
  cancelled: { fg: color.muted, bg: color.surfaceAlt },
  refunded: { fg: color.info, bg: color.infoSoft },
};

export const tableTone: Record<TableState, Tone> = {
  free: { fg: color.success, bg: color.successSoft },
  occupied: { fg: color.warning, bg: color.warningSoft },
  ordering: { fg: color.info, bg: color.infoSoft },
  ready: { fg: color.accent, bg: color.accentSoft },
};

/** Largeur max du contenu client (lisible sur tablette / web). */
export const CONTENT_MAX = 720;
