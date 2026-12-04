import type { Category, OrderStatus, TalentSpecialty, WalletType } from '../types';

export const CATEGORIES: Category[] = [
  'برمجة المواقع والتطبيقات',
  'الذكاء الاصطناعي وتحليل البيانات',
  'الشبكات وأمن المعلومات',
  'الاتصالات والألياف البصرية',
  'التصميم الجرافيكي والمونتاج',
  'التصميم الهندسي - AutoCAD و 3D',
  'صيانة وبرمجة الهواتف الذكية',
  'المحاسبة والأنظمة المصرفية',
  'السكرتارية وإدارة المكاتب',
  'مهارات الحاسوب ICDL',
];

export const TALENT_SPECIALTIES: TalentSpecialty[] = [
  'مصمم',
  'مسوق',
  'مبرمج',
  'محاسب',
  'مصور',
  'كاتب بحوث',
];

export const ALL_WORK_CATEGORIES: string[] = [
  ...CATEGORIES,
  ...TALENT_SPECIALTIES,
];

export const TEACHER_DEPARTMENTS: string[] = [
  ...CATEGORIES,
  'التسويق',
];

export const FEMALE_DIRECT_CONTACT_WARNING =
  'ممنوع التواصل المباشر مع البنات خارج الإدارة، أي مخالفة يتم حظر الحساب نهائياً';

export function normalizeCategoryName(raw: string): string {
  return (raw || '').replace(/\s+/g, ' ').trim();
}

export const ADMIN_WHATSAPP_NUMBER = '774907728';
export const PLATFORM_COMMISSION_RATE = 10;
export const PLATFORM_COMMISSION_JAIB_NUMBER = '774907728';

export const WALLET_OPTIONS: ReadonlyArray<{
  key: WalletType;
  label: string;
  placeholder: string;
}> = [
  { key: 'jaib', label: 'محفظة جيب', placeholder: 'رقم حساب جيب' },
  { key: 'floosak', label: 'محفظة فلوسك', placeholder: 'رقم حساب فلوسك' },
  { key: 'onecash', label: 'محفظة ون كاش', placeholder: 'رقم حساب ون كاش' },
  { key: 'kuraimi', label: 'الكريمي (حساب / جوال)', placeholder: 'رقم حساب الكريمي' },
];

export function getWalletLabel(type?: string): string {
  const found = WALLET_OPTIONS.find((w) => w.key === type);
  return found ? found.label : '';
}

export function formatCommissionNoticeText(orderPrice: number, commissionAmount: number): string {
  const priceStr = new Intl.NumberFormat('en-US').format(Math.round(orderPrice));
  const commStr = new Intl.NumberFormat('en-US').format(Math.round(commissionAmount));
  return `وافقت على طلب بـ ${priceStr}، عليك نسبة موقع 10% = ${commStr}، حولها الآن عبر محفظة جيب إلى رقم الإدارة ${PLATFORM_COMMISSION_JAIB_NUMBER}، معك 24 ساعة، ثم ارفع صورة التحويل في نفس الطلب`;
}

export const ORDER_STATUSES: OrderStatus[] = ['جديد', 'قيد التنفيذ', 'تم التسليم', 'ملغي'];

export const WORK_SORT_OPTIONS = [
  { value: 'newest', label: 'الأحدث' },
  { value: 'cheapest', label: 'الأرخص' },
  { value: 'expensive', label: 'الأغلى' },
  { value: 'top_rated', label: 'الأعلى تقييماً' },
] as const;

export const HERO_SPLIT_IMAGE = '/src/assets/images/hero_gti_split_talents_1796178021646.jpg';
export const SERVICE_POST_DESIGN_IMAGE = '/src/assets/images/service_social_post_design_1796178022058.jpg';
export const SERVICE_VIDEO_MONTAGE_IMAGE = '/src/assets/images/service_video_montage_1796178022418.jpg';

export const CATEGORY_FALLBACK_IMAGES: Record<string, string> = {
  'برمجة المواقع والتطبيقات': '/src/assets/images/work_programming_app_1796167262126.jpg',
  'الذكاء الاصطناعي وتحليل البيانات': '/src/assets/images/work_ai_analytics_1796174445746.jpg',
  'الشبكات وأمن المعلومات': '/src/assets/images/work_telecom_network_1796167261384.jpg',
  'الاتصالات والألياف البصرية': '/src/assets/images/work_fiber_optics_1796174445173.jpg',
  'التصميم الجرافيكي والمونتاج': '/src/assets/images/work_graphic_design_1796167263250.jpg',
  'التصميم الهندسي - AutoCAD و 3D': '/src/assets/images/work_autocad_design_1796174446793.jpg',
  'صيانة وبرمجة الهواتف الذكية': '/src/assets/images/work_phone_repair_1796174445541.jpg',
  'المحاسبة والأنظمة المصرفية': '/src/assets/images/work_accounting_ledger_1796167262137.jpg',
  'السكرتارية وإدارة المكاتب': '/src/assets/images/work_office_admin_1796174447198.jpg',
  'مهارات الحاسوب ICDL': '/src/assets/images/work_icdl_course_1796174447890.jpg',
  'مصمم': '/src/assets/images/work_graphic_design_1796167263250.jpg',
  'مسوق': '/src/assets/images/service_social_post_design_1796178022058.jpg',
  'مبرمج': '/src/assets/images/work_programming_app_1796167262126.jpg',
  'محاسب': '/src/assets/images/work_accounting_ledger_1796167262137.jpg',
  'مصور': '/src/assets/images/service_video_montage_1796178022418.jpg',
  'كاتب بحوث': '/src/assets/images/work_office_admin_1796174447198.jpg',
};

