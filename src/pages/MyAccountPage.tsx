import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Trash2,
  Plus,
  FolderOpen,
  ShoppingBag,
  Pencil,
  X,
  User as UserIcon,
  Save,
  GraduationCap,
  ShieldCheck,
  Briefcase,
  Camera,
  MessageCircle,
  ExternalLink,
  Bell,
  Check,
  XCircle,
  Settings,
  LayoutDashboard,
  Wallet,
  Upload,
  AlertTriangle,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import type {
  AvatarStyle,
  CommissionRecord,
  FemaleHireRequest,
  MaleHireRequest,
  Order,
  OrderStatus,
  TalentSpecialty,
  WalletType,
  Work,
} from '../types';
import { apiFetch, uploadFileToStorage, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import {
  ADMIN_WHATSAPP_NUMBER,
  ALL_WORK_CATEGORIES,
  CUSTOM_CATEGORY_SENTINEL,
  formatCommissionNoticeText,
  formatDateArabic,
  formatDateTimeArabic,
  formatPaymentCountdownLabel,
  formatPriceYER,
  formatWhatsAppUrl,
  getWalletLabel,
  normalizeCategoryName,
  ORDER_STATUSES,
  TALENT_SPECIALTIES,
  WALLET_OPTIONS,
} from '../lib/constants';
import { StarRating } from '../components/StarRating';
import { StudentAvatar } from '../components/StudentAvatar';

interface StudentStats {
  avg_rating: number;
  reviews_count: number;
  works_count: number;
  orders_count: number;
  completed_orders_count: number;
}

type StudentTab = 'overview' | 'works' | 'requests' | 'settings';

function resolveStudentTabFromParam(param: string | null): StudentTab {
  if (param === 'works') return 'works';
  if (param === 'orders' || param === 'hire' || param === 'requests') return 'requests';
  if (param === 'settings') return 'settings';
  return 'overview';
}

export function MyAccountPage() {
  const { user, loading: authLoading, refreshUser, refreshNotifications, notificationsVersion } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<StudentTab>(() => resolveStudentTabFromParam(searchParams.get('tab')));

  const [works, setWorks] = useState<Work[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [femaleRequests, setFemaleRequests] = useState<FemaleHireRequest[]>([]);
  const [maleHireRequests, setMaleHireRequests] = useState<MaleHireRequest[]>([]);
  const [commissions, setCommissions] = useState<CommissionRecord[]>([]);
  const [uploadingCommissionId, setUploadingCommissionId] = useState<string | null>(null);
  const [respondingReqId, setRespondingReqId] = useState<string | null>(null);
  const [studentStats, setStudentStats] = useState<StudentStats>({
    avg_rating: 0,
    reviews_count: 0,
    works_count: 0,
    orders_count: 0,
    completed_orders_count: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Account & Talent Profile states
  const [accountName, setAccountName] = useState('');
  const [accountPhone, setAccountPhone] = useState('');
  const [aliasName, setAliasName] = useState('');
  const [specialty, setSpecialty] = useState<TalentSpecialty>('مصمم');
  const [skillsText, setSkillsText] = useState('');
  const [avatarStyle, setAvatarStyle] = useState<AvatarStyle>('hijab');
  const [bio, setBio] = useState('');
  const [walletJaib, setWalletJaib] = useState('');
  const [walletFloosak, setWalletFloosak] = useState('');
  const [walletOnecash, setWalletOnecash] = useState('');
  const [walletKuraimi, setWalletKuraimi] = useState('');
  const [primaryWallet, setPrimaryWallet] = useState<WalletType | ''>('');
  const [savingAccount, setSavingAccount] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Edit Work Modal State (Student only)
  const [editingWork, setEditingWork] = useState<Work | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editCustomCategory, setEditCustomCategory] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editFileUrl, setEditFileUrl] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const userId = user?.id ?? '';
  const userRole = user?.role ?? '';
  const isStudent = userRole === 'student';
  const isFemaleStudent = isStudent && user?.gender === 'female';

  const loadedUserIdRef = useRef<string | null>(null);
  const lastNotifVersionRef = useRef<number>(notificationsVersion);
  const syncedOverduePauseRef = useRef<boolean>(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (user) {
      setAccountName(user.full_name || '');
      setAccountPhone(user.phone || '');
      setAliasName(user.alias_name || '');
      setSpecialty(user.specialty || 'مصمم');
      setSkillsText(Array.isArray(user.skills) ? user.skills.join('، ') : '');
      setAvatarStyle(user.avatar_style === 'initial' ? 'initial' : 'hijab');
      setBio(user.bio || '');
      setWalletJaib(user.wallet_jaib || '');
      setWalletFloosak(user.wallet_floosak || '');
      setWalletOnecash(user.wallet_onecash || '');
      setWalletKuraimi(user.wallet_kuraimi || '');
      setPrimaryWallet(user.primary_wallet || '');
    }
  }, [user]);

  const loadStudentData = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!userId || userRole !== 'student') {
        setLoading(false);
        return;
      }
      const isInitialForUser = loadedUserIdRef.current !== userId;
      if (!opts?.silent && isInitialForUser) {
        setLoading(true);
      }
      if (!opts?.silent) {
        setError('');
      }
      try {
        const [worksRes, ordersRes, femaleRes, maleRes, commRes] = await Promise.allSettled([
          apiFetch<{ works: Work[]; stats?: StudentStats }>('/api/my-works'),
          apiFetch<{ orders: Order[] }>('/api/my-orders'),
          apiFetch<{ requests: FemaleHireRequest[] }>('/api/my-female-requests'),
          apiFetch<{ requests: MaleHireRequest[] }>('/api/my-hire-requests'),
          apiFetch<{ commissions: CommissionRecord[] }>('/api/my-commissions'),
        ]);

        if (worksRes.status === 'fulfilled') {
          const nextWorks = Array.isArray(worksRes.value?.works) ? worksRes.value.works : [];
          setWorks(nextWorks);
          if (worksRes.value?.stats) {
            setStudentStats(worksRes.value.stats);
          } else {
            setStudentStats({
              avg_rating: 0,
              reviews_count: 0,
              works_count: nextWorks.length,
              orders_count: 0,
              completed_orders_count: 0,
            });
          }
        } else if (isInitialForUser) {
          setWorks([]);
          setStudentStats({
            avg_rating: 0,
            reviews_count: 0,
            works_count: 0,
            orders_count: 0,
            completed_orders_count: 0,
          });
        }

        if (ordersRes.status === 'fulfilled') {
          setOrders(Array.isArray(ordersRes.value?.orders) ? ordersRes.value.orders : []);
        } else if (isInitialForUser) {
          setOrders([]);
        }

        if (femaleRes.status === 'fulfilled') {
          setFemaleRequests(Array.isArray(femaleRes.value?.requests) ? femaleRes.value.requests : []);
        } else if (isInitialForUser) {
          setFemaleRequests([]);
        }

        if (maleRes.status === 'fulfilled') {
          setMaleHireRequests(Array.isArray(maleRes.value?.requests) ? maleRes.value.requests : []);
        } else if (isInitialForUser) {
          setMaleHireRequests([]);
        }

        if (commRes.status === 'fulfilled') {
          setCommissions(Array.isArray(commRes.value?.commissions) ? commRes.value.commissions : []);
        } else if (isInitialForUser) {
          setCommissions([]);
        }

        loadedUserIdRef.current = userId;
      } finally {
        setLoading(false);
      }
    },
    [userId, userRole]
  );

  useEffect(() => {
    if (userId && userRole === 'student') {
      if (loadedUserIdRef.current !== userId) {
        loadStudentData();
      } else {
        setLoading(false);
      }
    } else if (!authLoading) {
      loadedUserIdRef.current = null;
      setLoading(false);
    }
  }, [userId, userRole, authLoading, loadStudentData]);

  // Instant silent refresh whenever a NEW live SSE notification event arrives (strictly loop-safe)
  useEffect(() => {
    if (!userId || userRole !== 'student') return;
    if (notificationsVersion <= 0 || notificationsVersion === lastNotifVersionRef.current) {
      return;
    }
    lastNotifVersionRef.current = notificationsVersion;
    loadStudentData({ silent: true });
    refreshUser();
  }, [notificationsVersion, userId, userRole, loadStudentData, refreshUser]);

  useEffect(() => {
    setActiveTab(resolveStudentTabFromParam(searchParams.get('tab')));
  }, [searchParams]);

  const hasOverdueUnpaidCommission =
    isStudent &&
    commissions.some((c) => {
      if (c.status !== 'pending' || Boolean(c.receipt_url)) return false;
      const dueMs = c.due_at ? new Date(c.due_at).getTime() : NaN;
      return Number.isFinite(dueMs) && nowMs >= dueMs;
    });
  const isAccountPaused = Boolean(user?.commission_paused) || hasOverdueUnpaidCommission;

  useEffect(() => {
    if (isStudent && hasOverdueUnpaidCommission && !user?.commission_paused && !syncedOverduePauseRef.current) {
      syncedOverduePauseRef.current = true;
      refreshUser().catch(() => {});
    }
  }, [isStudent, hasOverdueUnpaidCommission, user?.commission_paused, refreshUser]);

  const switchTab = (tab: StudentTab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const handleRespondFemaleRequest = async (reqId: string, decision: 'accept' | 'decline') => {
    setError('');
    setSuccessMsg('');
    setRespondingReqId(reqId);
    try {
      const res = await apiFetch<{ request: FemaleHireRequest; commission?: CommissionRecord | null }>(
        `/api/my-female-requests/${reqId}/respond`,
        {
          method: 'PATCH',
          body: JSON.stringify({ decision }),
        }
      );
      setFemaleRequests((prev) => prev.map((r) => (r.id === reqId ? res.request : r)));
      if (res.commission) {
        const createdComm = res.commission;
        setCommissions((prev) => [createdComm, ...prev.filter((c) => c.id !== createdComm.id)]);
      }
      await refreshNotifications();
      setSuccessMsg(
        decision === 'accept'
          ? res.commission
            ? formatCommissionNoticeText(res.commission.order_price, res.commission.commission_amount)
            : 'تم قبول الطلب بنجاح! يمكنكِ الآن التواصل أو التنسيق وفق التفاصيل الظاهرة.'
          : 'تم إرسال اعتذاركِ عن الطلب بأمان.'
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر إرسال ردكِ على الطلب.');
    } finally {
      setRespondingReqId(null);
    }
  };

  const handleRespondMaleHireRequest = async (reqId: string, decision: 'accept' | 'decline') => {
    setError('');
    setSuccessMsg('');
    setRespondingReqId(reqId);
    try {
      const res = await apiFetch<{ request: MaleHireRequest; commission?: CommissionRecord | null }>(
        `/api/my-hire-requests/${reqId}/respond`,
        {
          method: 'PATCH',
          body: JSON.stringify({ decision }),
        }
      );
      setMaleHireRequests((prev) => prev.map((r) => (r.id === reqId ? res.request : r)));
      if (res.commission) {
        const createdComm = res.commission;
        setCommissions((prev) => [createdComm, ...prev.filter((c) => c.id !== createdComm.id)]);
      }
      await refreshNotifications();
      setSuccessMsg(
        decision === 'accept'
          ? res.commission
            ? formatCommissionNoticeText(res.commission.order_price, res.commission.commission_amount)
            : 'تم قبول الطلب! أصبح رقمك ظاهراً للشركة ويمكنك التواصل معها عبر واتساب.'
          : 'تم إرسال اعتذارك عن الطلب.'
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر حفظ ردك على الطلب.');
    } finally {
      setRespondingReqId(null);
    }
  };

  const handleUploadCommissionReceipt = async (commissionId: string, file: File) => {
    setError('');
    setSuccessMsg('');
    setUploadingCommissionId(commissionId);
    try {
      const uploaded = await uploadFileToStorage(file);
      const res = await apiFetch<{ commission: CommissionRecord }>(`/api/my-commissions/${commissionId}/receipt`, {
        method: 'POST',
        body: JSON.stringify({ receipt_url: uploaded.url }),
      });
      setCommissions((prev) => prev.map((c) => (c.id === commissionId ? res.commission : c)));
      await refreshNotifications();
      setSuccessMsg('تم رفع صورة التحويل بنجاح! سيقوم المالك بمراجعتها وتأكيد الدفع قريباً.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر رفع صورة التحويل.');
    } finally {
      setUploadingCommissionId(null);
    }
  };

  const openEditModal = (w: Work) => {
    setEditingWork(w);
    setEditTitle(w.title);
    setEditCategory(w.category || '');
    setEditCustomCategory('');
    setEditPrice(String(w.price));
    setEditDesc(w.description);
    setEditImageUrl(w.image_url || '');
    setEditFileUrl(w.file_url || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWork) return;
    const finalCategory =
      editCategory === CUSTOM_CATEGORY_SENTINEL
        ? normalizeCategoryName(editCustomCategory)
        : normalizeCategoryName(editCategory);
    if (!finalCategory) {
      setError('يرجى اختيار القسم أو كتابة اسم الفئة.');
      return;
    }
    setSavingEdit(true);
    setError('');
    try {
      const res = await apiFetch<{ work: Work }>(`/api/works/${editingWork.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editTitle,
          category: finalCategory,
          price: Number(editPrice),
          description: editDesc,
          image_url: editImageUrl,
          file_url: editFileUrl,
        }),
      });
      setWorks((prev) => prev.map((item) => (item.id === editingWork.id ? res.work : item)));
      setEditingWork(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تعديل العمل.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteWork = async (id: string) => {
    setError('');
    try {
      await apiFetch(`/api/works/${id}`, { method: 'DELETE' });
      setWorks((prev) => prev.filter((w) => w.id !== id));
      setStudentStats((prev) => ({ ...prev, works_count: Math.max(0, prev.works_count - 1) }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر حذف العمل.');
    }
  };

  const handleOrderStatus = async (orderId: string, status: OrderStatus) => {
    setError('');
    setSuccessMsg('');
    try {
      const res = await apiFetch<{ order: Order }>(`/api/my-orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      try {
        const commRes = await apiFetch<{ commissions: CommissionRecord[] }>('/api/my-commissions');
        setCommissions(Array.isArray(commRes.commissions) ? commRes.commissions : []);
      } catch {
        // Non-blocking fallback if commission list refresh fails
      }
      await refreshNotifications();
      setSuccessMsg(`تم تحديث حالة الطلب إلى: ${status}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحديث حالة الطلب.');
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isFemaleStudent) return; // Strictly blocked for female students
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setSuccessMsg('');
    setUploadingAvatar(true);
    try {
      const uploaded = await uploadFileToStorage(file);
      await apiFetch('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ avatar_url: uploaded.url }),
      });
      await refreshUser();
      setSuccessMsg('تم تحديث صورتك الشخصية بنجاح.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر رفع الصورة.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleClearMaleAvatar = async () => {
    if (isFemaleStudent) return;
    setError('');
    setSuccessMsg('');
    setUploadingAvatar(true);
    try {
      await apiFetch('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ avatar_url: '' }),
      });
      await refreshUser();
      setSuccessMsg('تم التحويل إلى عرض الأيقونة بدلاً من الصورة الشخصية.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر إزالة الصورة.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveStudentTalentProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSavingAccount(true);
    try {
      const walletValues: Record<WalletType, string> = {
        jaib: walletJaib.trim(),
        floosak: walletFloosak.trim(),
        onecash: walletOnecash.trim(),
        kuraimi: walletKuraimi.trim(),
      };
      if (primaryWallet && !walletValues[primaryWallet]) {
        setError(`يرجى إدخال رقم ${getWalletLabel(primaryWallet)} أولاً قبل اختيارها كمحفظة أساسية.`);
        setSavingAccount(false);
        return;
      }

      await apiFetch('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({
          specialty,
          skills: skillsText,
          bio,
          wallet_jaib: walletJaib.trim(),
          wallet_floosak: walletFloosak.trim(),
          wallet_onecash: walletOnecash.trim(),
          wallet_kuraimi: walletKuraimi.trim(),
          primary_wallet: primaryWallet,
          ...(isFemaleStudent
            ? {
                alias_name: aliasName,
                avatar_style: avatarStyle,
                phone: '',
                avatar_url: '',
              }
            : {
                phone: accountPhone,
              }),
        }),
      });
      await refreshUser();
      setSuccessMsg('تم حفظ بيانات الملف والمحافظ بنجاح.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر حفظ التعديلات.');
    } finally {
      setSavingAccount(false);
    }
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSavingAccount(true);
    try {
      await apiFetch('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({
          full_name: accountName,
          phone: accountPhone,
        }),
      });
      await refreshUser();
      setSuccessMsg('تم تحديث بيانات الحساب بنجاح.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر حفظ بيانات الحساب.');
    } finally {
      setSavingAccount(false);
    }
  };

  if (authLoading) {
    return <div className="max-w-5xl mx-auto px-4 py-16 text-center text-slate-600">جاري التحميل...</div>;
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-extrabold text-[#0F172A]">يرجى تسجيل الدخول أولاً</h1>
        <Link
          to="/login-student"
          className="inline-block px-6 py-3 rounded-full bg-gradient-to-l from-[#2563EB] to-[#7C3AED] text-white text-sm font-bold"
        >
          دخول الطالب / الطالبة
        </Link>
      </div>
    );
  }

  // ==================== NON-STUDENT ACCOUNT VIEW ====================
  if (!isStudent) {
    const roleLabel = user.role === 'owner' ? 'مالك المعهد' : 'أستاذة';

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-16 space-y-6">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex items-center gap-4 border-b border-slate-100 pb-5">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white flex items-center justify-center shadow-md shrink-0">
              <UserIcon className="w-7 h-7" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#7C3AED]">حسابي وملفي</div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] mt-0.5">
                بيانات الحساب
              </h1>
            </div>
          </div>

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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-1">
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#7C3AED]" />
                <span>الصفة</span>
              </div>
              <div className="text-sm font-extrabold text-[#0F172A]">{roleLabel}</div>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-1">
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 text-[#7C3AED]" />
                <span>القسم / التخصص</span>
              </div>
              <div className="text-sm font-extrabold text-[#0F172A]">{user.major || '—'}</div>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-1">
              <div className="text-xs text-slate-500">اسم المستخدم</div>
              <div className="text-sm font-bold text-[#0F172A]" dir="ltr">
                {user.username}
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-1">
              <div className="text-xs text-slate-500">تاريخ الإنشاء</div>
              <div className="text-sm font-bold text-[#0F172A]">{formatDateArabic(user.created_at)}</div>
            </div>
          </div>

          <form onSubmit={handleSaveAccount} className="space-y-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-sm font-bold text-[#0F172A] mb-1.5">الاسم الكامل</label>
              <input
                type="text"
                required
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#0F172A] mb-1.5">رقم الهاتف</label>
              <input
                type="tel"
                value={accountPhone}
                onChange={(e) => setAccountPhone(e.target.value)}
                placeholder="77XXXXXXX"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            <button
              type="submit"
              disabled={savingAccount}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white text-sm font-bold cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {savingAccount ? 'جاري الحفظ...' : 'حفظ بيانات الحساب'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ==================== STUDENT / FEMALE TALENT DASHBOARD ====================
  const pendingStudentFemaleAlerts = femaleRequests.filter((r) => r.status === 'teacher_approved');
  const pendingMaleHireAlerts = maleHireRequests.filter((r) => r.status === 'جديد');
  const newServiceOrdersCount = orders.filter((o) => o.status === 'جديد').length;
  const unpaidCommissionsCount = commissions.filter((c) => c.status === 'pending').length;
  const redBellCount = isFemaleStudent
    ? pendingStudentFemaleAlerts.length + newServiceOrdersCount + unpaidCommissionsCount
    : pendingMaleHireAlerts.length + newServiceOrdersCount + unpaidCommissionsCount;
  const totalRequestsCount = isFemaleStudent
    ? femaleRequests.length + orders.length
    : maleHireRequests.length + orders.length;

  const findCommissionForSource = (sourceType: CommissionRecord['source_type'], sourceId: string) =>
    commissions.find((c) => c.source_type === sourceType && c.source_id === sourceId);

  const renderInlineCommissionCard = (comm: CommissionRecord | undefined) => {
    if (!comm) return null;
    const isConfirmed = comm.status === 'confirmed';
    const isUploaded = comm.status === 'receipt_uploaded';
    const countdown = formatPaymentCountdownLabel(comm.due_at, nowMs);
    const isOverdue = countdown.expired && comm.status === 'pending' && !comm.receipt_url;

    return (
      <div
        className={`rounded-2xl border p-4 space-y-3 ${
          isConfirmed
            ? 'bg-emerald-50/70 border-emerald-200'
            : isOverdue
            ? 'bg-red-50 border-red-300'
            : 'bg-amber-50/80 border-amber-300'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[#0F172A]">
              <Wallet className={`w-4 h-4 ${isConfirmed ? 'text-emerald-600' : isOverdue ? 'text-red-600' : 'text-amber-700'}`} />
              <span>نسبة الموقع (10%): {formatPriceYER(comm.commission_amount)}</span>
            </div>
            <div className="text-[11px] font-bold text-slate-600 tabular-nums">
              تاريخ الطلب: {formatDateTimeArabic(comm.created_at)}
            </div>
          </div>

          {isConfirmed ? (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              تم تأكيد الدفع من الإدارة
            </span>
          ) : isUploaded ? (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-sky-100 text-sky-900 text-xs font-extrabold">
              <Clock className="w-3.5 h-3.5" />
              تم رفع صورة التحويل · بانتظار تأكيد الإدارة
            </span>
          ) : isOverdue ? (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-red-600 text-white text-xs font-extrabold">
              <AlertTriangle className="w-3.5 h-3.5" />
              موقوف مؤقتاً · انتهت مهلة الدفع، تواصل مع الإدارة
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              {countdown.label}
            </span>
          )}
        </div>

        {!isConfirmed && (
          <p className="text-xs sm:text-sm font-bold text-slate-800 leading-relaxed">
            {isOverdue
              ? 'انتهت مهلة الدفع، تواصل مع الإدارة — تم إيقاف حسابك مؤقتاً لحين تحويل نسبة الموقع (10%) ورفع صورة التحويل.'
              : formatCommissionNoticeText(comm.order_price, comm.commission_amount)}
          </p>
        )}

        {comm.receipt_url && (
          <div className="flex flex-wrap items-center gap-3 bg-white/90 rounded-xl border border-slate-200 p-2.5">
            <img
              src={comm.receipt_url}
              alt="صورة تحويل نسبة الموقع"
              className="w-16 h-16 rounded-lg object-cover border border-slate-200 shrink-0"
            />
            <div className="text-xs space-y-1">
              <div className="font-bold text-[#0F172A]">صورة التحويل المرفوعة</div>
              <a
                href={comm.receipt_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-bold text-[#2563EB] hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                عرض الصورة بالحجم الكامل
              </a>
            </div>
          </div>
        )}

        {!isConfirmed && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer shadow-xs">
              <Upload className="w-3.5 h-3.5" />
              <span>
                {uploadingCommissionId === comm.id
                  ? 'جاري رفع صورة التحويل...'
                  : comm.receipt_url
                  ? 'تحديث صورة التحويل'
                  : 'رفع صورة التحويل'}
              </span>
              <input
                type="file"
                accept="image/*"
                disabled={uploadingCommissionId === comm.id}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) handleUploadCommissionReceipt(comm.id, file);
                }}
                className="sr-only"
              />
            </label>
            <span className="text-[11px] text-slate-500">
              رقم الإدارة (جيب): <strong dir="ltr">774907728</strong>
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-16 space-y-6">
      {/* Strictly ONLY 4 Internal Workspace Tabs: لوحتي - أعمالي - طلباتي - الإعدادات */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto">
        <button
          type="button"
          onClick={() => switchTab('overview')}
          className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'overview'
              ? 'bg-gradient-to-l from-[#2563EB] to-[#7C3AED] text-white shadow-sm'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <LayoutDashboard className="w-4 h-4" />
          <span>لوحتي</span>
        </button>

        <button
          type="button"
          onClick={() => switchTab('works')}
          className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'works'
              ? 'bg-[#0F172A] text-white shadow-sm'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <FolderOpen className="w-4 h-4" />
          <span className="tabular-nums">أعمالي ({works.length})</span>
        </button>

        <button
          type="button"
          onClick={() => switchTab('requests')}
          className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'requests'
              ? 'bg-[#7C3AED] text-white shadow-sm'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <Bell className={`w-4 h-4 ${redBellCount > 0 ? 'text-red-500 fill-red-500' : ''}`} />
          <span className="tabular-nums">طلباتي ({totalRequestsCount})</span>
          {redBellCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full bg-red-600 text-white text-[11px] font-extrabold tabular-nums">
              {redBellCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => switchTab('settings')}
          className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'settings'
              ? 'bg-[#0F172A] text-white shadow-sm'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>الإعدادات</span>
        </button>
      </div>

      {isAccountPaused && (
        <div
          role="alert"
          className="rounded-2xl border-2 border-red-500 bg-red-50 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-red-600 text-white text-[11px] font-extrabold">
                  موقوف مؤقتاً
                </span>
                <span className="text-sm font-extrabold text-red-900">
                  انتهت مهلة الدفع، تواصل مع الإدارة
                </span>
              </div>
              <p className="text-xs text-red-800 leading-relaxed">
                أعمالك وبطاقتك مخفية مؤقتاً لعدم رفع صورة تحويل نسبة الموقع (10%) خلال 24 ساعة. حول النسبة عبر محفظة جيب إلى رقم الإدارة{' '}
                <strong dir="ltr">{ADMIN_WHATSAPP_NUMBER}</strong> ثم ارفع صورة التحويل في نفس الطلب أو تواصل مع الإدارة لإعادة تفعيل الحساب.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-center shrink-0">
            <a
              href={formatWhatsAppUrl(ADMIN_WHATSAPP_NUMBER)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              تواصل مع الإدارة
            </a>
            {activeTab !== 'requests' && (
              <button
                type="button"
                onClick={() => switchTab('requests')}
                className="px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
              >
                رفع صورة التحويل الآن
              </button>
            )}
          </div>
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

      {loading ? (
        <div className="py-12 text-center text-slate-500 text-sm">جاري تحميل بياناتك...</div>
      ) : activeTab === 'overview' ? (
        <div className="space-y-6">
          {/* Red Bell Alert Banner for incoming approved female requests OR incoming male company requests */}
          {redBellCount > 0 && (
            <div className="rounded-2xl border-2 border-red-500 bg-red-50/90 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-full bg-red-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Bell className="w-5 h-5 fill-white" />
                </span>
                <span className="text-xs sm:text-sm font-extrabold text-[#0F172A]">
                  {isFemaleStudent
                    ? `لديكِ ${redBellCount} إشعار/طلب جديد! يرجى الدخول إلى «طلباتي» للمتابعة والرد.`
                    : `لديك ${redBellCount} طلب جديد! افتح «طلباتي» لقبول طلبات التوظيف أو متابعة الطلبات.`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => switchTab('requests')}
                className="px-5 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap self-start sm:self-center shadow-xs"
              >
                فتح طلباتي ({redBellCount})
              </button>
            </div>
          )}

          {/* Dashboard Summary Card */}
          <div className="bg-white rounded-3xl border-2 border-[#2563EB]/60 p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="flex items-center gap-4">
                <StudentAvatar
                  name={isFemaleStudent ? (aliasName || user.alias_name || user.full_name) : user.full_name}
                  gender={user.gender}
                  avatarUrl={user.avatar_url}
                  avatarStyle={avatarStyle}
                  size="lg"
                />

                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-[#2563EB]">
                    {isFemaleStudent ? 'لوحة الطالبة · حساب محمي بخصوصية كاملة' : 'لوحة الطالب'}
                  </div>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
                    أهلاً {user.full_name}
                  </h1>
                  <div className="text-xs sm:text-sm text-slate-600 flex flex-wrap items-center gap-2">
                    <span>
                      القسم: <strong className="text-[#7C3AED]">{user.major}</strong>
                    </span>
                    {isFemaleStudent && (
                      <>
                        <span>·</span>
                        <span>
                          الاسم الظاهر للعامة: <strong className="text-[#2563EB]">{aliasName || user.alias_name}</strong>
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <Link
                to="/add-work"
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-gradient-to-l from-[#2563EB] to-[#7C3AED] hover:brightness-105 text-white font-extrabold text-sm sm:text-base shadow-md transition-transform hover:scale-105 active:scale-95 whitespace-nowrap shrink-0"
              >
                <Plus className="w-5 h-5" />
                <span>أضف عملي</span>
              </Link>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
              <div className="rounded-2xl bg-amber-50/70 border border-amber-200/80 p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-slate-500">تقييمك العام</div>
                  <div className="flex items-center gap-2 mt-1">
                    <StarRating rating={studentStats.avg_rating} size="sm" />
                    <span className="text-lg font-extrabold text-[#0F172A] tabular-nums">
                      {studentStats.avg_rating > 0 ? studentStats.avg_rating.toFixed(1) : '0.0'}
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums">({studentStats.reviews_count})</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => switchTab('requests')}
                className="rounded-2xl bg-purple-50/70 border border-purple-200/80 p-4 flex items-center justify-between text-right hover:border-[#7C3AED] transition-colors cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-slate-500">طلباتي الواردة</div>
                  <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-0.5">
                    {totalRequestsCount}
                  </div>
                </div>
                <ShoppingBag className="w-6 h-6 text-[#7C3AED]" />
              </button>

              <button
                type="button"
                onClick={() => switchTab('works')}
                className="rounded-2xl bg-sky-50/70 border border-sky-200/80 p-4 flex items-center justify-between text-right hover:border-[#2563EB] transition-colors cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-slate-500">عدد أعمالك</div>
                  <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-0.5">
                    {works.length}
                  </div>
                </div>
                <Briefcase className="w-6 h-6 text-[#2563EB]" />
              </button>
            </div>
          </div>
        </div>
      ) : activeTab === 'settings' ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center gap-4 pb-5 border-b border-slate-100">
            <div className="relative shrink-0">
              <StudentAvatar
                name={isFemaleStudent ? (aliasName || user.alias_name || user.full_name) : user.full_name}
                gender={user.gender}
                avatarUrl={user.avatar_url}
                avatarStyle={avatarStyle}
                size="lg"
              />
              {/* Camera personal photo upload ONLY shown for male students */}
              {!isFemaleStudent && (
                <label
                  title="تغيير الصورة الشخصية"
                  className="absolute -bottom-1.5 -left-1.5 w-7 h-7 rounded-full bg-[#0F172A] text-white flex items-center justify-center cursor-pointer shadow-md hover:bg-[#7C3AED] transition-colors"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    disabled={uploadingAvatar}
                    className="sr-only"
                  />
                </label>
              )}
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#0F172A]">إعدادات ملف الموهبة في GTI-Market</h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                عدّل تخصصك ومهاراتك ووسائل الظهور في بطاقة المواهب والخدمات
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveStudentTalentProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">التخصص في مواهب GTI</label>
                <select
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value as TalentSpecialty)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold focus:outline-none focus:border-[#7C3AED]"
                >
                  {TALENT_SPECIALTIES.map((sp) => (
                    <option key={sp} value={sp}>
                      {sp}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">المهارات (افصل بفاصلة)</label>
                <input
                  type="text"
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  placeholder="مثال: فوتوشوب، تصميم، مونتاج"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#7C3AED]"
                />
              </div>

              {isFemaleStudent ? (
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">الاسم المستعار للعرض العام</label>
                  <input
                    type="text"
                    value={aliasName}
                    onChange={(e) => setAliasName(e.target.value)}
                    placeholder="مثال: سارة. A"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#7C3AED]"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">رقم الواتساب للعملاء</label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={accountPhone}
                    onChange={(e) => setAccountPhone(e.target.value)}
                    placeholder="77XXXXXXX"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-right focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              )}
            </div>

            {!isFemaleStudent && (
              <div className="flex flex-wrap items-center justify-between gap-3 bg-sky-50/70 border border-sky-200 rounded-xl px-4 py-2.5 text-xs">
                <span className="text-slate-600 font-medium">
                  يمكنك وضع صورتك الشخصية أو الاكتفاء بأيقونة، ورقمك لا يظهر لطلبات التوظيف إلا بعد موافقتك.
                </span>
                {user.avatar_url && (
                  <button
                    type="button"
                    onClick={handleClearMaleAvatar}
                    disabled={uploadingAvatar}
                    className="px-3 py-1 rounded-full bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 font-bold cursor-pointer whitespace-nowrap"
                  >
                    استخدام أيقونة بدل الصورة
                  </button>
                )}
              </div>
            )}

            {isFemaleStudent && (
              <div className="flex flex-wrap items-center gap-3 bg-purple-50/70 border border-purple-200 rounded-xl px-4 py-2.5 text-xs">
                <span className="font-bold text-[#7C3AED]">شكل الأيقونة العامة:</span>
                <button
                  type="button"
                  onClick={() => setAvatarStyle('hijab')}
                  className={`px-3 py-1 rounded-full font-bold cursor-pointer ${
                    avatarStyle === 'hijab' ? 'bg-[#7C3AED] text-white' : 'bg-white text-slate-700 border border-slate-200'
                  }`}
                >
                  أيقونة بنت محجبة
                </button>
                <button
                  type="button"
                  onClick={() => setAvatarStyle('initial')}
                  className={`px-3 py-1 rounded-full font-bold cursor-pointer ${
                    avatarStyle === 'initial' ? 'bg-[#7C3AED] text-white' : 'bg-white text-slate-700 border border-slate-200'
                  }`}
                >
                  أول حرف من الاسم
                </button>
                <span className="text-slate-500">لا يتم عرض صورتكِ أو رقمكِ للعامة مطلقاً.</span>
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-[#2563EB]" />
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-[#0F172A]">
                      محافظ استلام الدفع (4 خانات تعبأ مرة واحدة)
                    </h3>
                    <p className="text-xs text-slate-600">
                      أدخل أرقام محافظك واختر محفظة واحدة أساسية فقط؛ الزبون يشوف فقط رقم المحفظة الأساسية المختارة ويدفع سعر الطلب كاملاً لحسابك مباشرة.
                    </p>
                  </div>
                </div>
                {primaryWallet && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold self-start">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    الأساسية: {getWalletLabel(primaryWallet)}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {WALLET_OPTIONS.map((w) => {
                  const val =
                    w.key === 'jaib'
                      ? walletJaib
                      : w.key === 'floosak'
                      ? walletFloosak
                      : w.key === 'onecash'
                      ? walletOnecash
                      : walletKuraimi;
                  const setVal =
                    w.key === 'jaib'
                      ? setWalletJaib
                      : w.key === 'floosak'
                      ? setWalletFloosak
                      : w.key === 'onecash'
                      ? setWalletOnecash
                      : setWalletKuraimi;
                  const isPrimary = primaryWallet === w.key;

                  return (
                    <div
                      key={w.key}
                      className={`rounded-xl border p-3 bg-white space-y-2 transition-colors ${
                        isPrimary ? 'border-[#2563EB] ring-2 ring-[#2563EB]/15' : 'border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-extrabold text-[#0F172A]">{w.label}</label>
                        <button
                          type="button"
                          onClick={() => setPrimaryWallet(isPrimary ? '' : w.key)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold cursor-pointer transition-colors ${
                            isPrimary
                              ? 'bg-[#2563EB] text-white'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {isPrimary ? 'المحفظة الأساسية ✓' : 'تعيين كأساسية'}
                        </button>
                      </div>
                      <input
                        type="text"
                        dir="ltr"
                        value={val}
                        onChange={(e) => setVal(e.target.value)}
                        placeholder={w.placeholder}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-right tabular-nums focus:outline-none focus:border-[#2563EB]"
                      />
                    </div>
                  );
                })}
              </div>

              {isFemaleStudent && (
                <p className="text-[11px] text-[#7C3AED] font-bold">
                  تنبيه الخصوصية: لا يتم نشر أي رقم محفظة خاص بالطالبات للعامة؛ جميع تعاملات الطالبات تمر بأمان عبر الإدارة.
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              <input
                type="text"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="نبذة مختصرة عن خبراتك ونوع الخدمات التي تقدمها..."
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#7C3AED]"
              />
              <button
                type="submit"
                disabled={savingAccount}
                className="inline-flex items-center justify-center gap-1.5 px-6 py-2.5 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                {savingAccount ? 'جاري الحفظ...' : 'حفظ ملف الموهبة والمحافظ'}
              </button>
            </div>
          </form>
        </div>
      ) : activeTab === 'works' ? (
        works.length === 0 ? (
          <div className="bg-slate-50 rounded-2xl border border-slate-200 p-12 text-center space-y-4">
            <h3 className="text-lg font-bold text-[#0F172A]">لم تنشر أي عمل بعد</h3>
            <p className="text-sm text-slate-600">ابدأ بإضافة أول مشروع أو خدمة من قسم {user.major}.</p>
            <Link
              to="/add-work"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-l from-[#2563EB] to-[#7C3AED] text-white text-sm font-extrabold shadow-md"
            >
              <Plus className="w-4 h-4" />
              أضف عملي
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {works.map((w) => (
              <div
                key={w.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4 shadow-sm"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-bold text-[#7C3AED]">{w.category}</span>
                    <span>{formatDateArabic(w.created_at)}</span>
                  </div>
                  <Link
                    to={`/work/${w.id}`}
                    className="block text-lg font-bold text-[#0F172A] hover:text-[#7C3AED]"
                  >
                    {w.title}
                  </Link>
                  <p className="text-sm text-slate-600 line-clamp-2">{w.description}</p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="font-extrabold text-[#2563EB] tabular-nums">
                    {formatPriceYER(w.price)}
                  </span>
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/work/${w.id}`}
                      className="px-3 py-1.5 rounded-full bg-slate-100 text-xs font-bold text-[#0F172A] hover:bg-slate-200"
                    >
                      عرض
                    </Link>
                    <button
                      type="button"
                      onClick={() => openEditModal(w)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-sky-50 text-xs font-bold text-sky-700 hover:bg-sky-100 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      تعديل
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteWork(w.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-red-50 text-xs font-bold text-red-600 hover:bg-red-100 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      حذف
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : isFemaleStudent ? (
        <div className="space-y-8">
          <div className="space-y-4">
            <div className="rounded-2xl bg-purple-50/70 border border-purple-200 p-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
              تصل إلى هنا فقط الطلبات التي راجعتها الأستاذة المشرفة ووافقت عليها. يمكنكِ اختيار{' '}
              <strong className="text-emerald-700">&laquo;أقبل&raquo;</strong> أو{' '}
              <strong className="text-red-600">&laquo;أعتذر&raquo;</strong>، ولا يظهر رقم تواصل الشركة إلا بعد موافقتكِ.
            </div>

            {femaleRequests.length === 0 ? (
              <div className="bg-slate-50 rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-600">
                لا توجد طلبات موافق عليها من الأستاذة حالياً.
              </div>
            ) : (
              femaleRequests.map((req) => {
                const companyWa = req.company_phone
                  ? formatWhatsAppUrl(req.company_phone, req.work_type)
                  : '';
                return (
                  <div
                    key={req.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-extrabold text-[#0F172A]">{req.company_name}</h3>
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                              req.status === 'teacher_approved'
                                ? 'bg-red-100 text-red-800'
                                : req.status === 'student_accepted'
                                ? 'bg-emerald-100 text-emerald-900'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {req.status === 'teacher_approved'
                              ? 'وافقت الأستاذة · بانتظار قراركِ'
                              : req.status === 'student_accepted'
                              ? 'تم القبول من قبلكِ'
                              : 'تم الاعتذار عن الطلب'}
                          </span>
                        </div>
                        <div className="text-xs sm:text-sm text-slate-700">
                          <strong>العمل المطلوب:</strong> {req.work_type}
                        </div>
                        <div className="text-xs sm:text-sm text-slate-700">
                          <strong>الميزانية:</strong> {req.budget}
                          {req.teacher_reviewed_by && (
                            <span className="text-slate-500 mr-4">
                              · اعتماد الإشراف: {req.teacher_reviewed_by}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-xs text-slate-400 whitespace-nowrap">
                        {formatDateArabic(req.created_at)}
                      </div>
                    </div>

                    {req.status === 'teacher_approved' && (
                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          disabled={respondingReqId === req.id}
                          onClick={() => handleRespondFemaleRequest(req.id, 'accept')}
                          className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold shadow-xs cursor-pointer disabled:opacity-60"
                        >
                          <Check className="w-4 h-4" />
                          <span>أقبل</span>
                        </button>
                        <button
                          type="button"
                          disabled={respondingReqId === req.id}
                          onClick={() => handleRespondFemaleRequest(req.id, 'decline')}
                          className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs sm:text-sm font-extrabold cursor-pointer disabled:opacity-60"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>أعتذر</span>
                        </button>
                      </div>
                    )}

                    {req.status === 'student_accepted' && req.company_phone && (
                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-emerald-50/70 rounded-xl p-3">
                        <div className="text-xs sm:text-sm font-bold text-emerald-900">
                          رقم تواصل الشركة: <span dir="ltr">{req.company_phone}</span>
                        </div>
                        {companyWa && (
                          <a
                            href={companyWa}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            تواصل مع الشركة عبر واتساب
                          </a>
                        )}
                      </div>
                    )}

                    {req.status === 'student_accepted' &&
                      renderInlineCommissionCard(findCommissionForSource('female_request', req.id))}
                  </div>
                );
              })
            )}
          </div>

          {orders.length > 0 && (
            <div className="space-y-4 pt-4 border-t border-slate-200">
              <h2 className="text-lg font-extrabold text-[#0F172A] flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#7C3AED]" />
                <span>طلبات الخدمات على أعمالي ({orders.length})</span>
              </h2>
              <div className="space-y-4">
                {orders.map((order) => (
                  <div
                    key={order.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h3 className="text-base font-extrabold text-[#0F172A]">{order.work_title}</h3>
                        <div className="text-xs text-slate-500 mt-1">
                          الزبون: <strong className="text-[#0F172A]">{order.buyer_name}</strong>
                          {' · '}
                          العنوان: <strong className="text-[#0F172A]">{order.buyer_address || 'صنعاء'}</strong>
                          {' · '}
                          <span>{formatDateArabic(order.created_at)}</span>
                        </div>
                        {order.message && (
                          <p className="text-xs text-slate-600 mt-1.5 bg-slate-50 rounded-lg px-3 py-2">
                            ملاحظة: {order.message}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-500 ml-1">تغيير الحالة:</span>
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
                            {st}
                          </button>
                        );
                      })}
                    </div>

                    {renderInlineCommissionCard(findCommissionForSource('order', order.id))}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {/* Male Student: Direct Company Hire Requests with Accept/Decline */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#0F172A] flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-[#2563EB]" />
                <span>طلبات التوظيف من الشركات ({maleHireRequests.length})</span>
              </h2>
            </div>

            {maleHireRequests.length === 0 ? (
              <div className="bg-slate-50 rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-600">
                لم تصلك طلبات توظيف من الشركات حتى الآن.
              </div>
            ) : (
              <div className="space-y-4">
                {maleHireRequests.map((req) => {
                  const isNew = req.status === 'جديد';
                  const isAccepted = req.status === 'مقبول';
                  const companyWa = isAccepted && req.company_phone
                    ? formatWhatsAppUrl(req.company_phone, req.work_type)
                    : '';
                  return (
                    <div
                      key={req.id}
                      className={`bg-white rounded-2xl border p-5 shadow-xs space-y-3 ${
                        isNew ? 'border-red-300 bg-red-50/20' : 'border-slate-200'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-extrabold text-[#0F172A]">{req.company_name}</h3>
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                              isNew
                                ? 'bg-red-100 text-red-700'
                                : isAccepted
                                ? 'bg-emerald-100 text-emerald-900'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {isNew
                              ? 'طلب توظيف جديد · بانتظار قرارك'
                              : isAccepted
                              ? 'مقبول · رقمك ظاهر للشركة'
                              : 'تم الاعتذار عن الطلب'}
                          </span>
                        </div>
                        <span className="text-xs text-slate-400">{formatDateArabic(req.created_at)}</span>
                      </div>

                      <p className="text-sm text-slate-700">{req.work_type}</p>

                      <div className="text-xs text-slate-600">
                        الميزانية المقترحة: <strong className="text-[#2563EB]">{req.budget}</strong>
                      </div>

                      {isNew && (
                        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            disabled={respondingReqId === req.id}
                            onClick={() => handleRespondMaleHireRequest(req.id, 'accept')}
                            className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold shadow-xs cursor-pointer disabled:opacity-60"
                          >
                            <Check className="w-4 h-4" />
                            <span>أقبل</span>
                          </button>
                          <button
                            type="button"
                            disabled={respondingReqId === req.id}
                            onClick={() => handleRespondMaleHireRequest(req.id, 'decline')}
                            className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs sm:text-sm font-extrabold cursor-pointer disabled:opacity-60"
                          >
                            <XCircle className="w-4 h-4" />
                            <span>أعتذر</span>
                          </button>
                        </div>
                      )}

                      {isAccepted && req.company_phone && (
                        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-emerald-50/70 rounded-xl p-3">
                          <div className="text-xs sm:text-sm font-bold text-emerald-900">
                            رقم تواصل الشركة: <span dir="ltr">{req.company_phone}</span>
                          </div>
                          {companyWa && (
                            <a
                              href={companyWa}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              واتساب الشركة
                            </a>
                          )}
                        </div>
                      )}

                      {isAccepted && renderInlineCommissionCard(findCommissionForSource('hire_request', req.id))}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Male Student: Incoming Service Orders on Works */}
          <div className="space-y-4 pt-4 border-t border-slate-200">
            <h2 className="text-lg font-extrabold text-[#0F172A] flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-[#7C3AED]" />
              <span>طلبات الخدمات على أعمالي ({orders.length})</span>
            </h2>

            {orders.length === 0 ? (
              <div className="bg-slate-50 rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-600">
                لم تصلك أي طلبات خدمات على أعمالك حتى الآن.
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((order) => {
                  const buyerWa = formatWhatsAppUrl(order.buyer_phone, order.work_title);
                  return (
                    <div
                      key={order.id}
                      className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-base font-extrabold text-[#0F172A]">{order.work_title}</h3>
                            <Link
                              to={`/order/${order.id}`}
                              className="inline-flex items-center gap-1 text-xs font-bold text-[#7C3AED] hover:underline"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              صفحة الطلب
                            </Link>
                          </div>
                          <div className="text-xs text-slate-500 mt-1">
                            الزبون: <strong className="text-[#0F172A]">{order.buyer_name}</strong>
                            {' · '}
                            العنوان: <strong className="text-[#0F172A]">{order.buyer_address || 'صنعاء'}</strong>
                            {' · '}
                            <span>{formatDateArabic(order.created_at)}</span>
                          </div>
                          {order.message && (
                            <p className="text-xs text-slate-600 mt-1.5 bg-slate-50 rounded-lg px-3 py-2">
                              ملاحظة: {order.message}
                            </p>
                          )}
                        </div>

                        {buyerWa && (
                          <a
                            href={buyerWa}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 self-start"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            واتساب الزبون ({order.buyer_phone})
                          </a>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-500 ml-1">تغيير الحالة:</span>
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
                              {st}
                            </button>
                          );
                        })}
                      </div>

                      {renderInlineCommissionCard(findCommissionForSource('order', order.id))}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Edit Work Modal */}
      {editingWork && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/60 backdrop-blur-xs">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-[#0F172A]">تعديل العمل</h3>
              <button
                type="button"
                onClick={() => setEditingWork(null)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
              <div className="space-y-2">
                <label className="block text-sm font-bold text-[#0F172A] mb-1">القسم / الفئة</label>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium focus:outline-none focus:border-[#7C3AED]"
                >
                  {Array.from(
                    new Set(
                      [
                        editingWork.category,
                        ...ALL_WORK_CATEGORIES,
                      ]
                        .map(normalizeCategoryName)
                        .filter(Boolean)
                    )
                  ).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                  <option value={CUSTOM_CATEGORY_SENTINEL}>فئة أخرى (اكتب الفئة)</option>
                </select>
                {editCategory === CUSTOM_CATEGORY_SENTINEL && (
                  <input
                    type="text"
                    required
                    value={editCustomCategory}
                    onChange={(e) => setEditCustomCategory(e.target.value)}
                    placeholder="اكتب اسم الفئة المخصصة..."
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#7C3AED]"
                  />
                )}
              </div>

              <div>
                <label className="block text-sm font-bold text-[#0F172A] mb-1">اسم العمل</label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#7C3AED]"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#0F172A] mb-1">السعر (ر.ي)</label>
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
                <label className="block text-sm font-bold text-[#0F172A] mb-1">وصف العمل</label>
                <textarea
                  required
                  rows={4}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#7C3AED] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingWork(null)}
                  className="px-4 py-2 rounded-full text-sm font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-6 py-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
                >
                  {savingEdit ? 'جاري الحفظ...' : 'حفظ التعديلات'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
