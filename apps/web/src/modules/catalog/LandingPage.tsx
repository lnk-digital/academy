import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Compass, Layers } from 'lucide-react';
import { platformConfig } from '@config/platform.config';
import { apiFetch, ApiError } from '../../core/api';
import { useI18n } from '../../core/i18n';
import { Badge, Button, Card, EmptyState, Spinner } from '../../components/ui';
import type { LandingDataResponse } from './catalog.types';

export function LandingPage() {
  const { lang, dir, taxonomy } = useI18n();
  const [data, setData] = useState<LandingDataResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    apiFetch<LandingDataResponse>('/api/catalog/landing', { lang, skipAuth: true })
      .then((res) => {
        if (active) {
          setData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : lang === 'ar'
                ? 'تعذر تحميل الصفحة الرئيسية حالياً.'
                : 'Unable to load the home page right now.'
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [lang]);

  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title={error ?? (lang === 'ar' ? 'لا توجد بيانات متاحة' : 'No content available')}
        />
      </div>
    );
  }

  const settings = data.siteSettings;
  const heroTitle =
    (lang === 'ar' ? settings.heroTitleAr : settings.heroTitleEn) ||
    platformConfig.academyName[lang];
  const heroSubtitle =
    (lang === 'ar' ? settings.heroSubtitleAr : settings.heroSubtitleEn) ||
    platformConfig.tagline[lang];
  const heroImageUrl =
    typeof settings.heroImageUrl === 'string' && settings.heroImageUrl.length > 0
      ? settings.heroImageUrl
      : null;

  const groupCountByCourse = new Map<string, number>();
  for (const g of data.groups) {
    groupCountByCourse.set(g.courseId, (groupCountByCourse.get(g.courseId) ?? 0) + 1);
  }

  const categoryMap = new Map(data.categories.map((c) => [c.id, c]));
  const featuredCategories = data.categories.slice(0, 6);
  const featuredCourses = data.courses.slice(0, 6);

  return (
    <div className="space-y-16 pb-16">
      {/* Editorial Hero */}
      <section className="border-b border-line-hairline bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className={`space-y-6 ${heroImageUrl ? 'lg:col-span-7' : 'lg:col-span-10'}`}>
              <span className="inline-flex items-center rounded-full border border-line-hairline bg-subtle px-3 py-1 text-xs font-medium text-ink-secondary">
                {platformConfig.academyName[lang]}
              </span>
              <h1 className="text-3xl font-semibold tracking-tight text-ink-primary sm:text-4xl lg:text-5xl leading-[1.2]">
                {heroTitle}
              </h1>
              <p className="max-w-2xl text-base text-ink-secondary leading-relaxed sm:text-lg">
                {heroSubtitle}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link to="/courses">
                  <Button size="lg" icon={<Compass className="h-4 w-4" />}>
                    {lang === 'ar'
                      ? `تصفح ${taxonomy('course', 'plural')}`
                      : `Browse ${taxonomy('course', 'plural')}`}
                  </Button>
                </Link>
                <Link to="/register">
                  <Button variant="secondary" size="lg">
                    {lang === 'ar' ? 'إنشاء حساب طالب' : 'Create Student Account'}
                  </Button>
                </Link>
              </div>
            </div>

            {heroImageUrl && (
              <div className="lg:col-span-5">
                <div className="overflow-hidden rounded-2xl border border-line-hairline bg-canvas aspect-[4/3]">
                  <img
                    src={heroImageUrl}
                    alt={heroTitle}
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Featured Categories */}
      {featuredCategories.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 sm:px-6 space-y-6">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-ink-primary">
                {taxonomy('category', 'plural')}
              </h2>
              <p className="mt-1 text-sm text-ink-secondary">
                {lang === 'ar'
                  ? `اختر ${taxonomy('category', 'singular')} المناسب لاهتماماتك الدراسية.`
                  : `Choose the ${taxonomy('category', 'singular').toLowerCase()} that fits your learning path.`}
              </p>
            </div>
            <Link
              to="/courses"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
            >
              <span>{lang === 'ar' ? 'عرض الكل' : 'View all'}</span>
              <ArrowIcon className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featuredCategories.map((cat) => (
              <Link key={cat.id} to={`/courses?category=${encodeURIComponent(cat.id)}`}>
                <Card
                  padded={false}
                  className="group h-full transition-colors hover:border-accent/50"
                >
                  {cat.imageUrl ? (
                    <div className="aspect-[16/9] w-full overflow-hidden border-b border-line-hairline bg-subtle">
                      <img
                        src={cat.imageUrl}
                        alt={lang === 'ar' ? cat.nameAr : cat.nameEn}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    </div>
                  ) : null}
                  <div className="flex items-center justify-between gap-3 p-5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                        <Layers className="h-4 w-4" />
                      </div>
                      <h3 className="truncate text-base font-semibold text-ink-primary">
                        {lang === 'ar' ? cat.nameAr : cat.nameEn}
                      </h3>
                    </div>
                    <ArrowIcon className="h-4 w-4 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5" />
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Featured Courses */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-ink-primary">
              {taxonomy('course', 'plural')}
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              {lang === 'ar'
                ? 'استكشف المناهج والمجموعات المتاحة للتسجيل المباشر.'
                : 'Explore available curricula and open study groups.'}
            </p>
          </div>
          <Link
            to="/courses"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
          >
            <span>{lang === 'ar' ? 'كل الكورسات' : 'All courses'}</span>
            <ArrowIcon className="h-4 w-4" />
          </Link>
        </div>

        {featuredCourses.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-5 w-5" />}
            title={lang === 'ar' ? 'لا توجد كورسات متاحة حالياً' : 'No courses available yet'}
            description={
              lang === 'ar'
                ? 'سيتم إضافة الكورسات قريباً.'
                : 'Courses will be published soon.'
            }
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featuredCourses.map((course) => {
              const cat = categoryMap.get(course.categoryId);
              const groupCount = groupCountByCourse.get(course.id) ?? 0;
              const title = lang === 'ar' ? course.titleAr : course.titleEn;
              const desc = lang === 'ar' ? course.descriptionAr : course.descriptionEn;

              return (
                <Link key={course.id} to={`/courses/${course.id}`}>
                  <Card
                    padded={false}
                    className="group flex h-full flex-col transition-colors hover:border-accent/50"
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden border-b border-line-hairline bg-subtle">
                      {course.imageUrl ? (
                        <img
                          src={course.imageUrl}
                          alt={title}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-ink-muted">
                          <BookOpen className="h-8 w-8" />
                        </div>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-5 space-y-4">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          {cat && (
                            <Badge variant="neutral">
                              {lang === 'ar' ? cat.nameAr : cat.nameEn}
                            </Badge>
                          )}
                          {course.placementTestRequired && (
                            <Badge variant="pending">
                              {lang === 'ar' ? 'اختبار تحديد مستوى' : 'Placement Test'}
                            </Badge>
                          )}
                        </div>
                        <h3 className="text-lg font-semibold text-ink-primary line-clamp-2">
                          {title}
                        </h3>
                        {desc && (
                          <p className="text-sm text-ink-secondary line-clamp-2 leading-relaxed">
                            {desc}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between border-t border-line-hairline pt-3 text-xs text-ink-muted">
                        <span>
                          {groupCount} {taxonomy('group', groupCount === 1 ? 'singular' : 'plural')}
                        </span>
                        <span className="font-medium text-accent">
                          {lang === 'ar' ? 'عرض التفاصيل' : 'View details'}
                        </span>
                      </div>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