export function getCategoryFallbackImage(category: string): string {
  const clean = normalizeCategoryName(category);
  return (
    CATEGORY_FALLBACK_IMAGES[clean] ||
    '/src/assets/images/hero_gti_showcase_1796167263139.jpg'
  );
}

export function inferSpecialtyFromMajor(major: string): TalentSpecialty {
  const m = (major || '').toLowerCase();
  if (m.includes('برمجة') || m.includes('ذكاء') || m.includes('شبكات') || m.includes('اتصالات') || m.includes('هواتف')) {
    return 'مبرمج';
  }
  if (m.includes('محاسبة') || m.includes('مصرف')) {
    return 'محاسب';
  }
  if (m.includes('بحوث') || m.includes('بحث')) {
    return 'كاتب بحوث';
  }
  if (m.includes('سكرتارية') || m.includes('حاسوب') || m.includes('icdl')) {
    return 'مسوق';
  }
  if (m.includes('مونتاج') || m.includes('تصوير')) {
    return 'مصور';
  }
  return 'مصمم';
}

export function formatPriceYER(price: number): string {
  return `${new Intl.NumberFormat('ar-YE').format(Number(price) || 0)} ر.ي`;
}

export function formatDateArabic(dateStr: string): string {
  if (!dateStr) return '';
  try {
    return new Intl.DateTimeFormat('ar-YE', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(dateStr));
  } catch {
    return '';
  }
}

export function formatDateTimeArabic(dateStr: string): string {
  if (!dateStr) return '';
  try {
    return new Intl.DateTimeFormat('ar-YE', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(dateStr));
  } catch {
    return '';
  }
}

export function formatPaymentCountdownLabel(
  dueAt: string,
  nowMs: number = Date.now()
): { expired: boolean; label: string; remainingMs: number } {
  const dueMs = dueAt ? new Date(dueAt).getTime() : NaN;
  if (!Number.isFinite(dueMs)) {
    return { expired: false, label: 'متبقي 24 ساعة للدفع', remainingMs: 24 * 60 * 60 * 1000 };
  }
  const remainingMs = Math.max(0, dueMs - nowMs);
  if (remainingMs <= 0) {
    return { expired: true, label: 'انتهت مهلة الدفع', remainingMs: 0 };
  }
  const totalMinutes = Math.ceil(remainingMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours >= 24) {
    return { expired: false, label: 'متبقي 24 ساعة للدفع', remainingMs };
  }
  if (hours > 0 && mins === 0) {
    return { expired: false, label: `متبقي ${hours} ساعة للدفع`, remainingMs };
  }
  if (hours > 0) {
    return { expired: false, label: `متبقي ${hours} س و ${mins} د للدفع`, remainingMs };
  }
  return { expired: false, label: `متبقي ${Math.max(1, mins)} دقيقة للدفع`, remainingMs };
}

export function normalizeYemenWhatsAppPhone(phone: string): string {
  const digits = (phone || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  let normalized = digits;
  if (normalized.startsWith('00')) {
    normalized = normalized.slice(2);
  } else if (normalized.startsWith('7') && normalized.length === 9) {
    normalized = `967${normalized}`;
  } else if (normalized.startsWith('07') && normalized.length === 10) {
    normalized = `967${normalized.slice(1)}`;
  }
  return normalized;
}

export function formatWhatsAppUrl(phone: string, workTitle?: string): string {
  const normalized = normalizeYemenWhatsAppPhone(phone);
  if (!normalized) return '';
  const text = workTitle
    ? `مرحباً، أستفسر عن خدمة "${workTitle}" في منصة GTI-Market`
    : 'مرحباً، أتواصل معك عبر منصة GTI-Market';
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export function formatAdminFemaleRequestWhatsAppUrl(params: {
  companyName: string;
  studentAlias: string;
  studentSpecialty: string;
  workType: string;
  budget: string;
  companyPhone: string;
  requestKind?: 'service' | 'hire';
}): string {
  const normalized = normalizeYemenWhatsAppPhone(ADMIN_WHATSAPP_NUMBER);
  const isService = params.requestKind === 'service';
  const lines = isService
    ? [
        'طلب خدمة واحدة لطالبة عبر الإدارة - GTI-Market',
        `الموهوبة المطلوبة: ${params.studentAlias} (${params.studentSpecialty})`,
        `اسم العميل: ${params.companyName}`,
        `المطلوب: ${params.workType}`,
        `الميزانية: ${params.budget}`,
        `رقم العميل: ${params.companyPhone}`,
      ]
    : [
        'طلب توظيف طالبة عبر الإدارة - GTI-Market',
        `الموهوبة المطلوبة: ${params.studentAlias} (${params.studentSpecialty})`,
        `اسم الشركة: ${params.companyName}`,
        `نوع الوظيفة: ${params.workType}`,
        `الراتب: ${params.budget}`,
        `رقم الشركة: ${params.companyPhone}`,
      ];
  return `https://wa.me/${normalized}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  const units = ['بايت', 'ك.ب', 'م.ب', 'ج.ب'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, idx);
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}
