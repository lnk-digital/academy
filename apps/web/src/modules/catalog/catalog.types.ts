export interface CatalogCategory {
  id: string;
  parentId: string | null;
  nameAr: string;
  nameEn: string;
  imageKey: string | null;
  imageUrl: string | null;
  sortOrder: number;
  attributes: Record<string, unknown> | null;
}

export interface CatalogCourse {
  id: string;
  categoryId: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  imageKey: string | null;
  imageUrl: string | null;
  placementTestRequired: boolean;
  sortOrder: number;
  attributes: Record<string, unknown> | null;
}

export interface CatalogGroupSummary {
  id: string;
  courseId: string;
  teacherId: string;
  title: string;
  imageKey: string | null;
  imageUrl: string | null;
  capacity: number | null;
  billingModel: 'monthly' | 'one_time' | 'free';
  price: number;
  sortOrder: number;
  attributes: Record<string, unknown> | null;
}

export interface LandingSiteSettings {
  heroTitleAr?: string;
  heroTitleEn?: string;
  heroSubtitleAr?: string;
  heroSubtitleEn?: string;
  heroImageKey?: string | null;
  heroImageUrl?: string | null;
  vodafoneCashNumber?: string | null;
  instapayAddress?: string | null;
  [key: string]: unknown;
}

export interface LandingDataResponse {
  siteSettings: LandingSiteSettings;
  categories: CatalogCategory[];
  courses: CatalogCourse[];
  groups: CatalogGroupSummary[];
}

export interface CourseAttachment {
  id: string;
  title: string;
  isFree: boolean;
}

export interface CourseLecture {
  id: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  isFree: boolean;
  scheduledAt: string | number | null;
  sortOrder: number;
  attachments: CourseAttachment[];
}

export interface CourseDetailGroup {
  id: string;
  courseId: string;
  teacherId: string;
  teacherName: string | null;
  teacherProfile: {
    job?: string;
    specialty?: string;
    bio?: string;
    bioAr?: string;
    bioEn?: string;
  } | null;
  title: string;
  imageKey: string | null;
  imageUrl: string | null;
  capacity: number | null;
  billingModel: 'monthly' | 'one_time' | 'free';
  price: number;
  sortOrder: number;
  lectures: CourseLecture[];
}

export interface CourseDetailResponse {
  course: CatalogCourse;
  groups: CourseDetailGroup[];
}

export interface VerifiedCertificate {
  id: string;
  verificationCode: string;
  issuedAt: string | number;
  studentName: string;
  groupTitle: string;
  courseTitleAr: string;
  courseTitleEn: string;
}
