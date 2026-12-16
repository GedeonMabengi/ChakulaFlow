import { one } from './db';

export const DEFAULT_SETTINGS = {
  restaurantId: 'chakula-main',
  restaurantName: 'Chakula',
  logoUrl: null as string | null,
  currency: '$',
  currencyCode: 'USD',
  vatRate: 0.18,
  paymentMethods: { mobile_money: true, card: true, cash: true, other: true },
  address: 'Avenue du Commerce, Kinshasa',
  phone: '+243 990 000 000',
  email: 'contact@chakula.app',
  hours: 'Tous les jours, 11h – 23h',
  rules: {
    lateMinutes: 20,
    allowCancelBeforePreparation: true,
    waiterCanCancel: false,
    waiterCanServeWithoutQr: true,
    allowTableChangeUntilServed: true,
  },
  notifications: { waiter: true, kitchen: true, client: true, kitchenSound: true },
};

export type RestaurantSettings = typeof DEFAULT_SETTINGS & {
  cinetpayConfigured: boolean;
  demoPayments: boolean;
};

export async function getSettings(): Promise<RestaurantSettings> {
  const row = await one<{ value: typeof DEFAULT_SETTINGS }>(`SELECT value FROM settings WHERE key='main'`);
  const value = row?.value ?? DEFAULT_SETTINGS;
  const cinetpayConfigured = Boolean(process.env.CINETPAY_APIKEY && process.env.CINETPAY_SITE_ID);
  return {
    ...DEFAULT_SETTINGS,
    ...value,
    restaurantId: DEFAULT_SETTINGS.restaurantId,
    cinetpayConfigured,
    demoPayments: !cinetpayConfigured,
    paymentMethods: { ...DEFAULT_SETTINGS.paymentMethods, ...value.paymentMethods },
    rules: { ...DEFAULT_SETTINGS.rules, ...value.rules },
    notifications: { ...DEFAULT_SETTINGS.notifications, ...value.notifications },
  };
}
