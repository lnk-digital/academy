import type { SupportedLanguage } from './platform.config';

export interface BilingualLabel {
  singular: Record<SupportedLanguage, string>;
  plural: Record<SupportedLanguage, string>;
}

export type TaxonomyLevelKey = 'category' | 'course' | 'group';

export interface TaxonomyConfig {
  hierarchy: readonly TaxonomyLevelKey[];
  labels: Record<TaxonomyLevelKey, BilingualLabel>;
  presets: {
    domainName: Record<SupportedLanguage, string>;
  };
}

export const taxonomyConfig: TaxonomyConfig = {
  hierarchy: ['category', 'course', 'group'] as const,
  labels: {
    category: {
      singular: { ar: 'القسم', en: 'Category' },
      plural: { ar: 'الأقسام', en: 'Categories' },
    },
    course: {
      singular: { ar: 'الدورة', en: 'Course' },
      plural: { ar: 'الدورات', en: 'Courses' },
    },
    group: {
      singular: { ar: 'المجموعة', en: 'Group' },
      plural: { ar: 'المجموعات', en: 'Groups' },
    },
  },
  presets: {
    domainName: {
      ar: 'أكاديمية عامة',
      en: 'General Academy',
    },
  },
};
