import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Users,
  Briefcase,
  ShoppingBag,
  Trash2,
  Ban,
  CheckCircle,
  ExternalLink,
  Crown,
  BookOpen,
  DollarSign,
  Settings,
  GraduationCap,
  Star,
  User as UserIcon,
  Upload,
  Download,
  Save,
  Pencil,
  MessageSquare,
  UserPlus,
  Info,
  ShieldCheck,
  Bell,
  Check,
  XCircle,
  Wallet,
  Eye,
  X,
  AlertTriangle,
  Clock,
  Copy,
  Database,
} from 'lucide-react';
import type {
  CommissionRecord,
  FemaleHireRequest,
  MaleHireRequest,
  Order,
  OrderStatus,
  Review,
  StorageFileItem,
  User,
  Work,
} from '../types';
import { apiFetch, uploadFileToStorage, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import {
  ALL_WORK_CATEGORIES,
  CATEGORIES,
  TEACHER_DEPARTMENTS,
  formatBytes,
  formatDateArabic,
  formatDateTimeArabic,
  formatPaymentCountdownLabel,
  formatPriceYER,
  ORDER_STATUSES,
} from '../lib/constants';
import { StarRating } from '../components/StarRating';

interface AdminReview extends Review {
  work_title?: string;
  student_name?: string;
}

interface AdminOverviewResponse {
  stats: {
    studentsCount: number;
    teachersCount: number;
    worksCount: number;
    ordersCount: number;
    reviewsCount?: number;
    completedRevenue: number;
    pendingRevenue: number;
    studentsTodayCount?: number;
    newRequestsCount?: number;
    completedRequestsCount?: number;
    cancelledRequestsCount?: number;
  };
  isLeadTeacher?: boolean;
  departmentScope?: string | null;
  students: User[];
  teachers: User[];
  works: Work[];
  orders: Order[];
  hireRequests?: MaleHireRequest[];
  reviews?: AdminReview[];
}

type OwnerTab = 'overview' | 'female_requests' | 'orders' | 'commissions' | 'students' | 'teachers' | 'works' | 'reviews' | 'earnings' | 'settings';
type TeacherTab = 'overview' | 'female_requests' | 'orders' | 'commissions' | 'students' | 'teachers' | 'works' | 'reviews' | 'profile';

const VALID_OWNER_TABS = new Set<OwnerTab>([
  'overview',
  'female_requests',
  'orders',
  'commissions',
  'students',
  'teachers',
  'works',
  'reviews',
  'earnings',
  'settings',
]);
const VALID_TEACHER_TABS = new Set<TeacherTab>([
  'overview',
  'female_requests',
  'orders',
  'commissions',
  'students',
  'teachers',
  'works',
  'reviews',
  'profile',
]);

export function AdminDashboardPage() {
  const { user, loading: authLoading, refreshUser, refreshNotifications, notificationsVersion } = useAuth();
  const [searchParams] = useSearchParams();
  const [ownerTab, setOwnerTab] = useState<OwnerTab>('overview');
  const [teacherTab, setTeacherTab] = useState<TeacherTab>('overview');

  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [femaleRequests, setFemaleRequests] = useState<FemaleHireRequest[]>([]);
  const [commissions, setCommissions] = useState<CommissionRecord[]>([]);
  const [commissionBusyId, setCommissionBusyId] = useState<string | null>(null);
  const [previewReceiptUrl, setPreviewReceiptUrl] = useState<string | null>(null);
  const [decidingFemaleId, setDecidingFemaleId] = useState<string | null>(null);
  const [myFiles, setMyFiles] = useState<StorageFileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Profile / Settings edit states
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileMajor, setProfileMajor] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);

  // Demo works deletion modal
  const [showDeleteDemoModal, setShowDeleteDemoModal] = useState(false);
  const [deletingDemoWorks, setDeletingDemoWorks] = useState(false);

  // Single work delete confirmation modal
  const [workToDelete, setWorkToDelete] = useState<Work | null>(null);
  const [deletingWork, setDeletingWork] = useState(false);

  // Single work edit modal
  const [editingWork, setEditingWork] = useState<Work | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [savingWorkEdit, setSavingWorkEdit] = useState(false);

  // Review delete confirmation modal
  const [reviewToDelete, setReviewToDelete] = useState<AdminReview | null>(null);
  const [deletingReview, setDeletingReview] = useState(false);

  // Student account delete confirmation modal
  const [studentToDelete, setStudentToDelete] = useState<User | null>(null);
  const [deletingStudent, setDeletingStudent] = useState(false);

  // Unified orders status filter ("من اشتغل ومن ما اشتغل")
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | 'جديد' | 'مقبول' | 'قيد التنفيذ' | 'تم التسليم' | 'ملغي'>('all');

  // Owner & Lead Teacher Add Teacher form
  const [showAddTeacherForm, setShowAddTeacherForm] = useState(false);
  const [newTeacherName, setNewTeacherName] = useState('');
  const [newTeacherSpecialty, setNewTeacherSpecialty] = useState('');
  const [newTeacherMajor, setNewTeacherMajor] = useState('');
  const [newTeacherPhone, setNewTeacherPhone] = useState('');
  const [newTeacherPassword, setNewTeacherPassword] = useState('');
  const [addingTeacher, setAddingTeacher] = useState(false);

  // Owner Supabase SQL full export states
  const [sqlExportLoading, setSqlExportLoading] = useState(false);
  const [exportedSql, setExportedSql] = useState('');
  const [sqlExportUrl, setSqlExportUrl] = useState('');
  const [sqlExportStats, setSqlExportStats] = useState<{
    usersCount: number;
    worksCount: number;
    ordersCount: number;
    reviewsCount: number;
  } | null>(null);
  const [sqlCopied, setSqlCopied] = useState(false);

  const isAuthorized = user && (user.role === 'owner' || user.role === 'teacher');

  useEffect(() => {
    if (user) {
      setProfileName(user.full_name || '');
      setProfilePhone(user.phone || '');
      setProfileMajor(TEACHER_DEPARTMENTS.includes(user.major) ? user.major : '');
    }
  }, [user]);

  useEffect(() => {
    const requestedTab = searchParams.get('tab');
    if (!requestedTab) return;
    if (VALID_OWNER_TABS.has(requestedTab as OwnerTab)) {
      setOwnerTab(requestedTab as OwnerTab);
    }
    if (VALID_TEACHER_TABS.has(requestedTab as TeacherTab)) {
      setTeacherTab(requestedTab as TeacherTab);
    }
  }, [searchParams]);

  const loadOverview = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!isAuthorized) return;
      if (!opts?.silent) {
        setLoading(true);
      }
      setError('');
      try {
        const overviewPromise = apiFetch<AdminOverviewResponse>('/api/admin/overview');
        const femalePromise = apiFetch<{ requests: FemaleHireRequest[] }>('/api/admin/female-requests');
        const commissionsPromise = apiFetch<{ commissions: CommissionRecord[] }>('/api/admin/commissions');
        const filesPromise =
          user?.role === 'teacher'
            ? apiFetch<{ files: StorageFileItem[] }>('/api/my-files')
            : Promise.resolve({ files: [] as StorageFileItem[] });

        const [res, femaleRes, commRes, filesRes] = await Promise.all([
          overviewPromise,
          femalePromise,
          commissionsPromise,
          filesPromise,
        ]);
        setData(res);
        setFemaleRequests(femaleRes.requests || []);
        setCommissions(commRes.commissions || []);
        setMyFiles(filesRes.files || []);
      } catch (err) {
        if (!opts?.silent) {
          setError(err instanceof ApiError ? err.message : 'تعذر تحميل لوحة التحكم.');
        }
      } finally {
        if (!opts?.silent) {
          setLoading(false);
        }
      }
    },
    [isAuthorized, user?.role]
  );

  useEffect(() => {
    if (isAuthorized) {
      loadOverview();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [isAuthorized, authLoading, loadOverview]);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const syncedExpiredCommIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // Real-time auto-refresh when SSE pushes new requests, registrations, or orders
  useEffect(() => {
    if (notificationsVersion > 0 && isAuthorized) {
      loadOverview({ silent: true });
    }
  }, [notificationsVersion, isAuthorized, loadOverview]);

  // Trigger backend auto-suspension sync as soon as any pending commission crosses its 24h deadline
  useEffect(() => {
    if (!isAuthorized || commissions.length === 0) return;
    const newlyExpired = commissions.filter((c) => {
      if (c.status !== 'pending' || Boolean(c.receipt_url) || c.student_is_paused) return false;
      const dueMs = new Date(c.due_at).getTime();
      return Number.isFinite(dueMs) && nowMs >= dueMs && !syncedExpiredCommIdsRef.current.has(c.id);
    });
    if (newlyExpired.length > 0) {
      newlyExpired.forEach((c) => syncedExpiredCommIdsRef.current.add(c.id));
      loadOverview({ silent: true });
    }
  }, [commissions, nowMs, isAuthorized, loadOverview]);

  const handleFemaleRequestDecision = async (reqId: string, decision: 'approve' | 'reject') => {
    setError('');
    setSuccessMsg('');
    setDecidingFemaleId(reqId);
    try {
      const res = await apiFetch<{ request: FemaleHireRequest }>(`/api/admin/female-requests/${reqId}/decision`, {
        method: 'PATCH',
        body: JSON.stringify({ decision }),
      });
      setFemaleRequests((prev) => prev.map((r) => (r.id === reqId ? res.request : r)));
      await refreshNotifications();
      setSuccessMsg(
        decision === 'approve'
          ? 'تمت الموافقة على الطلب وأُرسل إشعار فوري إلى حساب الطالبة.'
          : 'تم رفض الطلب، ولن يظهر في حساب الطالبة.'
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحديث قرار الإشراف.');
    } finally {
      setDecidingFemaleId(null);
    }
  };

  const handleConfirmCommissionPayment = async (commId: string) => {
    setError('');
    setSuccessMsg('');
    setCommissionBusyId(commId);
    try {
      const res = await apiFetch<{ commission: CommissionRecord }>(`/api/admin/commissions/${commId}/confirm`, {
        method: 'PATCH',
      });
      setCommissions((prev) =>
        prev.map((c) =>
          c.id === commId
            ? { ...c, ...res.commission }
            : c.student_id === res.commission.student_id
            ? { ...c, student_is_paused: res.commission.student_is_paused }
            : c
        )
      );
      await loadOverview({ silent: true });
      await refreshNotifications();
      setSuccessMsg('تم تأكيد استلام نسبة الموقع (10%) وإعادة تفعيل حساب الطالب تلقائياً.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تأكيد الدفع.');
    } finally {
      setCommissionBusyId(null);
    }
  };

  const handleToggleCommissionSuspend = async (comm: CommissionRecord) => {
    setError('');
    setSuccessMsg('');
    setCommissionBusyId(comm.id);
    try {
      const res = await apiFetch<{ ok: boolean; paused: boolean; student_id: string }>(
        `/api/admin/commissions/${comm.id}/suspend`,
        {
          method: 'PATCH',
          body: JSON.stringify({ paused: !comm.student_is_paused }),
        }
      );
      setCommissions((prev) =>
        prev.map((c) => (c.student_id === res.student_id ? { ...c, student_is_paused: res.paused } : c))
      );
      await loadOverview({ silent: true });
      await refreshNotifications();
      setSuccessMsg(
        res.paused
          ? `تم إيقاف حساب ${comm.student_name} مؤقتاً حتى سداد نسبة الموقع.`
          : `تم إلغاء الإيقاف المؤقت وتفعيل حساب ${comm.student_name}.`
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحديث حالة إيقاف الحساب.');
    } finally {
      setCommissionBusyId(null);
    }
  };

  const confirmDeleteWork = async () => {
    if (!workToDelete) return;
    setError('');
    setSuccessMsg('');
    setDeletingWork(true);
    try {
      await apiFetch(`/api/admin/works/${workToDelete.id}`, { method: 'DELETE' });
      const deletedId = workToDelete.id;
      setData((prev) =>
        prev
          ? {
              ...prev,
              works: prev.works.filter((w) => w.id !== deletedId),
              stats: { ...prev.stats, worksCount: Math.max(0, prev.stats.worksCount - 1) },
            }
          : prev
      );
      setWorkToDelete(null);
      setSuccessMsg('تم حذف العمل من الموقع نهائياً.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر حذف العمل.');
    } finally {
      setDeletingWork(false);
    }
  };

  const openEditWorkModal = (work: Work) => {
    setEditingWork(work);
    setEditTitle(work.title);
    setEditPrice(String(work.price));
    setEditCategory(work.category);
    setEditDescription(work.description);
  };

  const handleSaveWorkEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWork) return;
    setError('');
    setSuccessMsg('');
    setSavingWorkEdit(true);
    try {
      const res = await apiFetch<{ work: Work }>(`/api/admin/works/${editingWork.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editTitle,
          price: Number(editPrice),
          category: editCategory,
          description: editDescription,
        }),
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              works: prev.works.map((w) => (w.id === editingWork.id ? { ...w, ...res.work } : w)),
            }
          : prev
      );
      setEditingWork(null);
      setSuccessMsg('تم تعديل بيانات العمل بنجاح.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تعديل العمل.');
    } finally {
      setSavingWorkEdit(false);
    }
  };

  const confirmDeleteReview = async () => {
    if (!reviewToDelete) return;
    setError('');
    setSuccessMsg('');
    setDeletingReview(true);
    try {
      await apiFetch(`/api/admin/reviews/${reviewToDelete.id}`, { method: 'DELETE' });
      const removedId = reviewToDelete.id;
      setData((prev) =>
        prev
          ? {
              ...prev,
              reviews: (prev.reviews || []).filter((r) => r.id !== removedId),
              stats: {
                ...prev.stats,
                reviewsCount: Math.max(0, (prev.stats.reviewsCount ?? (prev.reviews?.length || 1)) - 1),
              },
            }
          : prev
      );
      setReviewToDelete(null);
      setSuccessMsg('تم حذف التقييم بنجاح.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر حذف التقييم.');
    } finally {
      setDeletingReview(false);
    }
  };

  const handleAddTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (!newTeacherMajor) {
      setError('يرجى تحديد القسم الذي يدرسه الأستاذ لربطه به.');
      return;
    }
    setAddingTeacher(true);
    try {
      const res = await apiFetch<{ teacher: User }>('/api/admin/teachers', {
        method: 'POST',
        body: JSON.stringify({
          full_name: newTeacherName,
          specialty: newTeacherSpecialty,
          major: newTeacherMajor,
          phone: newTeacherPhone,
          password: newTeacherPassword,
        }),
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              teachers: [res.teacher, ...prev.teachers],
              stats: { ...prev.stats, teachersCount: prev.stats.teachersCount + 1 },
            }
          : prev
      );
      setNewTeacherName('');
      setNewTeacherSpecialty('');
      setNewTeacherMajor('');
      setNewTeacherPhone('');
      setNewTeacherPassword('');
      setShowAddTeacherForm(false);
      setSuccessMsg('تم إنشاء حساب الأستاذ / الأستاذة وربطه بقسمه بنجاح.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر إضافة حساب الأستاذ.');
    } finally {
      setAddingTeacher(false);
    }
  };

  const handleDeleteAllDemoWorks = async () => {
    setError('');
    setSuccessMsg('');
    setDeletingDemoWorks(true);
    try {
      await apiFetch<{ ok: boolean; deletedCount: number }>('/api/admin/demo-works', {
        method: 'DELETE',
      });
      setData((prev) => {
        if (!prev) return prev;
        const remainingWorks = prev.works.filter((w) => !w.is_demo);
        return {
          ...prev,
          works: remainingWorks,
          stats: { ...prev.stats, worksCount: remainingWorks.length },
        };
      });
      setShowDeleteDemoModal(false);
      setSuccessMsg('تم حذف الأعمال التجريبية بنجاح');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر حذف الأعمال التجريبية.');
    } finally {
      setDeletingDemoWorks(false);
    }
  };

  const handleToggleStudentBan = async (student: User) => {
    setError('');
    setSuccessMsg('');
    try {
      const res = await apiFetch<{ student: User }>(`/api/admin/students/${student.id}/ban`, {
        method: 'PATCH',
        body: JSON.stringify({ is_banned: !student.is_banned }),
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              students: prev.students.map((s) => (s.id === student.id ? { ...s, ...res.student } : s)),
            }
          : prev
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحديث حالة حظر الطالب.');
    }
  };

  const confirmDeleteStudent = async () => {
    if (!studentToDelete) return;
    setError('');
    setSuccessMsg('');
    setDeletingStudent(true);
    try {
      await apiFetch(`/api/admin/students/${studentToDelete.id}`, { method: 'DELETE' });
      setStudentToDelete(null);
      await loadOverview({ silent: true });
      setSuccessMsg('تم حذف الحساب نهائياً من المنصة.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر حذف الحساب.');
    } finally {
      setDeletingStudent(false);
    }
  };

  const handleToggleTeacherBan = async (teacher: User) => {
    setError('');
    setSuccessMsg('');
    try {
      const res = await apiFetch<{ teacher: User }>(`/api/admin/teachers/${teacher.id}/ban`, {
        method: 'PATCH',
        body: JSON.stringify({ is_banned: !teacher.is_banned }),
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              teachers: prev.teachers.map((t) => (t.id === teacher.id ? res.teacher : t)),
            }
          : prev
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحديث حالة الأستاذة.');
    }
  };

  const handleTeacherMajorChange = async (teacherId: string, major: string) => {
    if (!major) return;
    setError('');
    setSuccessMsg('');
    try {
      const res = await apiFetch<{ teacher: User }>(`/api/admin/teachers/${teacherId}/major`, {
        method: 'PATCH',
        body: JSON.stringify({ major }),
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              teachers: prev.teachers.map((t) => (t.id === teacherId ? res.teacher : t)),
            }
          : prev
      );
      setSuccessMsg('تم تحديث قسم الأستاذة بنجاح.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحديث قسم الأستاذة.');
    }
  };

  const handleDeleteTeacher = async (teacherId: string) => {
    setError('');
    setSuccessMsg('');
    try {
      await apiFetch(`/api/admin/teachers/${teacherId}`, { method: 'DELETE' });
      await loadOverview();
      setSuccessMsg('تم حذف حساب الأستاذة نهائياً.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر حذف الأستاذة.');
    }
  };

  const handleOrderStatus = async (orderId: string, status: OrderStatus) => {
    setError('');
    setSuccessMsg('');
    try {
      const res = await apiFetch<{ order: Order }>(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setData((prev) => {
        if (!prev) return prev;
        const updatedOrders = prev.orders.map((o) => (o.id === orderId ? res.order : o));
        const priceMap = new Map(prev.works.map((w) => [w.id, Number(w.price) || 0]));
        let completedRevenue = 0;
        let pendingRevenue = 0;
        for (const o of updatedOrders) {
          const p = priceMap.get(o.work_id) || 0;
          if (o.status === 'تم التسليم' || (o.status as string) === 'مكتمل') completedRevenue += p;
          else if (o.status === 'جديد' || o.status === 'قيد التنفيذ') pendingRevenue += p;
        }
        return {
          ...prev,
          orders: updatedOrders,
          stats: { ...prev.stats, completedRevenue, pendingRevenue },
        };
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تغيير حالة الطلب.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSavingProfile(true);
    try {
      await apiFetch('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({
          full_name: profileName,
          phone: profilePhone,
          ...(user?.role === 'teacher' && profileMajor ? { major: profileMajor } : {}),
        }),
      });
      await refreshUser();
      setSuccessMsg('تم حفظ البيانات في Supabase بنجاح.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر حفظ التعديلات.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleExportSql = async () => {
    setError('');
    setSqlExportLoading(true);
    try {
      const res = await apiFetch<{
        sql: string;
        supabaseUrl: string;
        stats: { usersCount: number; worksCount: number; ordersCount: number; reviewsCount: number };
      }>('/api/admin/export-sql');
      setExportedSql(res.sql || '');
      setSqlExportUrl(res.supabaseUrl || '');
      setSqlExportStats(res.stats || null);
      setSuccessMsg('تم تجهيز كود SQL الكامل لبيانات الموقع جاهزاً للنسخ إلى supabase.com.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر جلب بيانات SQL.');
    } finally {
      setSqlExportLoading(false);
    }
  };

  const handleCopyExportSql = async () => {
    if (!exportedSql) return;
    await navigator.clipboard.writeText(exportedSql);
    setSqlCopied(true);
    setTimeout(() => setSqlCopied(false), 2500);
  };

  const handleDownloadExportSql = () => {
    if (!exportedSql) return;
    const blob = new Blob([exportedSql], { type: 'application/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'gti-market-supabase-full.sql';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleTeacherFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingFile(true);
    try {
      await uploadFileToStorage(file);
      const filesRes = await apiFetch<{ files: StorageFileItem[] }>('/api/my-files');
      setMyFiles(filesRes.files || []);
      setSuccessMsg('تم رفع الملف إلى مساحتك بنجاح.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر رفع الملف.');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleDeleteTeacherFile = async (filePath: string) => {
    setError('');
    try {
      await apiFetch('/api/my-files', {
        method: 'DELETE',
        body: JSON.stringify({ path: filePath }),
      });
      setMyFiles((prev) => prev.filter((f) => f.path !== filePath));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر حذف الملف.');
    }
  };

  if (authLoading || loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center text-slate-600">
        جاري تحميل لوحة التحكم...
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-extrabold text-[#0F172A]">الوصول مقيد للمالك والأستاذة فقط</h1>
        <p className="text-sm text-slate-600">
          يرجى تسجيل الدخول بحساب المالك أو حساب الأستاذة للوصول إلى هذه اللوحة.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link to="/login-owner" className="px-6 py-3 rounded-full bg-gradient-to-l from-amber-400 via-yellow-500 to-orange-500 text-white text-sm font-bold">
            دخول المالك
          </Link>
          <Link to="/login-teacher" className="px-6 py-3 rounded-full bg-gradient-to-l from-violet-500 via-purple-600 to-indigo-700 text-white text-sm font-bold">
            دخول الأستاذة
          </Link>
        </div>
      </div>
    );
  }

  const sharedModals = (
    <>
      {/* Confirmation Modal for Deleting Demo Works */}
      {showDeleteDemoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 sm:p-7 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-extrabold text-[#0F172A]">تأكيد حذف الأعمال التجريبية</h2>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed font-medium">
              هل أنت متأكد؟ سيتم حذف الأعمال التجريبية العشرة فقط، ولن يتم حذف أعمال الطلاب الحقيقية
            </p>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingDemoWorks}
                onClick={() => setShowDeleteDemoModal(false)}
                className="px-5 py-2.5 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={deletingDemoWorks}
                onClick={handleDeleteAllDemoWorks}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-sm font-extrabold shadow-sm cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="w-4 h-4" />
                {deletingDemoWorks ? 'جاري الحذف...' : 'نعم، احذفها الآن'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Deleting a Single Work */}
      {workToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 sm:p-7 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-extrabold text-[#0F172A]">تأكيد حذف العمل</h2>
            </div>

            <div className="space-y-2">
              <p className="text-sm text-slate-800 leading-relaxed font-bold">
                {user.role === 'teacher' ? 'هل أنت متأكدة من حذف هذا العمل؟' : 'هل أنت متأكد من حذف هذا العمل؟'}
              </p>
              <p className="text-xs text-slate-600 bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-200">
                العمل: <strong className="text-[#0F172A]">{workToDelete.title}</strong> ({workToDelete.student_name})
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingWork}
                onClick={() => setWorkToDelete(null)}
                className="px-5 py-2.5 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={deletingWork}
                onClick={confirmDeleteWork}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-sm font-extrabold shadow-sm cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="w-4 h-4" />
                {deletingWork ? 'جاري الحذف...' : 'نعم، حذف نهائي'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Work Modal (Title, Price, Category, Description) */}
      {editingWork && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 sm:p-7 space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-purple-100 text-[#7C3AED] flex items-center justify-center shrink-0">
                <Pencil className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-[#0F172A]">تعديل بيانات العمل</h2>
                <p className="text-xs text-slate-500">تعديل الاسم أو السعر أو الوصف</p>
              </div>
            </div>

            <form onSubmit={handleSaveWorkEdit} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-[#0F172A] mb-1">اسم العمل</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={120}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#7C3AED]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-bold text-[#0F172A] mb-1">السعر (ريال يمني)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:border-[#7C3AED]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#0F172A] mb-1">القسم</label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium focus:outline-none focus:border-[#7C3AED]"
                  >
                    {Array.from(new Set([editCategory, ...ALL_WORK_CATEGORIES].filter(Boolean))).map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-[#0F172A] mb-1">وصف العمل</label>
                <textarea
                  rows={4}
                  required
                  minLength={10}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#7C3AED] resize-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={savingWorkEdit}
                  onClick={() => setEditingWork(null)}
                  className="px-5 py-2.5 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold cursor-pointer disabled:opacity-60"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingWorkEdit}
                  className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-sm font-extrabold shadow-sm cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  {savingWorkEdit ? 'جاري الحفظ...' : 'حفظ التعديلات'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Deleting an Abusive Review */}
      {reviewToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 sm:p-7 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-extrabold text-[#0F172A]">حذف التقييم / التعليق</h2>
            </div>

            <div className="space-y-2">
              <p className="text-sm text-slate-800 leading-relaxed font-bold">
                هل أنت {user.role === 'teacher' ? 'متأكدة' : 'متأكد'} من حذف هذا التقييم نهائياً؟
              </p>
              <div className="text-xs text-slate-600 bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-200 space-y-1">
                <div>المقيّم: <strong className="text-[#0F172A]">{reviewToDelete.reviewer_name}</strong></div>
                {reviewToDelete.comment && <div className="line-clamp-2">"{reviewToDelete.comment}"</div>}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingReview}
                onClick={() => setReviewToDelete(null)}
                className="px-5 py-2.5 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={deletingReview}
                onClick={confirmDeleteReview}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-sm font-extrabold shadow-sm cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="w-4 h-4" />
                {deletingReview ? 'جاري الحذف...' : 'حذف التقييم'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Lightbox Modal for Commission Transfer Receipt Preview */}
      {previewReceiptUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-extrabold text-[#0F172A]">صورة إيصال التحويل</h2>
              <button
                type="button"
                onClick={() => setPreviewReceiptUrl(null)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="rounded-2xl overflow-hidden bg-slate-50 border border-slate-200 max-h-[70vh] flex items-center justify-center">
              <img
                src={previewReceiptUrl}
                alt="صورة التحويل المرفوعة من الطالب"
                className="max-h-[68vh] w-auto object-contain"
              />
            </div>
            <div className="flex justify-end gap-2">
              <a
                href={previewReceiptUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#0F172A]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                فتح في تبويب جديد
              </a>
              <button
                type="button"
                onClick={() => setPreviewReceiptUrl(null)}
                className="px-5 py-2 rounded-full bg-[#0F172A] text-white text-xs font-bold cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Permanently Deleting a Student Account */}
      {studentToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 sm:p-7 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-extrabold text-[#0F172A]">تأكيد حذف الحساب</h2>
            </div>

            <div className="space-y-2">
              <p className="text-sm text-slate-800 leading-relaxed font-bold">
                هل أنت متأكد من حذف هذا الحساب نهائياً؟
              </p>
              <p className="text-xs text-slate-600 bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-200">
                الحساب: <strong className="text-[#0F172A]">{studentToDelete.full_name}</strong> ({studentToDelete.major})
              </p>
              <p className="text-xs text-red-600 font-semibold">
                سيتم حذف الحساب وكل أعماله المنشورة بشكل نهائي ولا يمكن التراجع عن هذا الإجراء.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingStudent}
                onClick={() => setStudentToDelete(null)}
                className="px-5 py-2.5 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={deletingStudent}
                onClick={confirmDeleteStudent}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-sm font-extrabold shadow-sm cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="w-4 h-4" />
                {deletingStudent ? 'جاري الحذف...' : 'نعم، حذف الحساب نهائياً'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  const isLeadTeacher = Boolean(data?.isLeadTeacher);
  const deptScope = data?.departmentScope || '';
  const canManageTeachers = user.role === 'owner' || isLeadTeacher;
  const pendingFemaleRequests = femaleRequests.filter((r) => r.status === 'pending_teacher');
  const pendingCommissionsCount = commissions.filter((c) => c.status !== 'confirmed').length;
  const allHireRequests = data?.hireRequests || [];
  const totalOrdersAndRequestsCount =
    (data?.orders.length ?? 0) + allHireRequests.length + femaleRequests.length;

  const femaleRequestsPanel = (
    <div className="space-y-4">
      <div className="rounded-2xl bg-purple-50/80 border border-purple-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#7C3AED] text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A]">
              طلبات البنات - للإشراف ({femaleRequests.length})
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              لا يصل أي طلب شركة إلى حساب الطالبة إلا بعد ضغطك على &laquo;موافقة&raquo; هنا.
            </p>
          </div>
        </div>
        {pendingFemaleRequests.length > 0 && (
          <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold whitespace-nowrap self-start sm:self-center">
            <Bell className="w-3.5 h-3.5" />
            <span>{pendingFemaleRequests.length} طلب بانتظار المراجعة</span>
          </div>
        )}
      </div>

      {femaleRequests.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500">
          لا توجد طلبات توظيف أو خدمات للطالبات عبر الإدارة حتى الآن.
        </div>
      ) : (
        <div className="space-y-4">
          {femaleRequests.map((req) => {
            const statusText =
              req.status === 'pending_teacher'
                ? 'جديد · بانتظار موافقة الأستاذة'
                : req.status === 'teacher_approved'
                ? 'مقبول من الأستاذة · بانتظار رد الطالبة'
                : req.status === 'teacher_rejected'
                ? 'ملغي · مرفوض من الإدارة'
                : req.status === 'student_accepted'
                ? 'مقبول · وافقت الطالبة (أقبل)'
                : 'ملغي · اعتذرت الطالبة (أعتذر)';

            const statusBadge =
              req.status === 'pending_teacher'
                ? 'bg-amber-100 text-amber-900'
                : req.status === 'teacher_approved'
                ? 'bg-sky-100 text-sky-900'
                : req.status === 'student_accepted'
                ? 'bg-emerald-100 text-emerald-900'
                : 'bg-red-100 text-red-800';

            return (
              <div
                key={req.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-extrabold text-[#0F172A]">{req.company_name}</span>
                      <span className={`px-3 py-1 rounded-full text-xs font-extrabold ${statusBadge}`}>
                        {statusText}
                      </span>
                    </div>

                    <div className="text-xs sm:text-sm text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                      <span>
                        الموهوبة (الاسم العام): <strong className="text-[#7C3AED]">{req.student_alias}</strong>
                      </span>
                      {req.student_real_name && req.student_real_name !== req.student_alias && (
                        <span>
                          الاسم للإشراف: <strong className="text-[#0F172A]">{req.student_real_name}</strong>
                        </span>
                      )}
                      <span>
                        التخصص: <strong className="text-[#0F172A]">{req.student_specialty}</strong>
                      </span>
                    </div>

                    <div className="text-xs sm:text-sm text-slate-700 bg-slate-50 border border-slate-200/80 rounded-xl px-4 py-2.5 space-y-1">
                      <div>
                        <strong>نوع العمل المطلوب:</strong> {req.work_type}
                      </div>
                      <div className="flex flex-wrap gap-x-5 gap-y-1">
                        <span>
                          <strong>الميزانية:</strong> {req.budget}
                        </span>
                        <span dir="ltr">
                          <strong>رقم تواصل الشركة:</strong> {req.company_phone}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-xs text-slate-400 whitespace-nowrap">
                    {formatDateArabic(req.created_at)}
                  </div>
                </div>

                {req.status === 'pending_teacher' ? (
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={decidingFemaleId === req.id}
                      onClick={() => handleFemaleRequestDecision(req.id, 'approve')}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold shadow-xs cursor-pointer disabled:opacity-60"
                    >
                      <Check className="w-4 h-4" />
                      <span>موافقة وإرساله للطالبة</span>
                    </button>
                    <button
                      type="button"
                      disabled={decidingFemaleId === req.id}
                      onClick={() => handleFemaleRequestDecision(req.id, 'reject')}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-extrabold shadow-xs cursor-pointer disabled:opacity-60"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>رفض الطلب</span>
                    </button>
                  </div>
                ) : (
                  req.teacher_reviewed_by && (
                    <div className="pt-2 border-t border-slate-100 text-xs text-slate-500">
                      تمت المراجعة بواسطة: <strong className="text-[#0F172A]">{req.teacher_reviewed_by}</strong>
                    </div>
                  )
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  // Shared Panel: نسب الموقع (10% مستحقة عبر محفظة جيب إلى رقم الإدارة 774907728)
  const commissionsPanel = (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-amber-200 p-5 space-y-1">
          <div className="text-xs font-bold text-slate-500">إجمالي نسب الموقع (10%)</div>
          <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums">
            {formatPriceYER(commissions.reduce((acc, c) => acc + c.commission_amount, 0))}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-emerald-200 p-5 space-y-1">
          <div className="text-xs font-bold text-slate-500">المبالغ المؤكد سدادها</div>
          <div className="text-2xl font-extrabold text-emerald-700 tabular-nums">
            {formatPriceYER(
              commissions
                .filter((c) => c.status === 'confirmed')
                .reduce((acc, c) => acc + c.commission_amount, 0)
            )}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-red-200 p-5 space-y-1">
          <div className="text-xs font-bold text-slate-500">المبالغ المعلقة (بانتظار الدفع أو التأكيد)</div>
          <div className="text-2xl font-extrabold text-red-600 tabular-nums">
            {formatPriceYER(
              commissions
                .filter((c) => c.status !== 'confirmed')
                .reduce((acc, c) => acc + c.commission_amount, 0)
            )}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-[#0F172A]">جدول المبالغ المعلقة ونسب الموقع (10%)</h3>
          <span className="text-xs text-slate-500 font-medium">
            يُحوّل الحساب تلقائياً إلى &laquo;موقوف مؤقتاً&raquo; عند انتهاء مهلة 24 ساعة بدون رفع صورة التحويل
          </span>
        </div>
        {commissions.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            لا توجد نسب مستحقة مسجلة بعد. تُضاف تلقائياً بنسبة 10% فور موافقة أي طالب أو طالبة على طلب بسعر محدد.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
                <tr>
                  <th className="px-4 py-3.5">اسم الطالب</th>
                  <th className="px-4 py-3.5">تاريخ الطلب والمهلة</th>
                  <th className="px-4 py-3.5">سعر الطلب</th>
                  <th className="px-4 py-3.5">نسبة الموقع</th>
                  <th className="px-4 py-3.5">هل دفع؟</th>
                  <th className="px-4 py-3.5">صورة التحويل</th>
                  <th className="px-4 py-3.5">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {commissions.map((comm) => {
                  const countdown = formatPaymentCountdownLabel(comm.due_at, nowMs);
                  const isOverdue = comm.status === 'pending' && !comm.receipt_url && countdown.expired;
                  const isPausedNow = Boolean(comm.student_is_paused) || isOverdue;
                  return (
                    <tr key={comm.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-[#0F172A]">{comm.student_name}</div>
                        <div className="text-xs text-slate-500 line-clamp-1">{comm.request_title}</div>
                        {isPausedNow && (
                          <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[11px] font-extrabold">
                            <AlertTriangle className="w-3 h-3" />
                            موقوف مؤقتاً
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap space-y-1">
                        <div className="text-xs font-bold text-slate-700 tabular-nums">
                          تاريخ الطلب: {formatDateTimeArabic(comm.created_at)}
                        </div>
                        {comm.status === 'confirmed' ? (
                          <div className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-700">
                            <CheckCircle className="w-3 h-3" />
                            <span>تم سداد وتأكيد النسبة</span>
                          </div>
                        ) : comm.status === 'receipt_uploaded' || Boolean(comm.receipt_url) ? (
                          <div className="inline-flex items-center gap-1 text-[11px] font-extrabold text-sky-700">
                            <Clock className="w-3 h-3" />
                            <span>تم رفع صورة التحويل</span>
                          </div>
                        ) : isOverdue ? (
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-600 text-white text-[11px] font-extrabold">
                            <AlertTriangle className="w-3 h-3" />
                            <span>انتهت المهلة · موقوف مؤقتاً</span>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-extrabold tabular-nums">
                            <Clock className="w-3 h-3" />
                            <span>{countdown.label}</span>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-[#0F172A] tabular-nums whitespace-nowrap">
                        {formatPriceYER(comm.order_price)}
                      </td>
                      <td className="px-4 py-3.5 font-extrabold text-[#F97316] tabular-nums whitespace-nowrap">
                        {formatPriceYER(comm.commission_amount)}
                        <span className="text-[11px] text-slate-400 mr-1">(10%)</span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {comm.status === 'confirmed' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                            نعم — مؤكد
                          </span>
                        ) : comm.status === 'receipt_uploaded' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-100 text-sky-900 text-xs font-extrabold">
                            تم رفع الإيصال (بانتظار التأكيد)
                          </span>
                        ) : isOverdue ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-100 text-red-700 text-xs font-extrabold">
                            لا — انتهت المهلة (موقوف مؤقتاً)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold">
                            لا — بانتظار التحويل
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {comm.receipt_url ? (
                          <button
                            type="button"
                            onClick={() => setPreviewReceiptUrl(comm.receipt_url)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#0F172A] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#2563EB]" />
                            عرض صورة التحويل
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">لم تُرفع بعد</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex flex-wrap items-center gap-2">
                          {comm.status !== 'confirmed' && (
                            <button
                              type="button"
                              disabled={commissionBusyId === comm.id}
                              onClick={() => handleConfirmCommissionPayment(comm.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              تأكيد الدفع
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={commissionBusyId === comm.id}
                            onClick={() => handleToggleCommissionSuspend(comm)}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-60 ${
                              comm.student_is_paused
                                ? 'bg-sky-50 text-sky-800 hover:bg-sky-100'
                                : 'bg-red-50 text-red-700 hover:bg-red-100'
                            }`}
                          >
                            <Ban className="w-3.5 h-3.5" />
                            {comm.student_is_paused ? 'إلغاء الإيقاف المؤقت' : 'إيقاف الحساب مؤقتاً'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );

  // Shared Panel: إدارة الطلاب (مع زر حذف الحساب وتأكيد الحذف)
  const studentsPanel = (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      {data?.students.length === 0 ? (
        <div className="p-12 text-center text-sm text-slate-500">لا يوجد طلاب مسجلون في هذا النطاق بعد.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
              <tr>
                <th className="px-5 py-3.5">الاسم الكامل</th>
                <th className="px-5 py-3.5">القسم</th>
                <th className="px-5 py-3.5">الهاتف</th>
                <th className="px-5 py-3.5">الحالة</th>
                <th className="px-5 py-3.5">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data?.students.map((st) => (
                <tr key={st.id} className="hover:bg-slate-50/60">
                  <td className="px-5 py-3.5">
                    <div className="font-bold text-[#0F172A]">{st.full_name}</div>
                    {st.gender === 'female' && st.alias_name && (
                      <div className="text-[11px] text-[#7C3AED] font-semibold">الاسم العام: {st.alias_name}</div>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-slate-700">{st.major}</td>
                  <td className="px-5 py-3.5 text-slate-700 tabular-nums" dir="ltr">
                    {st.phone || '—'}
                  </td>
                  <td className="px-5 py-3.5">
                    <span className={`text-xs font-bold ${st.is_banned ? 'text-red-600' : 'text-emerald-700'}`}>
                      {st.is_banned ? 'محظور / موقوف' : 'نشط'}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleStudentBan(st)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          st.is_banned
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                        }`}
                      >
                        {st.is_banned ? <CheckCircle className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                        {st.is_banned ? 'تفعيل الحساب' : 'إيقاف الحساب'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setStudentToDelete(st)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 text-white hover:bg-red-700 text-xs font-extrabold transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        حذف الحساب
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  // Shared Panel: من اشتغل ومن ما اشتغل (الطلبات + طلبات التوظيف + طلبات البنات)
  const unifiedRequestItems = [
    ...(data?.orders || []).map((o) => {
      const normalizedStatus: 'جديد' | 'مقبول' | 'قيد التنفيذ' | 'تم التسليم' | 'ملغي' =
        o.status === 'جديد'
          ? 'جديد'
          : o.status === 'قيد التنفيذ'
          ? 'قيد التنفيذ'
          : o.status === 'تم التسليم' || (o.status as string) === 'مكتمل'
          ? 'تم التسليم'
          : 'ملغي';
      return {
        kind: 'order' as const,
        id: o.id,
        created_at: o.created_at,
        statusBucket: normalizedStatus,
        statusLabel: o.status === 'قيد التنفيذ' ? 'جاري التنفيذ' : o.status,
        order: o,
      };
    }),
    ...allHireRequests.map((h) => {
      const statusBucket: 'جديد' | 'مقبول' | 'ملغي' =
        h.status === 'جديد' ? 'جديد' : h.status === 'مقبول' ? 'مقبول' : 'ملغي';
      return {
        kind: 'male_hire' as const,
        id: h.id,
        created_at: h.created_at,
        statusBucket,
        statusLabel:
          h.status === 'جديد'
            ? 'جديد · بانتظار رد الطالب'
            : h.status === 'مقبول'
            ? 'مقبول · اشتغل الطالب على الطلب'
            : 'ملغي · اعتذر الطالب',
        hire: h,
      };
    }),
    ...femaleRequests.map((f) => {
      const statusBucket: 'جديد' | 'مقبول' | 'ملغي' =
        f.status === 'pending_teacher'
          ? 'جديد'
          : f.status === 'teacher_approved' || f.status === 'student_accepted'
          ? 'مقبول'
          : 'ملغي';
      return {
        kind: 'female_req' as const,
        id: f.id,
        created_at: f.created_at,
        statusBucket,
        statusLabel:
          f.status === 'pending_teacher'
            ? 'جديد · بانتظار موافقة الأستاذة'
            : f.status === 'teacher_approved'
            ? 'مقبول من الأستاذة · بانتظار الطالبة'
            : f.status === 'student_accepted'
            ? 'مقبول · اشتغلت الطالبة على الطلب'
            : f.status === 'teacher_rejected'
            ? 'ملغي · مرفوض من الإدارة'
            : 'ملغي · اعتذرت الطالبة',
        female: f,
      };
    }),
  ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const filteredUnifiedRequests =
    orderStatusFilter === 'all'
      ? unifiedRequestItems
      : unifiedRequestItems.filter((item) => item.statusBucket === orderStatusFilter);

  const ordersWorkStatusPanel = (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-[#0F172A]">
              متابعة الطلبات (من اشتغل ومن ما اشتغل)
            </h2>
            <p className="text-xs text-slate-500">
              عرض حالة كل طلب في المنصة: جديد · مقبول · جاري التنفيذ · تم التسليم · ملغي
            </p>
          </div>
          <span className="text-xs font-bold text-slate-600 tabular-nums">
            إجمالي المعروض: {filteredUnifiedRequests.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: `الكل (${unifiedRequestItems.length})` },
              {
                id: 'جديد',
                label: `جديد (${unifiedRequestItems.filter((x) => x.statusBucket === 'جديد').length})`,
              },
              {
                id: 'مقبول',
                label: `مقبول (${unifiedRequestItems.filter((x) => x.statusBucket === 'مقبول').length})`,
              },
              {
                id: 'قيد التنفيذ',
                label: `جاري التنفيذ (${unifiedRequestItems.filter((x) => x.statusBucket === 'قيد التنفيذ').length})`,
              },
              {
                id: 'تم التسليم',
                label: `تم التسليم (${unifiedRequestItems.filter((x) => x.statusBucket === 'تم التسليم').length})`,
              },
              {
                id: 'ملغي',
                label: `ملغي (${unifiedRequestItems.filter((x) => x.statusBucket === 'ملغي').length})`,
              },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setOrderStatusFilter(f.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                orderStatusFilter === f.id
                  ? 'bg-[#0F172A] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filteredUnifiedRequests.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500">
          لا توجد طلبات مطابقة لهذه الحالة حالياً.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredUnifiedRequests.map((item) => {
            if (item.kind === 'order') {
              const order = item.order;
              return (
                <div
                  key={`order-${order.id}`}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-900 text-[11px] font-extrabold">
                          طلب خدمة مباشر
                        </span>
                        <span className="text-base font-extrabold text-[#0F172A]">{order.work_title}</span>
                        <Link
                          to={`/order/${order.id}`}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          صفحة الطلب
                        </Link>
                      </div>
                      <div className="text-xs text-slate-600 mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
                        <span>
                          الزبون: <strong className="text-[#0F172A]">{order.buyer_name}</strong>
                        </span>
                        <span dir="ltr">
                          واتساب: <strong className="text-[#0F172A]">{order.buyer_phone}</strong>
                        </span>
                        <span>
                          العنوان: <strong className="text-[#0F172A]">{order.buyer_address || 'صنعاء'}</strong>
                        </span>
                        {order.student_name && (
                          <span>
                            الطالب المنفذ: <strong className="text-[#7C3AED]">{order.student_name}</strong>
                          </span>
                        )}
                      </div>
                      {order.message && (
                        <p className="text-xs text-slate-600 mt-1.5 bg-slate-50 rounded-lg px-3 py-1.5">
                          ملاحظة: {order.message}
                        </p>
                      )}
                    </div>
                    <div className="text-xs text-slate-400 whitespace-nowrap">
                      {formatDateArabic(order.created_at)}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-slate-500 ml-1">تحديث الحالة:</span>
                    {ORDER_STATUSES.map((st) => {
                      const isCurrent = order.status === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleOrderStatus(order.id, st)}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                            isCurrent
                              ? st === 'تم التسليم'
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : st === 'ملغي'
                                ? 'bg-red-600 text-white shadow-xs'
                                : st === 'قيد التنفيذ'
                                ? 'bg-sky-600 text-white shadow-xs'
                                : 'bg-amber-500 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {st === 'قيد التنفيذ' ? 'جاري التنفيذ' : st}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            }

            if (item.kind === 'male_hire') {
              const hire = item.hire;
              const badgeClass =
                hire.status === 'مقبول'
                  ? 'bg-emerald-100 text-emerald-900'
                  : hire.status === 'معتذر'
                  ? 'bg-red-100 text-red-800'
                  : 'bg-amber-100 text-amber-900';
              return (
                <div
                  key={`hire-${hire.id}`}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-2.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-900 text-[11px] font-extrabold">
                        {hire.request_kind === 'service' ? 'طلب خدمة طالب' : 'طلب توظيف طالب'}
                      </span>
                      <span className="text-base font-extrabold text-[#0F172A]">{hire.company_name}</span>
                      <span className={`px-3 py-1 rounded-full text-xs font-extrabold ${badgeClass}`}>
                        {item.statusLabel}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400 whitespace-nowrap">
                      {formatDateArabic(hire.created_at)}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                    <span>
                      الطالب: <strong className="text-[#7C3AED]">{hire.student_name}</strong> ({hire.student_specialty})
                    </span>
                    <span>
                      العمل المطلوب: <strong className="text-[#0F172A]">{hire.work_type}</strong>
                    </span>
                    <span>
                      الميزانية/الراتب: <strong className="text-[#F97316]">{hire.budget}</strong>
                    </span>
                    <span dir="ltr">
                      رقم التواصل: <strong className="text-[#0F172A]">{hire.company_phone}</strong>
                    </span>
                  </div>
                </div>
              );
            }

            const req = item.female;
            const badgeClass =
              req.status === 'student_accepted'
                ? 'bg-emerald-100 text-emerald-900'
                : req.status === 'teacher_approved'
                ? 'bg-sky-100 text-sky-900'
                : req.status === 'pending_teacher'
                ? 'bg-amber-100 text-amber-900'
                : 'bg-red-100 text-red-800';
            return (
              <div
                key={`female-${req.id}`}
                className="bg-white rounded-2xl border border-purple-200/80 p-5 shadow-xs space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-purple-100 text-[#7C3AED] text-[11px] font-extrabold">
                      {req.request_kind === 'service' ? 'طلب خدمة طالبة (عبر الإدارة)' : 'طلب توظيف طالبة (عبر الإدارة)'}
                    </span>
                    <span className="text-base font-extrabold text-[#0F172A]">{req.company_name}</span>
                    <span className={`px-3 py-1 rounded-full text-xs font-extrabold ${badgeClass}`}>
                      {item.statusLabel}
                    </span>
                  </div>
                  <span className="text-xs text-slate-400 whitespace-nowrap">
                    {formatDateArabic(req.created_at)}
                  </span>
                </div>
                <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                  <span>
                    الطالبة: <strong className="text-[#7C3AED]">{req.student_real_name || req.student_alias}</strong>{' '}
                    ({req.student_specialty})
                  </span>
                  <span>
                    العمل: <strong className="text-[#0F172A]">{req.work_type}</strong>
                  </span>
                  <span>
                    الميزانية: <strong className="text-[#F97316]">{req.budget}</strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  // Shared Panel: إضافة وإدارة الأساتذة (متاح للمالك والأستاذة المشرفة العامة Amani Ai فقط)
  const teachersPanel = (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-[#0F172A]">إدارة وإضافة الأساتذة</h2>
          <p className="text-xs text-slate-500">
            كل أستاذ / أستاذة جديدة يرتبط بقسمه تلقائياً ولا يرى سوى طلاب وأعمال وطلبات ونسب قسمه فقط
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddTeacherForm((prev) => !prev)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-l from-[#7C3AED] to-[#2563EB] text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          {showAddTeacherForm
            ? 'إخفاء النموذج'
            : user.role === 'teacher'
            ? 'إضافة أستاذ جديد'
            : 'إضافة أستاذ / أستاذة'}
        </button>
      </div>

      {showAddTeacherForm && (
        <form
          onSubmit={handleAddTeacher}
          className="bg-white rounded-2xl border-2 border-purple-300/80 p-5 sm:p-6 space-y-4 shadow-xs"
        >
          <h3 className="text-sm font-extrabold text-[#0F172A]">إضافة أستاذ / أستاذة جديدة وتعيين القسم</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                الاسم <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={newTeacherName}
                onChange={(e) => setNewTeacherName(e.target.value)}
                placeholder="مثال: أ. خالد الحداد"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">رقم الهاتف</label>
              <input
                type="tel"
                dir="ltr"
                value={newTeacherPhone}
                onChange={(e) => setNewTeacherPhone(e.target.value)}
                placeholder="77XXXXXXX"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-right tabular-nums focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                التخصص <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={newTeacherSpecialty}
                onChange={(e) => setNewTeacherSpecialty(e.target.value)}
                placeholder="مثال: مدرس تصميم جرافيك ومونتاج"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                القسم الذي يدرسه <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={newTeacherMajor}
                onChange={(e) => setNewTeacherMajor(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium focus:outline-none focus:border-[#7C3AED]"
              >
                <option value="">— اختر القسم الذي يدرسه —</option>
                {TEACHER_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                كلمة المرور للدخول <span className="text-red-500">*</span>
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newTeacherPassword}
                onChange={(e) => setNewTeacherPassword(e.target.value)}
                placeholder="6 أحرف على الأقل"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#7C3AED]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={addingTeacher}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60"
            >
              <UserPlus className="w-4 h-4" />
              {addingTeacher ? 'جاري الإنشاء...' : 'تأكيد إضافة الأستاذ / الأستاذة'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {data?.teachers.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">لا يوجد حسابات أساتذة مسجلة بعد.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
                <tr>
                  <th className="px-5 py-3.5">الاسم</th>
                  <th className="px-5 py-3.5">التخصص</th>
                  <th className="px-5 py-3.5">القسم الذي يدرسه</th>
                  <th className="px-5 py-3.5">الهاتف</th>
                  <th className="px-5 py-3.5">الحالة</th>
                  <th className="px-5 py-3.5">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.teachers.map((teacher) => {
                  const isRowLead = Boolean(teacher.is_lead_teacher);
                  return (
                    <tr key={teacher.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5">
                        <div className="font-bold text-[#0F172A]">{teacher.full_name}</div>
                        <div className="text-[11px] text-slate-400" dir="ltr">
                          {teacher.username}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-slate-700 font-semibold">
                        {teacher.teacher_specialty || teacher.major || '—'}
                      </td>
                      <td className="px-5 py-3.5">
                        {isRowLead ? (
                          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-purple-100 text-[#7C3AED] text-xs font-extrabold">
                            كل الأقسام (المشرفة العامة)
                          </span>
                        ) : (
                          <select
                            value={TEACHER_DEPARTMENTS.includes(teacher.major) ? teacher.major : ''}
                            onChange={(e) => handleTeacherMajorChange(teacher.id, e.target.value)}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-[#0F172A] focus:outline-none focus:border-[#7C3AED]"
                          >
                            <option value="">{teacher.major || 'اختر القسم'}</option>
                            {TEACHER_DEPARTMENTS.map((dept) => (
                              <option key={dept} value={dept}>
                                {dept}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 tabular-nums" dir="ltr">
                        {teacher.phone || '—'}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={`text-xs font-bold ${teacher.is_banned ? 'text-red-600' : 'text-emerald-700'}`}>
                          {teacher.is_banned ? 'موقوف' : 'نشط'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {isRowLead && user.role !== 'owner' ? (
                          <span className="text-xs text-slate-400 font-bold">المشرفة العامة</span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleTeacherBan(teacher)}
                              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                                teacher.is_banned
                                  ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                  : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                              }`}
                            >
                              {teacher.is_banned ? <CheckCircle className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                              {teacher.is_banned ? 'تفعيل' : 'إيقاف'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTeacher(teacher.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 text-xs font-bold transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              حذف
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );

  // ==================== 1. OWNER DASHBOARD (لوحة المالك فقط) ====================
  if (user.role === 'owner') {
    const worksPriceMap = new Map((data?.works || []).map((w) => [w.id, Number(w.price) || 0]));
    const demoWorksCount = (data?.works || []).filter((w) => w.is_demo).length;
    const allReviews = data?.reviews || [];

    const ownerTabs: { id: OwnerTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
      { id: 'overview', label: 'نظرة عامة', icon: Crown },
      {
        id: 'female_requests',
        label:
          pendingFemaleRequests.length > 0
            ? `طلبات البنات - للإشراف (${pendingFemaleRequests.length} جديد)`
            : `طلبات البنات - للإشراف (${femaleRequests.length})`,
        icon: ShieldCheck,
      },
      { id: 'orders', label: `كل الطلبات (${totalOrdersAndRequestsCount})`, icon: ShoppingBag },
      {
        id: 'commissions',
        label: pendingCommissionsCount > 0 ? `نسب الموقع (${pendingCommissionsCount})` : 'نسب الموقع',
        icon: Wallet,
      },
      { id: 'students', label: `إدارة الطلاب (${data?.students.length ?? 0})`, icon: Users },
      { id: 'teachers', label: `إدارة الأستاذة (${data?.teachers.length ?? 0})`, icon: GraduationCap },
      { id: 'works', label: `إدارة الأعمال (${data?.works.length ?? 0})`, icon: Briefcase },
      { id: 'reviews', label: `التقييمات (${allReviews.length})`, icon: Star },
      { id: 'earnings', label: 'الأرباح', icon: DollarSign },
      { id: 'settings', label: 'الإعدادات', icon: Settings },
    ];

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-16 space-y-6">
        {/* Owner Header */}
        <div className="bg-white rounded-3xl border-2 border-amber-400/80 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 via-yellow-500 to-orange-500 text-white flex items-center justify-center shadow-md shrink-0">
              <Crown className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-bold text-amber-600">لوحة المالك · الصلاحيات العليا</div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] mt-0.5">
                أهلاً {user.full_name}
              </h1>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setOwnerTab('settings');
                handleExportSql();
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer whitespace-nowrap"
            >
              <Database className="w-4 h-4 shrink-0" />
              تصدير بيانات الموقع (SQL) لـ Supabase
            </button>
            <button
              type="button"
              onClick={() => {
                setOwnerTab('teachers');
                setShowAddTeacherForm(true);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4 shrink-0" />
              إضافة أستاذ / أستاذة
            </button>
            {demoWorksCount > 0 && (
              <button
                type="button"
                onClick={() => setShowDeleteDemoModal(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-extrabold shadow-md shadow-red-500/20 transition-all hover:scale-[1.02] active:scale-95 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4 shrink-0" />
                حذف كل الأعمال التجريبية
              </button>
            )}
          </div>
        </div>

        {pendingFemaleRequests.length > 0 && ownerTab !== 'female_requests' && (
          <div className="rounded-2xl border-2 border-purple-300 bg-purple-50/80 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Bell className="w-5 h-5 text-[#7C3AED] shrink-0" />
              <span className="text-xs sm:text-sm font-extrabold text-[#0F172A]">
                لديك {pendingFemaleRequests.length} طلب توظيف/خدمة جديد لإحدى الطالبات بانتظار المراجعة والموافقة.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOwnerTab('female_requests')}
              className="px-4 py-2 rounded-full bg-[#7C3AED] text-white text-xs font-extrabold cursor-pointer whitespace-nowrap self-start sm:self-center"
            >
              مراجعة طلبات البنات الآن
            </button>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-medium">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700 font-medium">
            {successMsg}
          </div>
        )}

        {/* Owner Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
          {ownerTabs.map((t) => {
            const Icon = t.icon;
            const active = ownerTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setOwnerTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-gradient-to-l from-amber-400 via-yellow-500 to-orange-500 text-white shadow-md shadow-amber-500/25'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab 1: نظرة عامة */}
        {ownerTab === 'overview' && (
          <div className="space-y-6">
            {/* 4 Simple Top KPI Cards requested by Owner */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-gradient-to-br from-blue-50 to-white rounded-2xl border border-blue-200 p-5 flex items-center justify-between shadow-xs">
                <div>
                  <div className="text-xs font-extrabold text-blue-800">كم طالب سجل اليوم؟</div>
                  <div className="text-3xl font-extrabold text-[#0F172A] tabular-nums mt-1.5">
                    {data?.stats.studentsTodayCount ?? 0}
                  </div>
                </div>
                <div className="w-11 h-11 rounded-xl bg-blue-100 text-[#2563EB] flex items-center justify-center">
                  <UserPlus className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-gradient-to-br from-amber-50 to-white rounded-2xl border border-amber-200 p-5 flex items-center justify-between shadow-xs">
                <div>
                  <div className="text-xs font-extrabold text-amber-800">كم طلب جديد؟</div>
                  <div className="text-3xl font-extrabold text-[#0F172A] tabular-nums mt-1.5">
                    {data?.stats.newRequestsCount ?? 0}
                  </div>
                </div>
                <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                  <Bell className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-gradient-to-br from-emerald-50 to-white rounded-2xl border border-emerald-200 p-5 flex items-center justify-between shadow-xs">
                <div>
                  <div className="text-xs font-extrabold text-emerald-800">كم طلب تم؟</div>
                  <div className="text-3xl font-extrabold text-emerald-700 tabular-nums mt-1.5">
                    {data?.stats.completedRequestsCount ?? 0}
                  </div>
                </div>
                <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <CheckCircle className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-gradient-to-br from-red-50 to-white rounded-2xl border border-red-200 p-5 flex items-center justify-between shadow-xs">
                <div>
                  <div className="text-xs font-extrabold text-red-800">كم طلب تم إلغاؤه؟</div>
                  <div className="text-3xl font-extrabold text-red-600 tabular-nums mt-1.5">
                    {data?.stats.cancelledRequestsCount ?? 0}
                  </div>
                </div>
                <div className="w-11 h-11 rounded-xl bg-red-100 text-red-600 flex items-center justify-center">
                  <XCircle className="w-5 h-5" />
                </div>
              </div>
            </div>

            {/* Existing 4 Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-slate-500">عدد الطلاب</div>
                  <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-1">
                    {data?.stats.studentsCount ?? 0}
                  </div>
                </div>
                <div className="w-11 h-11 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                  <Users className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-slate-500">عدد الأستاذة</div>
                  <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-1">
                    {data?.stats.teachersCount ?? 0}
                  </div>
                </div>
                <div className="w-11 h-11 rounded-xl bg-purple-50 text-[#7C3AED] flex items-center justify-center">
                  <GraduationCap className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-slate-500">الأعمال المنشورة</div>
                  <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-1">
                    {data?.stats.worksCount ?? 0}
                  </div>
                </div>
                <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Briefcase className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-slate-500">الأرباح المكتملة</div>
                  <div className="text-xl font-extrabold text-emerald-700 tabular-nums mt-1">
                    {formatPriceYER(data?.stats.completedRevenue ?? 0)}
                  </div>
                </div>
                <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <DollarSign className="w-5 h-5" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-extrabold text-[#0F172A]">أحدث الأعمال المضافة</h2>
                  <button
                    type="button"
                    onClick={() => setOwnerTab('works')}
                    className="text-xs font-bold text-amber-600 hover:underline cursor-pointer"
                  >
                    عرض الكل
                  </button>
                </div>
                {data?.works.length === 0 ? (
                  <p className="text-sm text-slate-500 py-6 text-center">لا توجد أعمال منشورة بعد.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {data?.works.slice(0, 5).map((w) => (
                      <div key={w.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <Link to={`/work/${w.id}`} className="text-sm font-bold text-[#0F172A] hover:text-[#7C3AED] truncate block">
                            {w.title}
                          </Link>
                          <div className="text-xs text-slate-500">{w.student_name} · {w.category}</div>
                        </div>
                        <span className="text-xs font-extrabold text-[#F97316] tabular-nums whitespace-nowrap">
                          {formatPriceYER(w.price)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-extrabold text-[#0F172A]">أحدث الطلبات</h2>
                  <button
                    type="button"
                    onClick={() => setOwnerTab('orders')}
                    className="text-xs font-bold text-amber-600 hover:underline cursor-pointer"
                  >
                    عرض كل الطلبات
                  </button>
                </div>
                {filteredUnifiedRequests.length === 0 ? (
                  <p className="text-sm text-slate-500 py-6 text-center">لا توجد طلبات مسجلة حتى الآن.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filteredUnifiedRequests.slice(0, 5).map((item) => (
                      <div key={`${item.kind}-${item.id}`} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#0F172A] truncate">
                            {item.kind === 'order'
                              ? item.order.work_title
                              : item.kind === 'male_hire'
                              ? item.hire.work_type
                              : item.female.work_type}
                          </div>
                          <div className="text-xs text-slate-500">
                            {item.kind === 'order'
                              ? `الزبون: ${item.order.buyer_name}`
                              : item.kind === 'male_hire'
                              ? `${item.hire.company_name} -> ${item.hire.student_name}`
                              : `${item.female.company_name} -> ${item.female.student_alias}`}
                          </div>
                        </div>
                        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 whitespace-nowrap">
                          {item.statusLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tab: طلبات البنات - للإشراف */}
        {ownerTab === 'female_requests' && femaleRequestsPanel}

        {/* Tab: كل الطلبات (من اشتغل ومن ما اشتغل) */}
        {ownerTab === 'orders' && ordersWorkStatusPanel}

        {/* Tab: نسب الموقع */}
        {ownerTab === 'commissions' && commissionsPanel}

        {/* Tab 2: إدارة الطلاب */}
        {ownerTab === 'students' && studentsPanel}

        {/* Tab 3: إدارة الأستاذة */}
        {ownerTab === 'teachers' && teachersPanel}

        {/* Tab 4: إدارة الأعمال */}
        {ownerTab === 'works' && (
          <div className="space-y-4">
            {demoWorksCount > 0 && (
              <div className="bg-red-50/80 border border-red-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs sm:text-sm font-bold text-red-800">
                  يوجد حالياً {demoWorksCount} من الأعمال التجريبية الافتراضية للعرض — يمكنك حذفها كلها دفعة واحدة دون المساس بأعمال الطلاب الحقيقية.
                </div>
                <button
                  type="button"
                  onClick={() => setShowDeleteDemoModal(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold shadow-xs cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  حذف كل الأعمال التجريبية
                </button>
              </div>
            )}

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              {data?.works.length === 0 ? (
                <div className="p-12 text-center text-sm text-slate-500">لا توجد أعمال منشورة حالياً.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
                      <tr>
                        <th className="px-5 py-3.5">عنوان العمل</th>
                        <th className="px-5 py-3.5">الطالب</th>
                        <th className="px-5 py-3.5">القسم</th>
                        <th className="px-5 py-3.5">السعر</th>
                        <th className="px-5 py-3.5">التاريخ</th>
                        <th className="px-5 py-3.5">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data?.works.map((work) => (
                        <tr key={work.id} className="hover:bg-slate-50/60">
                          <td className="px-5 py-3.5 font-bold text-[#0F172A]">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link to={`/work/${work.id}`} className="inline-flex items-center gap-1.5 hover:text-[#7C3AED]">
                                {work.title}
                                <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                              </Link>
                              {work.is_demo && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-200">
                                  تجريبي
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-slate-700">{work.student_name}</td>
                          <td className="px-5 py-3.5 text-[#7C3AED] font-bold">{work.category}</td>
                          <td className="px-5 py-3.5 font-bold text-[#F97316] tabular-nums whitespace-nowrap">
                            {formatPriceYER(work.price)}
                          </td>
                          <td className="px-5 py-3.5 text-slate-500 whitespace-nowrap">
                            {formatDateArabic(work.created_at)}
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditWorkModal(work)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-xs font-bold transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                تعديل
                              </button>
                              <button
                                type="button"
                                onClick={() => setWorkToDelete(work)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                حذف
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab: التقييمات */}
        {ownerTab === 'reviews' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            {allReviews.length === 0 ? (
              <div className="p-12 text-center text-sm text-slate-500">لا توجد تقييمات أو تعليقات مسجلة حتى الآن.</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {allReviews.map((rev) => (
                  <div key={rev.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/50">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-[#0F172A]">{rev.reviewer_name}</span>
                        <StarRating rating={rev.rating} size="xs" />
                        <span className="text-xs text-slate-400">· {formatDateArabic(rev.created_at)}</span>
                      </div>
                      <div className="text-xs font-bold text-[#7C3AED]">
                        على العمل: {rev.work_title || rev.work_id}
                      </div>
                      {rev.comment && (
                        <p className="text-sm text-slate-700 leading-relaxed">{rev.comment}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setReviewToDelete(rev)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold transition-colors cursor-pointer shrink-0 self-start sm:self-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      حذف التقييم
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 5: الأرباح */}
        {ownerTab === 'earnings' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl border border-emerald-200 p-5 space-y-1">
                <div className="text-xs font-bold text-slate-500">أرباح الطلبات المكتملة</div>
                <div className="text-2xl font-extrabold text-emerald-700 tabular-nums">
                  {formatPriceYER(data?.stats.completedRevenue ?? 0)}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-amber-200 p-5 space-y-1">
                <div className="text-xs font-bold text-slate-500">قيمة الطلبات قيد التنفيذ والجديدة</div>
                <div className="text-2xl font-extrabold text-amber-600 tabular-nums">
                  {formatPriceYER(data?.stats.pendingRevenue ?? 0)}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1">
                <div className="text-xs font-bold text-slate-500">إجمالي عدد الطلبات</div>
                <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums">
                  {data?.stats.ordersCount ?? 0}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              {data?.orders.length === 0 ? (
                <div className="p-12 text-center text-sm text-slate-500">لا توجد طلبات أو مبيعات مسجلة حتى الآن.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
                      <tr>
                        <th className="px-5 py-3.5">العمل المطلوب</th>
                        <th className="px-5 py-3.5">القيمة</th>
                        <th className="px-5 py-3.5">اسم المشتري</th>
                        <th className="px-5 py-3.5">رقم الهاتف</th>
                        <th className="px-5 py-3.5">التاريخ</th>
                        <th className="px-5 py-3.5">الحالة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data?.orders.map((order) => {
                        const price = worksPriceMap.get(order.work_id) || 0;
                        return (
                          <tr key={order.id} className="hover:bg-slate-50/60">
                            <td className="px-5 py-3.5 font-bold text-[#0F172A]">{order.work_title}</td>
                            <td className="px-5 py-3.5 font-extrabold text-[#F97316] tabular-nums whitespace-nowrap">
                              {formatPriceYER(price)}
                            </td>
                            <td className="px-5 py-3.5 text-slate-700">{order.buyer_name}</td>
                            <td className="px-5 py-3.5 text-slate-700 tabular-nums" dir="ltr">
                              {order.buyer_phone}
                            </td>
                            <td className="px-5 py-3.5 text-slate-500 whitespace-nowrap">
                              {formatDateArabic(order.created_at)}
                            </td>
                            <td className="px-5 py-3.5">
                              <select
                                value={order.status}
                                onChange={(e) => handleOrderStatus(order.id, e.target.value as OrderStatus)}
                                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-[#0F172A] focus:outline-none focus:border-amber-500"
                              >
                                {ORDER_STATUSES.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 6: الإعدادات وتصدير SQL لـ supabase.com */}
        {ownerTab === 'settings' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 max-w-2xl space-y-6">
              <div>
                <h2 className="text-lg font-extrabold text-[#0F172A]">إعدادات حساب المالك</h2>
                <p className="text-xs text-slate-500 mt-1">تحديث البيانات الشخصية المرتبطة بحساب المالك في قاعدة البيانات</p>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div>
                  <label className="block text-sm font-bold text-[#0F172A] mb-1.5">الاسم الكامل</label>
                  <input
                    type="text"
                    required
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-[#0F172A] mb-1.5">رقم الهاتف للتواصل</label>
                  <input
                    type="tel"
                    value={profilePhone}
                    onChange={(e) => setProfilePhone(e.target.value)}
                    placeholder="77XXXXXXX"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-xs text-slate-600">
                  <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3">
                    <span className="text-slate-400 block">اسم المستخدم</span>
                    <span className="font-bold text-[#0F172A]" dir="ltr">{user.username}</span>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3">
                    <span className="text-slate-400 block">الأقسام المعتمدة بالنظام</span>
                    <span className="font-bold text-[#0F172A]">{CATEGORIES.length} أقسام تخصصية</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-l from-amber-400 via-yellow-500 to-orange-500 text-white text-sm font-extrabold shadow-md cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  {savingProfile ? 'جاري الحفظ...' : 'حفظ الإعدادات'}
                </button>
              </form>
            </div>

            {/* Supabase Full SQL Export Box */}
            <div className="bg-white rounded-2xl border-2 border-emerald-200 p-6 sm:p-8 space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-2 text-xs font-extrabold text-emerald-700">
                    <Database className="w-4 h-4" />
                    <span>مرتبط مباشرة مع supabase.com</span>
                  </div>
                  <h2 className="text-lg font-extrabold text-[#0F172A]">
                    نسخ بيانات الموقع الكاملة إلى جدول SQL في Supabase
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    يعطيك هذا القسم كود SQL الكامل (هيكل الجداول + صلاحيات RLS + مساحة التخزين gti-files + جميع بيانات المستخدمين والأعمال والطلبات والتقييمات الحالية) لتلصقه مباشرة في <span className="font-bold">SQL Editor</span> بموقع <span className="font-bold" dir="ltr">supabase.com</span>.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleExportSql}
                    disabled={sqlExportLoading}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer disabled:opacity-60"
                  >
                    <Database className="w-4 h-4" />
                    {sqlExportLoading ? 'جاري التجهيز...' : exportedSql ? 'تحديث بيانات SQL' : 'جلب بيانات الموقع (SQL)'}
                  </button>

                  {exportedSql && (
                    <>
                      <button
                        type="button"
                        onClick={handleCopyExportSql}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white text-xs sm:text-sm font-extrabold cursor-pointer"
                      >
                        {sqlCopied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                        {sqlCopied ? 'تم نسخ كود SQL!' : 'نسخ كود SQL الكامل'}
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadExportSql}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-xs sm:text-sm font-bold cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        تحميل ملف .sql
                      </button>
                    </>
                  )}
                </div>
              </div>

              {sqlExportStats && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5">
                    <div className="text-lg font-extrabold text-[#0F172A] tabular-nums">{sqlExportStats.usersCount}</div>
                    <div className="text-xs text-slate-500 font-bold">مستخدمون</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5">
                    <div className="text-lg font-extrabold text-[#0F172A] tabular-nums">{sqlExportStats.worksCount}</div>
                    <div className="text-xs text-slate-500 font-bold">أعمال</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5">
                    <div className="text-lg font-extrabold text-[#0F172A] tabular-nums">{sqlExportStats.ordersCount}</div>
                    <div className="text-xs text-slate-500 font-bold">طلبات</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5">
                    <div className="text-lg font-extrabold text-[#0F172A] tabular-nums">{sqlExportStats.reviewsCount}</div>
                    <div className="text-xs text-slate-500 font-bold">تقييمات</div>
                  </div>
                </div>
              )}

              {sqlExportUrl && (
                <div className="text-xs text-slate-600 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span>المشروع المتصل حالياً:</span>
                  <span className="font-mono font-bold text-emerald-800" dir="ltr">{sqlExportUrl}</span>
                </div>
              )}

              {exportedSql && (
                <pre
                  dir="ltr"
                  className="p-4 rounded-xl bg-slate-950 text-emerald-300 text-xs font-mono overflow-x-auto max-h-96 border border-slate-800 leading-relaxed select-all"
                >
                  {exportedSql}
                </pre>
              )}
            </div>
          </div>
        )}

        {sharedModals}
      </div>
    );
  }

  // ==================== 2. TEACHER DASHBOARD (Amani Ai مثل المالك تماماً + الأساتذة الجدد بقسمهم فقط) ====================
  const demoWorksCount = (data?.works || []).filter((w) => w.is_demo).length;
  const allReviews = data?.reviews || [];

  const teacherTabs: { id: TeacherTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'نظرة عامة', icon: BookOpen },
    {
      id: 'female_requests',
      label:
        pendingFemaleRequests.length > 0
          ? `طلبات البنات - للإشراف (${pendingFemaleRequests.length} جديد)`
          : `طلبات البنات - للإشراف (${femaleRequests.length})`,
      icon: ShieldCheck,
    },
    { id: 'orders', label: `متابعة الطلبات (${totalOrdersAndRequestsCount})`, icon: ShoppingBag },
    {
      id: 'commissions',
      label: pendingCommissionsCount > 0 ? `نسب الموقع 10% (${pendingCommissionsCount})` : 'نسب الموقع 10%',
      icon: Wallet,
    },
    { id: 'students', label: `إدارة الطلاب (${data?.students.length ?? 0})`, icon: Users },
    ...(isLeadTeacher
      ? [{ id: 'teachers' as const, label: `إدارة الأساتذة (${data?.teachers.length ?? 0})`, icon: GraduationCap }]
      : []),
    { id: 'works', label: `إدارة الأعمال (${data?.works.length ?? 0})`, icon: Briefcase },
    { id: 'reviews', label: `التقييمات (${allReviews.length})`, icon: Star },
    { id: 'profile', label: 'حسابي', icon: UserIcon },
  ];

  const activeTeacherTab: TeacherTab =
    !isLeadTeacher && teacherTab === 'teachers' ? 'overview' : teacherTab;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-16 space-y-6">
      {/* Teacher Header */}
      <div className="bg-white rounded-3xl border-2 border-purple-500/80 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-500 via-purple-600 to-indigo-700 text-white flex items-center justify-center shadow-md shrink-0">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-bold text-[#7C3AED]">
              {isLeadTeacher
                ? 'لوحة الأستاذة المشرفة العامة · صلاحيات إشراف كاملة مثل المالك'
                : `لوحة الأستاذ / الأستاذة · قسم: ${deptScope || user.major}`}
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] mt-0.5">
              أهلاً أ/ {user.full_name}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              نطاق الإشراف:{' '}
              <span className="font-bold text-[#7C3AED]">
                {isLeadTeacher ? 'جميع الطلاب والطالبات في المنصة (كل الأقسام)' : deptScope || user.major}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isLeadTeacher && (
            <button
              type="button"
              onClick={() => {
                setTeacherTab('teachers');
                setShowAddTeacherForm(true);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4 shrink-0" />
              إضافة أستاذ جديد
            </button>
          )}
          {isLeadTeacher && demoWorksCount > 0 && (
            <button
              type="button"
              onClick={() => setShowDeleteDemoModal(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-extrabold shadow-md shadow-red-500/20 transition-all hover:scale-[1.02] active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              حذف كل الأعمال التجريبية
            </button>
          )}
        </div>
      </div>

      {/* Supervision Info Banner */}
      <div className="rounded-2xl border border-purple-200 bg-gradient-to-l from-purple-50 via-violet-50 to-indigo-50 px-5 py-4 flex items-start gap-3 shadow-xs">
        <div className="w-9 h-9 rounded-xl bg-purple-600 text-white flex items-center justify-center shrink-0 mt-0.5">
          <Info className="w-5 h-5" />
        </div>
        <p className="text-xs sm:text-sm font-bold text-[#0F172A] leading-relaxed pt-1">
          {isLeadTeacher
            ? 'أنتِ المشرفة العامة: لديكِ صلاحيات كاملة مثل المالك (طلبات البنات بضغطة زر، متابعة من اشتغل ومن ما اشتغل، صفحة نسب الموقع 10% كاملة، وإضافة أساتذة جدد لأي قسم).'
            : `أنت مخصص للإشراف على قسم «${deptScope || user.major}» فقط: ترى طلاب وأعمال وطلبات ونسب قسمك فقط ولا يمكن الاطلاع على أي قسم آخر.`}
        </p>
      </div>

      {pendingFemaleRequests.length > 0 && activeTeacherTab !== 'female_requests' && (
        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/90 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <Bell className="w-5 h-5 text-amber-600 shrink-0" />
            <span className="text-xs sm:text-sm font-extrabold text-[#0F172A]">
              إشعار فوري: يوجد {pendingFemaleRequests.length} طلب جديد لإحدى الطالبات بانتظار موافقتك!
            </span>
          </div>
          <button
            type="button"
            onClick={() => setTeacherTab('female_requests')}
            className="px-5 py-2 rounded-full bg-[#7C3AED] hover:bg-purple-700 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap self-start sm:self-center"
          >
            مراجعة طلبات البنات الآن
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-medium">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700 font-medium">
          {successMsg}
        </div>
      )}

      {/* Teacher Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {teacherTabs.map((t) => {
          const Icon = t.icon;
          const active = activeTeacherTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTeacherTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-gradient-to-l from-violet-500 via-purple-600 to-indigo-700 text-white shadow-md shadow-purple-500/25'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Teacher Tab 1: نظرة عامة */}
      {activeTeacherTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-gradient-to-br from-blue-50 to-white rounded-2xl border border-blue-200 p-5 flex items-center justify-between">
              <div>
                <div className="text-xs font-extrabold text-blue-800">الطلاب المسجلون اليوم</div>
                <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-1">
                  {data?.stats.studentsTodayCount ?? 0}
                </div>
              </div>
              <div className="w-11 h-11 rounded-xl bg-blue-100 text-[#2563EB] flex items-center justify-center">
                <UserPlus className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-gradient-to-br from-amber-50 to-white rounded-2xl border border-amber-200 p-5 flex items-center justify-between">
              <div>
                <div className="text-xs font-extrabold text-amber-800">الطلبات الجديدة</div>
                <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-1">
                  {data?.stats.newRequestsCount ?? 0}
                </div>
              </div>
              <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                <Bell className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-gradient-to-br from-emerald-50 to-white rounded-2xl border border-emerald-200 p-5 flex items-center justify-between">
              <div>
                <div className="text-xs font-extrabold text-emerald-800">الطلبات المنجزة / المقبولة</div>
                <div className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
                  {data?.stats.completedRequestsCount ?? 0}
                </div>
              </div>
              <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <CheckCircle className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-gradient-to-br from-red-50 to-white rounded-2xl border border-red-200 p-5 flex items-center justify-between">
              <div>
                <div className="text-xs font-extrabold text-red-800">الطلبات الملغية / المرفوضة</div>
                <div className="text-2xl font-extrabold text-red-600 tabular-nums mt-1">
                  {data?.stats.cancelledRequestsCount ?? 0}
                </div>
              </div>
              <div className="w-11 h-11 rounded-xl bg-red-100 text-red-600 flex items-center justify-center">
                <XCircle className="w-5 h-5" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-slate-500">الطلاب تحت الإشراف</div>
                <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-1">
                  {data?.stats.studentsCount ?? 0}
                </div>
              </div>
              <div className="w-11 h-11 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-slate-500">الأعمال المنشورة</div>
                <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-1">
                  {data?.stats.worksCount ?? 0}
                </div>
              </div>
              <div className="w-11 h-11 rounded-xl bg-purple-50 text-[#7C3AED] flex items-center justify-center">
                <Briefcase className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-slate-500">نسب الموقع بانتظار التأكيد</div>
                <div className="text-2xl font-extrabold text-[#F97316] tabular-nums mt-1">
                  {pendingCommissionsCount}
                </div>
              </div>
              <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Wallet className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-slate-500">التقييمات والتعليقات</div>
                <div className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
                  {allReviews.length}
                </div>
              </div>
              <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <MessageSquare className="w-5 h-5" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-[#0F172A]">أحدث الأعمال في نطاق إشرافك</h2>
                <button
                  type="button"
                  onClick={() => setTeacherTab('works')}
                  className="text-xs font-bold text-[#7C3AED] hover:underline cursor-pointer"
                >
                  عرض وإدارة الكل
                </button>
              </div>
              {data?.works.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">لا توجد أعمال منشورة بعد.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data?.works.slice(0, 5).map((w) => (
                    <div key={w.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <Link to={`/work/${w.id}`} className="text-sm font-bold text-[#0F172A] hover:text-[#7C3AED] truncate block">
                          {w.title}
                        </Link>
                        <div className="text-xs text-slate-500">{w.student_name} · {w.category}</div>
                      </div>
                      <span className="text-xs font-extrabold text-[#F97316] tabular-nums whitespace-nowrap">
                        {formatPriceYER(w.price)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-[#0F172A]">آخر حركة للطلبات (من اشتغل ومن ما اشتغل)</h2>
                <button
                  type="button"
                  onClick={() => setTeacherTab('orders')}
                  className="text-xs font-bold text-[#7C3AED] hover:underline cursor-pointer"
                >
                  عرض كل الطلبات
                </button>
              </div>
              {filteredUnifiedRequests.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">لا توجد طلبات مسجلة حتى الآن.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {filteredUnifiedRequests.slice(0, 5).map((item) => (
                    <div key={`${item.kind}-${item.id}`} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#0F172A] truncate">
                          {item.kind === 'order'
                            ? item.order.work_title
                            : item.kind === 'male_hire'
                            ? item.hire.work_type
                            : item.female.work_type}
                        </div>
                        <div className="text-xs text-slate-500">
                          {item.kind === 'order'
                            ? `الزبون: ${item.order.buyer_name}`
                            : item.kind === 'male_hire'
                            ? `${item.hire.company_name} -> ${item.hire.student_name}`
                            : `${item.female.company_name} -> ${item.female.student_alias}`}
                        </div>
                      </div>
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 whitespace-nowrap">
                        {item.statusLabel}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Teacher Tab: طلبات البنات - للإشراف */}
      {activeTeacherTab === 'female_requests' && femaleRequestsPanel}

      {/* Teacher Tab: متابعة الطلبات (من اشتغل ومن ما اشتغل) */}
      {activeTeacherTab === 'orders' && ordersWorkStatusPanel}

      {/* Teacher Tab: نسب الموقع */}
      {activeTeacherTab === 'commissions' && commissionsPanel}

      {/* Teacher Tab: إدارة الطلاب */}
      {activeTeacherTab === 'students' && studentsPanel}

      {/* Teacher Tab: إدارة الأساتذة (للمشرفة العامة Amani Ai فقط) */}
      {activeTeacherTab === 'teachers' && canManageTeachers && teachersPanel}

      {/* Teacher Tab: إدارة الأعمال */}
      {activeTeacherTab === 'works' && (
        <div className="space-y-4">
          {isLeadTeacher && demoWorksCount > 0 && (
            <div className="bg-red-50/80 border border-red-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs sm:text-sm font-bold text-red-800">
                يوجد حالياً {demoWorksCount} من الأعمال التجريبية — يمكنك حذفها كلها دفعة واحدة دون المساس بأعمال الطلاب الحقيقية.
              </div>
              <button
                type="button"
                onClick={() => setShowDeleteDemoModal(true)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold shadow-xs cursor-pointer whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                حذف كل الأعمال التجريبية
              </button>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            {data?.works.length === 0 ? (
              <div className="p-12 text-center text-sm text-slate-500">لا توجد أعمال منشورة حالياً.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
                    <tr>
                      <th className="px-5 py-3.5">عنوان العمل</th>
                      <th className="px-5 py-3.5">اسم الطالب</th>
                      <th className="px-5 py-3.5">القسم</th>
                      <th className="px-5 py-3.5">السعر</th>
                      <th className="px-5 py-3.5">التاريخ</th>
                      <th className="px-5 py-3.5">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data?.works.map((work) => (
                      <tr key={work.id} className="hover:bg-slate-50/60">
                        <td className="px-5 py-3.5 font-bold text-[#0F172A]">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link to={`/work/${work.id}`} className="inline-flex items-center gap-1.5 hover:text-[#7C3AED]">
                              {work.title}
                              <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                            </Link>
                            {work.is_demo && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-200">
                                تجريبي
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-slate-700">{work.student_name}</td>
                        <td className="px-5 py-3.5 text-[#7C3AED] font-bold">{work.category}</td>
                        <td className="px-5 py-3.5 font-bold text-[#F97316] tabular-nums whitespace-nowrap">
                          {formatPriceYER(work.price)}
                        </td>
                        <td className="px-5 py-3.5 text-slate-500 whitespace-nowrap">
                          {formatDateArabic(work.created_at)}
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditWorkModal(work)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-xs font-bold transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              تعديل
                            </button>
                            <button
                              type="button"
                              onClick={() => setWorkToDelete(work)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              حذف
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Teacher Tab: التقييمات */}
      {activeTeacherTab === 'reviews' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          {allReviews.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              لا توجد تقييمات أو تعليقات مسجلة في نطاقك حتى الآن.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {allReviews.map((rev) => (
                <div key={rev.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/50">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-[#0F172A]">{rev.reviewer_name}</span>
                      <StarRating rating={rev.rating} size="xs" />
                      <span className="text-xs text-slate-400">· {formatDateArabic(rev.created_at)}</span>
                    </div>
                    <div className="text-xs font-bold text-[#7C3AED]">
                      على العمل: {rev.work_title || rev.work_id}
                    </div>
                    {rev.comment && (
                      <p className="text-sm text-slate-700 leading-relaxed">{rev.comment}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setReviewToDelete(rev)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold transition-colors cursor-pointer shrink-0 self-start sm:self-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    حذف التقييم
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Teacher Tab: حسابي */}
      {activeTeacherTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <h2 className="text-lg font-extrabold text-[#0F172A]">بيانات حسابي</h2>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-[#0F172A] mb-1">الاسم الكامل</label>
                <input
                  type="text"
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#7C3AED]"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#0F172A] mb-1">القسم المعين</label>
                {isLeadTeacher ? (
                  <div className="w-full px-4 py-2.5 rounded-xl border border-purple-200 bg-purple-50 text-sm font-bold text-[#7C3AED]">
                    كل الأقسام (المشرفة العامة)
                  </div>
                ) : (
                  <div className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-slate-700">
                    {deptScope || profileMajor || user.major}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-bold text-[#0F172A] mb-1">رقم الهاتف</label>
                <input
                  type="tel"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  placeholder="77XXXXXXX"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:border-[#7C3AED]"
                />
              </div>

              <div className="text-xs text-slate-500 pt-1">
                تاريخ الانضمام: {formatDateArabic(user.created_at)}
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-l from-violet-500 via-purple-600 to-indigo-700 text-white text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                {savingProfile ? 'جاري الحفظ...' : 'حفظ التغييرات'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-[#0F172A]">ملفاتي المرفوعة</h2>
                <p className="text-xs text-slate-500">المستندات والملفات المرفوعة في حسابك</p>
              </div>
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5" />
                {uploadingFile ? 'جاري الرفع...' : 'رفع ملف'}
                <input
                  type="file"
                  accept=".pdf,.zip,.rar,.7z,.mp4,.webm,.mov,.doc,.docx,.xls,.xlsx,.ppt,.pptx,image/*"
                  onChange={handleTeacherFileUpload}
                  disabled={uploadingFile}
                  className="sr-only"
                />
              </label>
            </div>

            {myFiles.length === 0 ? (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-8 text-center text-sm text-slate-500">
                لا توجد ملفات مرفوعة في ملفك حالياً.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {myFiles.map((file) => (
                  <div key={file.path} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#0F172A] truncate" dir="ltr">
                        {file.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {formatBytes(file.size)} · {formatDateArabic(file.created_at)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={file.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        download
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-100 text-xs font-bold text-[#0F172A] hover:bg-slate-200"
                      >
                        <Download className="w-3.5 h-3.5" />
                        تحميل
                      </a>
                      <button
                        type="button"
                        onClick={() => handleDeleteTeacherFile(file.path)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-red-50 text-xs font-bold text-red-600 hover:bg-red-100 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        حذف
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {sharedModals}
    </div>
  );
}
