export type SupportedLanguage = 'ar' | 'en';

export interface PlatformConfig {
  academyName: Record<SupportedLanguage, string>;
  tagline: Record<SupportedLanguage, string>;
  logos: {
    light: string;
    dark: string;
    favicon: string;
  };
  defaultLanguage: SupportedLanguage;
  supportedLanguages: readonly SupportedLanguage[];
  lnkPlayer: {
    appName: string;
    version: string;
    platform: 'android-apk';
    downloadUrls: {
      androidApk: string;
    };
    uriScheme: string;
  };
  paymentInstructions: Record<SupportedLanguage, string>;
  support: {
    email: string;
    whatsappOrTelegramUrl: string;
  };
}

export const platformConfig: PlatformConfig = {
  academyName: {
    ar: 'Academy Source',
    en: 'Academy Source',
  },
  tagline: {
    ar: 'منصة تعليمية متكاملة لإدارة الدورات والطلاب',
    en: 'Complete learning platform for courses and students',
  },
  logos: {
    light: '/assets/logo-light.svg',
    dark: '/assets/logo-dark.svg',
    favicon: '/assets/favicon.svg',
  },
  defaultLanguage: 'ar',
  supportedLanguages: ['ar', 'en'] as const,
  lnkPlayer: {
    appName: 'LNK Player',
    version: '1.0.0',
    platform: 'android-apk',
    downloadUrls: {
      androidApk: 'https://downloads.example.com/lnk-player/latest/lnk-player.apk',
    },
    uriScheme: 'secureplayer',
  },
  paymentInstructions: {
    ar: 'يرجى تحويل قيمة الاشتراك إلى الحساب المعتمد ثم إرفاق إيصال الدفع لتأكيد التفعيل.',
    en: 'Please transfer the subscription amount to the designated account and upload your payment receipt for activation.',
  },
  support: {
    email: 'support@example.com',
    whatsappOrTelegramUrl: 'https://wa.me/0000000000',
  },
};
