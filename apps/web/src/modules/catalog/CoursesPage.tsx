import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookOpen, Search } from 'lucide-react';
import { apiFetch, ApiError } from '../../core/api';
import { useI18n } from '../../core/i18n';
import { Badge, Card, EmptyState, Input, Spinner } from '../../components/ui';
import type { LandingDataResponse } from './catalog.types';

export function CoursesPage() {
  const { lang, taxonomy } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<LandingDataResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const selectedCategory = searchParams.get('category') || 'all';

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
                ? 'تعذر تحميل قائمة الكورسات.'
                : 'Unable to load courses.'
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

  const handleCategoryChange = (categoryId: string) => {
    if (categoryId === 'all') {
      searchParams.delete('category');
      setSearchParams(searchParams, { replace: true });
    } else {
      setSearchParams({ category: categoryId }, { replace: true });
    }
  };

  const filteredCourses = useMemo(() => {
    if (!data) return [];
    const query = search.trim().toLowerCase();
    return data.courses.filter((course) => {
      const matchesCat =
        selectedCategory === 'all' || course.categoryId === selectedCategory;
      if (!matchesCat) return false;
      if (!query) return true;
      const title = `${course.titleAr} ${course.titleEn}`.toLowerCase();
      const desc = `${course.descriptionAr ?? ''} ${course.descriptionEn ?? ''}`.toLowerCase();
      return title.includes(query) || desc.includes(query);
    });
  }, [data, selectedCategory, search]);

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title={error ?? (lang === 'ar' ? 'تعذر تحميل البيانات' : 'Failed to load data')}
        />
      </div>
    );
  }

  const categoryMap = new Map(data.categories.map((c) => [c.id, c]));
  const groupCountByCourse = new Map<string, number>();
  for (const g of data.groups) {
    groupCountByCourse.set(g.courseId, (groupCountByCourse.get(g.courseId) ?? 0) + 1);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-ink-primary">
            {taxonomy('course', 'plural')}
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            {lang === 'ar'
              ? `تصفح ${taxonomy('course', 'plural')} حسب ${taxonomy('category', 'singular')} أو ابحث بالعنوان.`
              : `Filter ${taxonomy('course', 'plural').toLowerCase()} by ${taxonomy('category', 'singular').toLowerCase()} or search by title.`}
          </p>
        </div>

        <div className="w-full sm:w-72 relative">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? `ابحث في ${taxonomy('course', 'plural')}...`
                  : `Search ${taxonomy('course', 'plural').toLowerCase()}...`
              }
              className="ps-9"
            />
          </div>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line-hairline pb-4">
        <button
          type="button"
          onClick={() => handleCategoryChange('all')}
          className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
            selectedCategory === 'all'
              ? 'bg-accent text-accent-contrast'
              : 'border border-line-hairline bg-surface text-ink-secondary hover:bg-subtle hover:text-ink-primary'
          }`}
        >
          {lang === 'ar' ? 'الكل' : 'All'}
        </button>

        {data.categories.map((cat) => {
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => handleCategoryChange(cat.id)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                active
                  ? 'bg-accent text-accent-contrast'
                  : 'border border-line-hairline bg-surface text-ink-secondary hover:bg-subtle hover:text-ink-primary'
              }`}
            >
              {lang === 'ar' ? cat.nameAr : cat.nameEn}
            </button>
          );
        })}
      </div>

      {/* Course Grid */}
      {filteredCourses.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title={
            lang === 'ar'
              ? `لا توجد ${taxonomy('course', 'plural')} مطابقة`
              : `No matching ${taxonomy('course', 'plural').toLowerCase()}`
          }
          description={
            lang === 'ar'
              ? 'جرّب تغيير كلمة البحث أو اختيار قسم آخر.'
              : 'Try a different search term or category.'
          }
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCourses.map((course) => {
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
                      <h2 className="text-lg font-semibold text-ink-primary line-clamp-2">
                        {title}
                      </h2>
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
    </div>
  );
}
