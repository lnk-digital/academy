import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  CheckCircle2,
  Edit3,
  FolderTree,
  Layers,
  Plus,
  Trash2,
  Video,
} from 'lucide-react';
import { apiFetch, ApiError } from '../../core/api';
import { useAuth } from '../../core/auth';
import { useI18n } from '../../core/i18n';
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  Select,
  Spinner,
  Table,
  Textarea,
} from '../../components/ui';
import type {
  AdminCategoryRow,
  AdminCourseRow,
  AdminEventRow,
  AdminGroupRow,
  AdminUserRow,
} from './admin.types';

type CatalogTab = 'categories' | 'courses' | 'groups' | 'events';

interface GroupLectureRow {
  id: string;
  title: string;
  isFree: boolean;
  attendanceCount: number;
}

export function AdminCatalogPage() {
  const { user } = useAuth();
  const { lang } = useI18n();
  const isAdmin = user?.role === 'admin';
  const canManageContent = isAdmin || Boolean(user?.supervisorPermissions?.canManageContent);

  const [activeTab, setActiveTab] = useState<CatalogTab>('groups');
  const [categories, setCategories] = useState<AdminCategoryRow[]>([]);
  const [courses, setCourses] = useState<AdminCourseRow[]>([]);
  const [groups, setGroups] = useState<AdminGroupRow[]>([]);
  const [events, setEvents] = useState<AdminEventRow[]>([]);
  const [teachers, setTeachers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Category Modal
  const [catOpen, setCatOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<AdminCategoryRow | null>(null);
  const [catNameAr, setCatNameAr] = useState('');
  const [catNameEn, setCatNameEn] = useState('');
  const [catSort, setCatSort] = useState('0');

  // Course Modal
  const [courseOpen, setCourseOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<AdminCourseRow | null>(null);
  const [courseCatId, setCourseCatId] = useState('');
  const [courseTitleAr, setCourseTitleAr] = useState('');
  const [courseTitleEn, setCourseTitleEn] = useState('');
  const [courseDescAr, setCourseDescAr] = useState('');
  const [coursePlacementReq, setCoursePlacementReq] = useState(false);
  const [courseSort, setCourseSort] = useState('0');

  // Group Modal
  const [groupOpen, setGroupOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<AdminGroupRow | null>(null);
  const [grpCourseId, setGrpCourseId] = useState('');
  const [grpTeacherId, setGrpTeacherId] = useState('');
  const [grpTitle, setGrpTitle] = useState('');
  const [grpBilling, setGrpBilling] = useState<'monthly' | 'one_time' | 'free'>('monthly');
  const [grpPrice, setGrpPrice] = useState('0');
  const [grpCapacity, setGrpCapacity] = useState('');
  const [grpChatType, setGrpChatType] = useState<'whatsapp' | 'telegram' | ''>('');
  const [grpChatLink, setGrpChatLink] = useState('');
  const [grpApproved, setGrpApproved] = useState(true);
  const [grpSort, setGrpSort] = useState('0');

  // Group Lectures Quick Modal
  const [lecturesGroup, setLecturesGroup] = useState<AdminGroupRow | null>(null);
  const [groupLectures, setGroupLectures] = useState<GroupLectureRow[]>([]);
  const [loadingLectures, setLoadingLectures] = useState(false);
  const [newLecTitle, setNewLecTitle] = useState('');
  const [newLecFree, setNewLecFree] = useState(false);

  // Event Modal
  const [eventOpen, setEventOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<AdminEventRow | null>(null);
  const [eventTitle, setEventTitle] = useState('');
  const [eventDesc, setEventDesc] = useState('');
  const [eventDate, setEventDate] = useState('');

  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    if (!canManageContent) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [catRes, courseRes, groupRes, eventRes, usersRes] = await Promise.all([
        apiFetch<{ categories: AdminCategoryRow[] }>('/api/catalog/categories', { lang }),
        apiFetch<{ courses: AdminCourseRow[] }>('/api/catalog/courses', { lang }),
        apiFetch<{ groups: AdminGroupRow[] }>('/api/catalog/groups', { lang }),
        isAdmin
          ? apiFetch<{ events: AdminEventRow[] }>('/api/admin/events', { lang }).catch(() => ({
              events: [],
            }))
          : Promise.resolve({ events: [] as AdminEventRow[] }),
        isAdmin
          ? apiFetch<{ users: AdminUserRow[] }>('/api/admin/users?role=teacher', { lang }).catch(
              () => ({ users: [] })
            )
          : Promise.resolve({ users: [] as AdminUserRow[] }),
      ]);
      setCategories(catRes.categories ?? []);
      setCourses(courseRes.courses ?? []);
      setGroups(groupRes.groups ?? []);
      setEvents(eventRes.events ?? []);
      setTeachers(usersRes.users ?? []);
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر تحميل بيانات المحتوى.'
            : 'Unable to load catalog.'
      );
    } finally {
      setLoading(false);
    }
  }, [canManageContent, isAdmin, lang]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Category Handlers
  const openCatModal = (cat?: AdminCategoryRow) => {
    setEditingCat(cat ?? null);
    setCatNameAr(cat?.nameAr ?? '');
    setCatNameEn(cat?.nameEn ?? '');
    setCatSort(String(cat?.sortOrder ?? categories.length));
    setCatOpen(true);
  };

  const handleSaveCategory = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = {
        nameAr: catNameAr.trim(),
        nameEn: catNameEn.trim(),
        sortOrder: Number(catSort) || 0,
      };
      if (editingCat) {
        await apiFetch(`/api/catalog/categories/${editingCat.id}`, {
          method: 'PATCH',
          body,
          lang,
        });
      } else {
        await apiFetch('/api/catalog/categories', { method: 'POST', body, lang });
      }
      setCatOpen(false);
      await loadAll();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    await apiFetch(`/api/catalog/categories/${id}`, { method: 'DELETE', lang });
    await loadAll();
  };

  // Course Handlers
  const openCourseModal = (course?: AdminCourseRow) => {
    setEditingCourse(course ?? null);
    setCourseCatId(course?.categoryId ?? categories[0]?.id ?? '');
    setCourseTitleAr(course?.titleAr ?? '');
    setCourseTitleEn(course?.titleEn ?? '');
    setCourseDescAr(course?.descriptionAr ?? '');
    setCoursePlacementReq(course?.placementTestRequired ?? false);
    setCourseSort(String(course?.sortOrder ?? courses.length));
    setCourseOpen(true);
  };

  const handleSaveCourse = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = {
        categoryId: courseCatId,
        titleAr: courseTitleAr.trim(),
        titleEn: courseTitleEn.trim(),
        descriptionAr: courseDescAr.trim() || null,
        placementTestRequired: coursePlacementReq,
        sortOrder: Number(courseSort) || 0,
      };
      if (editingCourse) {
        await apiFetch(`/api/catalog/courses/${editingCourse.id}`, {
          method: 'PATCH',
          body,
          lang,
        });
      } else {
        await apiFetch('/api/catalog/courses', { method: 'POST', body, lang });
      }
      setCourseOpen(false);
      await loadAll();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCourse = async (id: string) => {
    await apiFetch(`/api/catalog/courses/${id}`, { method: 'DELETE', lang });
    await loadAll();
  };

  // Group Handlers
  const openGroupModal = (grp?: AdminGroupRow) => {
    setEditingGroup(grp ?? null);
    setGrpCourseId(grp?.courseId ?? courses[0]?.id ?? '');
    setGrpTeacherId(grp?.teacherId ?? teachers[0]?.id ?? '');
    setGrpTitle(grp?.title ?? '');
    setGrpBilling(grp?.billingModel ?? 'monthly');
    setGrpPrice(String(grp?.price ?? 0));
    setGrpCapacity(grp?.capacity != null ? String(grp.capacity) : '');
    setGrpChatType(grp?.chatLinkType ?? '');
    setGrpChatLink(grp?.chatLink ?? '');
    setGrpApproved(grp?.isApproved ?? true);
    const sortVal =
      grp?.attributes && typeof grp.attributes.sortOrder === 'number'
        ? grp.attributes.sortOrder
        : groups.length;
    setGrpSort(String(sortVal));
    setGroupOpen(true);
  };

  const handleSaveGroup = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = {
        courseId: grpCourseId,
        teacherId: grpTeacherId,
        title: grpTitle.trim(),
        billingModel: grpBilling,
        price: grpBilling === 'free' ? 0 : Number(grpPrice) || 0,
        capacity: grpCapacity ? Number(grpCapacity) : null,
        chatLink: grpChatLink.trim() || null,
        chatLinkType: grpChatType || null,
        isApproved: grpApproved,
        sortOrder: Number(grpSort) || 0,
      };
      if (editingGroup) {
        await apiFetch(`/api/catalog/groups/${editingGroup.id}`, {
          method: 'PATCH',
          body,
          lang,
        });
      } else {
        await apiFetch('/api/catalog/groups', { method: 'POST', body, lang });
      }
      setGroupOpen(false);
      await loadAll();
    } finally {
      setSaving(false);
    }
  };

  const handleApproveGroup = async (grp: AdminGroupRow) => {
    await apiFetch(`/api/catalog/groups/${grp.id}`, {
      method: 'PATCH',
      body: { isApproved: !grp.isApproved },
      lang,
    });
    await loadAll();
  };

  const handleDeleteGroup = async (id: string) => {
    await apiFetch(`/api/catalog/groups/${id}`, { method: 'DELETE', lang });
    await loadAll();
  };

  // Group Lectures Quick Drawer
  const openGroupLectures = async (grp: AdminGroupRow) => {
    setLecturesGroup(grp);
    setLoadingLectures(true);
    try {
      const res = await apiFetch<{ lectures: GroupLectureRow[] }>(
        `/api/content/groups/${grp.id}/lectures`,
        { lang }
      );
      setGroupLectures(res.lectures ?? []);
    } finally {
      setLoadingLectures(false);
    }
  };

  const handleAddQuickLecture = async (e: FormEvent) => {
    e.preventDefault();
    if (!lecturesGroup || newLecTitle.trim().length < 2) return;
    await apiFetch('/api/content/lectures', {
      method: 'POST',
      body: {
        groupId: lecturesGroup.id,
        title: newLecTitle.trim(),
        isFree: newLecFree,
        sortOrder: groupLectures.length,
      },
      lang,
    });
    setNewLecTitle('');
    setNewLecFree(false);
    await openGroupLectures(lecturesGroup);
  };

  const handleDeleteLecture = async (lectureId: string) => {
    if (!lecturesGroup) return;
    await apiFetch(`/api/content/lectures/${lectureId}`, { method: 'DELETE', lang });
    await openGroupLectures(lecturesGroup);
  };

  // Event Handlers
  const openEventModal = (ev?: AdminEventRow) => {
    setEditingEvent(ev ?? null);
    setEventTitle(ev?.title ?? '');
    setEventDesc(ev?.description ?? '');
    setEventDate(
      ev?.eventDate ? new Date(ev.eventDate).toISOString().slice(0, 16) : ''
    );
    setEventOpen(true);
  };

  const handleSaveEvent = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const ts = eventDate ? new Date(eventDate).getTime() : Date.now();
      const body = {
        title: eventTitle.trim(),
        description: eventDesc.trim() || null,
        eventDate: ts,
      };
      if (editingEvent) {
        await apiFetch(`/api/admin/events/${editingEvent.id}`, {
          method: 'PATCH',
          body,
          lang,
        });
      } else {
        await apiFetch('/api/admin/events', { method: 'POST', body, lang });
      }
      setEventOpen(false);
      await loadAll();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEvent = async (id: string) => {
    await apiFetch(`/api/admin/events/${id}`, { method: 'DELETE', lang });
    await loadAll();
  };

  const tabs: Array<{ id: CatalogTab; label: string; icon: typeof Layers }> = [
    { id: 'groups', label: lang === 'ar' ? 'المجموعات' : 'Groups', icon: Layers },
    { id: 'courses', label: lang === 'ar' ? 'الدورات' : 'Courses', icon: BookOpen },
    {
      id: 'categories',
      label: lang === 'ar' ? 'التصنيفات' : 'Categories',
      icon: FolderTree,
    },
    { id: 'events', label: lang === 'ar' ? 'الفعاليات' : 'Events', icon: Calendar },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
            {lang === 'ar' ? 'المجموعات والمحتوى' : 'Courses & Groups'}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {lang === 'ar'
              ? 'إدارة التصنيفات، الدورات، المجموعات، المحاضرات، والفعاليات.'
              : 'Manage categories, courses, groups, lectures, and events.'}
          </p>
        </div>

        <Button
          onClick={() => {
            if (activeTab === 'categories') openCatModal();
            else if (activeTab === 'courses') openCourseModal();
            else if (activeTab === 'groups') openGroupModal();
            else openEventModal();
          }}
          icon={<Plus className="h-4 w-4" />}
        >
          {activeTab === 'categories'
            ? lang === 'ar'
              ? 'تصنيف جديد'
              : 'New Category'
            : activeTab === 'courses'
              ? lang === 'ar'
                ? 'دورة جديدة'
                : 'New Course'
              : activeTab === 'groups'
                ? lang === 'ar'
                  ? 'مجموعة جديدة'
                  : 'New Group'
                : lang === 'ar'
                  ? 'فعالية جديدة'
                  : 'New Event'}
        </Button>
      </div>

      {/* Tabs */}
      <div className="border-b border-line-hairline">
        <nav className="flex gap-1 overflow-x-auto pb-px">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium ${
                  active
                    ? 'border-accent text-accent'
                    : 'border-transparent text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {error && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12">
          <Spinner size="lg" />
        </div>
      ) : (
        <>
          {activeTab === 'groups' && (
            <Table<AdminGroupRow>
              data={groups}
              rowKey={(row) => row.id}
              columns={[
                {
                  key: 'title',
                  header: lang === 'ar' ? 'المجموعة' : 'Group',
                  render: (row) => (
                    <div>
                      <p className="font-medium text-ink-primary">{row.title}</p>
                      <p className="text-xs text-ink-muted">
                        {courses.find((c) => c.id === row.courseId)?.titleAr || ''}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'billing',
                  header: lang === 'ar' ? 'النظام والسعر' : 'Billing & Price',
                  render: (row) => (
                    <span className="text-xs text-ink-secondary">
                      {row.billingModel === 'free'
                        ? lang === 'ar'
                          ? 'مجاني'
                          : 'Free'
                        : `${row.price} ${lang === 'ar' ? 'ج.م' : 'EGP'} (${
                            row.billingModel === 'one_time'
                              ? lang === 'ar'
                                ? 'مرة واحدة'
                                : 'One-time'
                              : lang === 'ar'
                                ? 'شهري'
                                : 'Monthly'
                          })`}
                    </span>
                  ),
                },
                {
                  key: 'approved',
                  header: lang === 'ar' ? 'الحالة' : 'Status',
                  render: (row) => (
                    <Badge variant={row.isApproved ? 'active' : 'pending'}>
                      {row.isApproved
                        ? lang === 'ar'
                          ? 'معتمدة'
                          : 'Approved'
                        : lang === 'ar'
                          ? 'بانتظار الموافقة'
                          : 'Pending'}
                    </Badge>
                  ),
                },
                {
                  key: 'actions',
                  header: lang === 'ar' ? 'الإجراءات' : 'Actions',
                  className: 'text-end',
                  render: (row) => (
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void openGroupLectures(row)}
                        icon={<Video className="h-3.5 w-3.5" />}
                      >
                        {lang === 'ar' ? 'المحاضرات' : 'Lectures'}
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void handleApproveGroup(row)}
                        icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                      >
                        {row.isApproved
                          ? lang === 'ar'
                            ? 'تعليق'
                            : 'Hide'
                          : lang === 'ar'
                            ? 'اعتماد'
                            : 'Approve'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openGroupModal(row)}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleDeleteGroup(row.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-danger" />
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          )}

          {activeTab === 'courses' && (
            <Table<AdminCourseRow>
              data={courses}
              rowKey={(row) => row.id}
              columns={[
                {
                  key: 'title',
                  header: lang === 'ar' ? 'الدورة' : 'Course',
                  render: (row) => (
                    <div>
                      <p className="font-medium text-ink-primary">{row.titleAr}</p>
                      <p className="text-xs text-ink-muted">{row.titleEn}</p>
                    </div>
                  ),
                },
                {
                  key: 'category',
                  header: lang === 'ar' ? 'التصنيف' : 'Category',
                  render: (row) => (
                    <span className="text-xs text-ink-secondary">
                      {categories.find((c) => c.id === row.categoryId)?.nameAr || '—'}
                    </span>
                  ),
                },
                {
                  key: 'sort',
                  header: lang === 'ar' ? 'الترتيب' : 'Order',
                  render: (row) => <span className="text-xs">{row.sortOrder}</span>,
                },
                {
                  key: 'actions',
                  header: lang === 'ar' ? 'الإجراءات' : 'Actions',
                  className: 'text-end',
                  render: (row) => (
                    <div className="inline-flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openCourseModal(row)}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleDeleteCourse(row.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-danger" />
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          )}

          {activeTab === 'categories' && (
            <Table<AdminCategoryRow>
              data={categories}
              rowKey={(row) => row.id}
              columns={[
                {
                  key: 'nameAr',
                  header: lang === 'ar' ? 'الاسم بالعربية' : 'Arabic Name',
                  render: (row) => <span className="font-medium">{row.nameAr}</span>,
                },
                {
                  key: 'nameEn',
                  header: lang === 'ar' ? 'الاسم بالإنجليزية' : 'English Name',
                  render: (row) => (
                    <span className="text-ink-secondary">{row.nameEn}</span>
                  ),
                },
                {
                  key: 'sortOrder',
                  header: lang === 'ar' ? 'الترتيب' : 'Order',
                  render: (row) => <span className="text-xs">{row.sortOrder}</span>,
                },
                {
                  key: 'actions',
                  header: lang === 'ar' ? 'الإجراءات' : 'Actions',
                  className: 'text-end',
                  render: (row) => (
                    <div className="inline-flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openCatModal(row)}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleDeleteCategory(row.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-danger" />
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          )}

          {activeTab === 'events' && (
            <Table<AdminEventRow>
              data={events}
              rowKey={(row) => row.id}
              columns={[
                {
                  key: 'title',
                  header: lang === 'ar' ? 'الفعالية' : 'Event',
                  render: (row) => (
                    <div>
                      <p className="font-medium text-ink-primary">{row.title}</p>
                      {row.description && (
                        <p className="text-xs text-ink-muted line-clamp-1">
                          {row.description}
                        </p>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'date',
                  header: lang === 'ar' ? 'الموعد' : 'Date',
                  render: (row) => (
                    <span className="text-xs text-ink-secondary">
                      {new Date(row.eventDate).toLocaleString(
                        lang === 'ar' ? 'ar-EG' : 'en-US'
                      )}
                    </span>
                  ),
                },
                {
                  key: 'actions',
                  header: lang === 'ar' ? 'الإجراءات' : 'Actions',
                  className: 'text-end',
                  render: (row) => (
                    <div className="inline-flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openEventModal(row)}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleDeleteEvent(row.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-danger" />
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          )}
        </>
      )}

      {/* Category Modal */}
      <Modal
        open={catOpen}
        onClose={() => setCatOpen(false)}
        title={
          editingCat
            ? lang === 'ar'
              ? 'تعديل التصنيف'
              : 'Edit Category'
            : lang === 'ar'
              ? 'تصنيف جديد'
              : 'New Category'
        }
      >
        <form onSubmit={(e) => void handleSaveCategory(e)} className="space-y-4">
          <Input
            label={lang === 'ar' ? 'الاسم بالعربية' : 'Arabic Name'}
            value={catNameAr}
            onChange={(e) => setCatNameAr(e.target.value)}
            required
          />
          <Input
            label={lang === 'ar' ? 'الاسم بالإنجليزية' : 'English Name'}
            value={catNameEn}
            onChange={(e) => setCatNameEn(e.target.value)}
            required
          />
          <Input
            label={lang === 'ar' ? 'ترتيب العرض' : 'Sort Order'}
            type="number"
            value={catSort}
            onChange={(e) => setCatSort(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCatOpen(false)}
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit" loading={saving}>
              {lang === 'ar' ? 'حفظ' : 'Save'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Course Modal */}
      <Modal
        open={courseOpen}
        onClose={() => setCourseOpen(false)}
        title={
          editingCourse
            ? lang === 'ar'
              ? 'تعديل الدورة'
              : 'Edit Course'
            : lang === 'ar'
              ? 'دورة جديدة'
              : 'New Course'
        }
      >
        <form onSubmit={(e) => void handleSaveCourse(e)} className="space-y-4">
          <Select
            label={lang === 'ar' ? 'التصنيف' : 'Category'}
            value={courseCatId}
            onChange={(e) => setCourseCatId(e.target.value)}
            options={categories.map((c) => ({
              value: c.id,
              label: lang === 'ar' ? c.nameAr : c.nameEn,
            }))}
          />
          <Input
            label={lang === 'ar' ? 'عنوان الدورة بالعربية' : 'Title (Arabic)'}
            value={courseTitleAr}
            onChange={(e) => setCourseTitleAr(e.target.value)}
            required
          />
          <Input
            label={lang === 'ar' ? 'عنوان الدورة بالإنجليزية' : 'Title (English)'}
            value={courseTitleEn}
            onChange={(e) => setCourseTitleEn(e.target.value)}
            required
          />
          <Textarea
            label={lang === 'ar' ? 'الوصف' : 'Description'}
            value={courseDescAr}
            onChange={(e) => setCourseDescAr(e.target.value)}
            rows={2}
          />
          <div className="grid grid-cols-2 gap-4 items-end">
            <Input
              label={lang === 'ar' ? 'ترتيب العرض' : 'Sort Order'}
              type="number"
              value={courseSort}
              onChange={(e) => setCourseSort(e.target.value)}
            />
            <label className="flex items-center gap-2 pb-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={coursePlacementReq}
                onChange={(e) => setCoursePlacementReq(e.target.checked)}
                className="h-4 w-4 accent-[#C25E2E]"
              />
              <span>{lang === 'ar' ? 'يتطلب تحديد مستوى' : 'Placement Required'}</span>
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCourseOpen(false)}
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit" loading={saving}>
              {lang === 'ar' ? 'حفظ' : 'Save'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Group Modal */}
      <Modal
        open={groupOpen}
        onClose={() => setGroupOpen(false)}
        title={
          editingGroup
            ? lang === 'ar'
              ? 'تعديل المجموعة'
              : 'Edit Group'
            : lang === 'ar'
              ? 'مجموعة جديدة'
              : 'New Group'
        }
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={(e) => void handleSaveGroup(e)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label={lang === 'ar' ? 'الدورة' : 'Course'}
              value={grpCourseId}
              onChange={(e) => setGrpCourseId(e.target.value)}
              options={courses.map((c) => ({
                value: c.id,
                label: lang === 'ar' ? c.titleAr : c.titleEn,
              }))}
            />
            <Select
              label={lang === 'ar' ? 'المعلم' : 'Teacher'}
              value={grpTeacherId}
              onChange={(e) => setGrpTeacherId(e.target.value)}
              options={teachers.map((t) => ({
                value: t.id,
                label: t.name,
              }))}
            />
          </div>

          <Input
            label={lang === 'ar' ? 'اسم المجموعة' : 'Group Name'}
            value={grpTitle}
            onChange={(e) => setGrpTitle(e.target.value)}
            required
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Select
              label={lang === 'ar' ? 'نظام الاشتراك' : 'Billing Model'}
              value={grpBilling}
              onChange={(e) =>
                setGrpBilling(e.target.value as 'monthly' | 'one_time' | 'free')
              }
              options={[
                { value: 'monthly', label: lang === 'ar' ? 'شهري' : 'Monthly' },
                {
                  value: 'one_time',
                  label: lang === 'ar' ? 'دفع مرة واحدة' : 'One-time',
                },
                { value: 'free', label: lang === 'ar' ? 'مجاني' : 'Free' },
              ]}
            />
            <Input
              label={lang === 'ar' ? 'السعر' : 'Price'}
              type="number"
              min={0}
              value={grpPrice}
              onChange={(e) => setGrpPrice(e.target.value)}
              disabled={grpBilling === 'free'}
            />
            <Input
              label={lang === 'ar' ? 'السعة القصوى' : 'Capacity'}
              type="number"
              min={1}
              value={grpCapacity}
              onChange={(e) => setGrpCapacity(e.target.value)}
            />
          </div>

          {grpBilling === 'one_time' && (
            <div className="flex items-start gap-2.5 rounded-xl border border-line-hairline bg-accent-soft/30 px-3.5 py-2.5 text-xs text-ink-primary">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <span>
                {lang === 'ar'
                  ? 'ملاحظة: استضافة الفيديو تتحمل تكاليف شهرية مستمرة، يرجى مراعاة ذلك عند تسعير نظام الدفع لمرة واحدة.'
                  : 'Note: Video hosting incurs ongoing monthly costs; please factor this into one-time pricing.'}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label={lang === 'ar' ? 'منصة التواصل' : 'Chat Platform'}
              value={grpChatType}
              onChange={(e) =>
                setGrpChatType(e.target.value as 'whatsapp' | 'telegram' | '')
              }
              options={[
                { value: '', label: lang === 'ar' ? 'بدون' : 'None' },
                { value: 'whatsapp', label: 'WhatsApp' },
                { value: 'telegram', label: 'Telegram' },
              ]}
            />
            <Input
              label={lang === 'ar' ? 'رابط التواصل' : 'Chat Link'}
              type="url"
              value={grpChatLink}
              onChange={(e) => setGrpChatLink(e.target.value)}
              placeholder="https://..."
            />
          </div>

          <div className="grid grid-cols-2 gap-4 items-end">
            <Input
              label={lang === 'ar' ? 'ترتيب العرض' : 'Sort Order'}
              type="number"
              value={grpSort}
              onChange={(e) => setGrpSort(e.target.value)}
            />
            <label className="flex items-center gap-2 pb-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={grpApproved}
                onChange={(e) => setGrpApproved(e.target.checked)}
                className="h-4 w-4 accent-[#C25E2E]"
              />
              <span>{lang === 'ar' ? 'مجموعة معتمدة' : 'Approved'}</span>
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setGroupOpen(false)}
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit" loading={saving}>
              {lang === 'ar' ? 'حفظ' : 'Save'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Group Lectures Quick Modal */}
      <Modal
        open={Boolean(lecturesGroup)}
        onClose={() => setLecturesGroup(null)}
        title={
          lecturesGroup
            ? `${lang === 'ar' ? 'محاضرات:' : 'Lectures:'} ${lecturesGroup.title}`
            : ''
        }
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-4">
          <form onSubmit={(e) => void handleAddQuickLecture(e)} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newLecTitle}
              onChange={(e) => setNewLecTitle(e.target.value)}
              placeholder={lang === 'ar' ? 'عنوان محاضرة جديدة...' : 'New lecture title...'}
              className="flex-1 rounded-lg border border-line-hairline bg-surface px-3 py-2 text-sm text-ink-primary focus:border-accent focus:outline-none"
              required
            />
            <label className="inline-flex items-center gap-1.5 text-xs text-ink-secondary px-2">
              <input
                type="checkbox"
                checked={newLecFree}
                onChange={(e) => setNewLecFree(e.target.checked)}
                className="h-4 w-4 accent-[#C25E2E]"
              />
              <span>{lang === 'ar' ? 'مجانية' : 'Free'}</span>
            </label>
            <Button type="submit" size="sm">
              {lang === 'ar' ? 'إضافة' : 'Add'}
            </Button>
          </form>

          {loadingLectures ? (
            <div className="flex justify-center py-6">
              <Spinner />
            </div>
          ) : groupLectures.length === 0 ? (
            <p className="py-4 text-center text-xs text-ink-muted">
              {lang === 'ar' ? 'لا توجد محاضرات في هذه المجموعة.' : 'No lectures yet.'}
            </p>
          ) : (
            <div className="max-h-64 space-y-2 overflow-y-auto">
              {groupLectures.map((lec) => (
                <Card key={lec.id} className="p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-ink-primary">
                        {lec.title}
                      </span>
                      <Badge variant={lec.isFree ? 'active' : 'neutral'}>
                        {lec.isFree
                          ? lang === 'ar'
                            ? 'مجانية'
                            : 'Free'
                          : lang === 'ar'
                            ? 'مدفوعة'
                            : 'Paid'}
                      </Badge>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteLecture(lec.id)}
                      className="text-ink-muted hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </Modal>

      {/* Event Modal */}
      <Modal
        open={eventOpen}
        onClose={() => setEventOpen(false)}
        title={
          editingEvent
            ? lang === 'ar'
              ? 'تعديل الفعالية'
              : 'Edit Event'
            : lang === 'ar'
              ? 'فعالية جديدة'
              : 'New Event'
        }
      >
        <form onSubmit={(e) => void handleSaveEvent(e)} className="space-y-4">
          <Input
            label={lang === 'ar' ? 'عنوان الفعالية' : 'Event Title'}
            value={eventTitle}
            onChange={(e) => setEventTitle(e.target.value)}
            required
          />
          <Textarea
            label={lang === 'ar' ? 'التفاصيل' : 'Description'}
            value={eventDesc}
            onChange={(e) => setEventDesc(e.target.value)}
            rows={3}
          />
          <Input
            label={lang === 'ar' ? 'تاريخ ووقت الفعالية' : 'Event Date & Time'}
            type="datetime-local"
            value={eventDate}
            onChange={(e) => setEventDate(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setEventOpen(false)}
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit" loading={saving}>
              {lang === 'ar' ? 'حفظ' : 'Save'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
