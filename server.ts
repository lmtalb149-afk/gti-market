import express, { type Request, type Response, type NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import multer from 'multer';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const SUPABASE_URL = (process.env.SUPABASE_URL || '').trim();
const SUPABASE_KEY = (
  process.env.SUPABASE_ANON_KEY ||
  process.env.SUPABASE_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  ''
).trim();
const SESSION_SECRET = (process.env.SESSION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');
const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);
const COOKIE_NAME = 'gti_session';

const CATEGORIES = [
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
] as const;
const TALENT_SPECIALTIES = ['مصمم', 'مسوق', 'مبرمج', 'محاسب', 'مصور', 'كاتب بحوث'] as const;
type TalentSpecialty = (typeof TALENT_SPECIALTIES)[number];
type Gender = 'male' | 'female';
type AvatarStyle = 'hijab' | 'initial';
type WalletType = 'jaib' | 'floosak' | 'onecash' | 'kuraimi';
type CommissionStatus = 'pending' | 'receipt_uploaded' | 'confirmed';
type FemaleRequestStatus =
  | 'pending_teacher'
  | 'teacher_approved'
  | 'teacher_rejected'
  | 'student_accepted'
  | 'student_declined';

const WALLET_TYPES: readonly WalletType[] = ['jaib', 'floosak', 'onecash', 'kuraimi'];
const WALLET_LABELS: Record<WalletType, string> = {
  jaib: 'محفظة جيب',
  floosak: 'محفظة فلوسك',
  onecash: 'محفظة ون كاش',
  kuraimi: 'الكريمي (حساب / جوال)',
};
const PLATFORM_COMMISSION_RATE = 10;
const PLATFORM_COMMISSION_JAIB_NUMBER = '774907728';
const COMMISSION_DEADLINE_MS = 24 * 60 * 60 * 1000;

const ROLES = ['student', 'teacher', 'owner'] as const;
const ORDER_STATUSES = ['جديد', 'قيد التنفيذ', 'تم التسليم', 'ملغي'] as const;
const META_BUCKET = 'gti-files';
const REVIEWS_META_PATH = '_meta/reviews.json';
const AVATARS_META_PATH = '_meta/avatars.json';
const DEMO_WORKS_META_PATH = '_meta/demo_works_v2.json';
const DEMO_ORDERS_META_PATH = '_meta/demo_orders.json';
const STUDENT_PROFILES_META_PATH = '_meta/student_profiles.json';
const FEMALE_REQUESTS_META_PATH = '_meta/female_requests.json';
const MALE_HIRE_REQUESTS_META_PATH = '_meta/hire_requests.json';
const LEGACY_STUDENT_MAP_PATH = '_meta/legacy_student_map.json';
const WORK_CATEGORIES_META_PATH = '_meta/work_categories.json';
const NOTIFICATION_READS_META_PATH = '_meta/notification_reads.json';
const COMMISSIONS_META_PATH = '_meta/commissions.json';
const TEACHER_PROFILES_META_PATH = '_meta/teacher_profiles.json';
const ADMIN_WHATSAPP_DIGITS = '967774907728';

function isDeliveredStatus(status?: string): boolean {
  return status === 'تم التسليم' || status === 'مكتمل';
}

const supabase = createClient(
  isSupabaseConfigured ? SUPABASE_URL : 'https://placeholder.invalid',
  isSupabaseConfigured ? SUPABASE_KEY : 'placeholder-anon-key',
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  }
);

interface SessionPayload {
  id: string;
  username: string;
  role: 'student' | 'teacher' | 'owner';
  exp: number;
}

interface SafeUser {
  id: string;
  username: string;
  full_name: string;
  last_name?: string;
  phone: string;
  major: string;
  avatar_url?: string;
  role: 'student' | 'teacher' | 'owner';
  is_banned: boolean;
  created_at: string;
  gender?: Gender;
  alias_name?: string;
  specialty?: TalentSpecialty;
  skills?: string[];
  avatar_style?: AvatarStyle;
  bio?: string;
  wallet_jaib?: string;
  wallet_floosak?: string;
  wallet_onecash?: string;
  wallet_kuraimi?: string;
  primary_wallet?: WalletType | '';
  commission_paused?: boolean;
}

interface StudentProfileExtra {
  gender: Gender;
  alias_name: string;
  specialty: TalentSpecialty;
  skills: string[];
  avatar_style: AvatarStyle;
  bio: string;
  wallet_jaib?: string;
  wallet_floosak?: string;
  wallet_onecash?: string;
  wallet_kuraimi?: string;
  primary_wallet?: WalletType | '';
  commission_paused?: boolean;
}

interface TeacherProfileExtra {
  specialty: string;
  is_department_teacher?: boolean;
}

interface FemaleHireRequest {
  id: string;
  student_id: string;
  student_alias: string;
  student_real_name?: string;
  student_specialty: string;
  company_name: string;
  work_type: string;
  budget: string;
  company_phone: string;
  status: FemaleRequestStatus;
  teacher_reviewed_by?: string;
  teacher_reviewed_at?: string;
  student_responded_at?: string;
  created_at: string;
}

interface MaleHireRequest {
  id: string;
  student_id: string;
  student_name: string;
  student_phone: string;
  student_specialty: string;
  company_name: string;
  work_type: string;
  budget: string;
  company_phone: string;
  status: 'جديد' | 'تم التواصل' | 'مقبول' | 'معتذر';
  created_at: string;
}

interface ReviewRecord {
  id: string;
  work_id: string;
  order_id: string;
  student_id: string;
  reviewer_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

interface CommissionRecord {
  id: string;
  student_id: string;
  student_name: string;
  student_gender: Gender;
  source_type: 'hire_request' | 'female_request' | 'order';
  source_id: string;
  request_title: string;
  order_price: number;
  commission_rate: number;
  commission_amount: number;
  status: CommissionStatus;
  receipt_url: string;
  receipt_uploaded_at?: string;
  due_at: string;
  second_warning_at?: string;
  auto_suspended_at?: string;
  confirmed_at?: string;
  confirmed_by?: string;
  created_at: string;
}

type NotificationCategory = 'طلب جديد' | 'قبول' | 'رفض' | 'رسالة من الإدارة';

interface NotificationItem {
  id: string;
  category: NotificationCategory;
  title: string;
  description: string;
  created_at: string;
  targetPath: string;
  isUnread: boolean;
}

interface NotificationSubscriber {
  userId: string;
  role: 'student' | 'teacher' | 'owner';
  res: Response;
}

interface AuthenticatedRequest extends Request {
  user?: SafeUser;
}

const notificationSubscribers = new Set<NotificationSubscriber>();
let notificationReadsCache: Record<string, string[]> | null = null;

function broadcastNotification(target: {
  userIds?: string[];
  roles?: Array<'student' | 'teacher' | 'owner'>;
  type?: string;
}) {
  const userSet = new Set((target.userIds || []).filter(Boolean));
  const roleSet = new Set(target.roles || []);
  const payload = JSON.stringify({
    type: target.type || 'refresh',
    ts: Date.now(),
  });
  const chunk = `data: ${payload}\n\n`;

  for (const sub of notificationSubscribers) {
    const matchesUser = userSet.size > 0 && userSet.has(sub.userId);
    const matchesRole = roleSet.size > 0 && roleSet.has(sub.role);
    if (!matchesUser && !matchesRole) continue;
    try {
      sub.res.write(chunk);
    } catch {
      notificationSubscribers.delete(sub);
    }
  }
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  if (!salt || !hashHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const storedBuf = Buffer.from(hashHex, 'hex');
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
  } catch {
    return false;
  }
}

function signToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!decoded.id || !decoded.role || !decoded.exp || Date.now() > decoded.exp) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function setSessionCookie(res: Response, token: string) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

function clearSessionCookie(res: Response) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
  });
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === 'PGRST205' ||
    error.code === '42P01' ||
    (error.message?.includes('Could not find the table') ?? false)
  );
}

function getSetupSql(): string {
  try {
    const sqlPath = path.resolve(process.cwd(), 'supabase_setup.sql');
    return fs.readFileSync(sqlPath, 'utf8');
  } catch {
    return '';
  }
}

function isSafeHttpUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function verifyMutationOrigin(req: Request): boolean {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return true;
  }
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return true;
  }
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      return originHost === host;
    } catch {
      return false;
    }
  }
  return false;
}

const ADDRESS_PREFIX = '[العنوان في صنعاء: ';

function packAddressIntoMessage(address: string, message: string): string {
  const cleanAddr = address.trim();
  const cleanMsg = message.trim();
  if (!cleanAddr) return cleanMsg;
  return cleanMsg ? `${ADDRESS_PREFIX}${cleanAddr}]\n${cleanMsg}` : `${ADDRESS_PREFIX}${cleanAddr}]`;
}

function normalizeOrderRow<T extends { buyer_address?: string; message?: string }>(row: T): T & { buyer_address: string; message: string } {
  const rawAddress = typeof row.buyer_address === 'string' ? row.buyer_address.trim() : '';
  const rawMessage = typeof row.message === 'string' ? row.message : '';
  if (rawAddress) {
    return { ...row, buyer_address: rawAddress, message: rawMessage };
  }
  if (rawMessage.startsWith(ADDRESS_PREFIX)) {
    const closeIdx = rawMessage.indexOf(']');
    if (closeIdx !== -1) {
      const extractedAddr = rawMessage.slice(ADDRESS_PREFIX.length, closeIdx).trim();
      const restMsg = rawMessage.slice(closeIdx + 1).trim();
      return { ...row, buyer_address: extractedAddr, message: restMsg };
    }
  }
  return { ...row, buyer_address: '', message: rawMessage };
}

async function readStorageJson<T>(storagePath: string, fallback: T): Promise<T> {
  try {
    const { data, error } = await supabase.storage.from(META_BUCKET).download(storagePath);
    if (error || !data) return fallback;
    const text = await data.text();
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

async function writeStorageJson<T>(storagePath: string, payload: T): Promise<boolean> {
  try {
    const body = Buffer.from(JSON.stringify(payload), 'utf8');
    const { error } = await supabase.storage.from(META_BUCKET).upload(storagePath, body, {
      contentType: 'application/json',
      upsert: true,
    });
    return !error;
  } catch {
    return false;
  }
}

async function getAvatarMap(): Promise<Record<string, string>> {
  return readStorageJson<Record<string, string>>(AVATARS_META_PATH, {});
}

async function saveAvatarToMap(userId: string, avatarUrl: string): Promise<void> {
  const current = await getAvatarMap();
  current[userId] = avatarUrl;
  await writeStorageJson(AVATARS_META_PATH, current);
}

async function getNotificationReadsMap(): Promise<Record<string, string[]>> {
  if (notificationReadsCache) return notificationReadsCache;
  const loaded = await readStorageJson<Record<string, string[]>>(NOTIFICATION_READS_META_PATH, {});
  notificationReadsCache = loaded && typeof loaded === 'object' ? loaded : {};
  return notificationReadsCache;
}

async function markUserNotificationsRead(userId: string, idsToMark: string[]): Promise<string[]> {
  if (!userId || idsToMark.length === 0) {
    const map = await getNotificationReadsMap();
    return map[userId] || [];
  }
  const map = { ...(await getNotificationReadsMap()) };
  const merged = Array.from(new Set([...(map[userId] || []), ...idsToMark])).slice(-250);
  map[userId] = merged;
  notificationReadsCache = map;
  await writeStorageJson(NOTIFICATION_READS_META_PATH, map);
  return merged;
}

const FEMALE_FIRST_NAMES = new Set([
  'سارة', 'ساره', 'نور', 'مريم', 'فاطمة', 'فاطمه', 'أماني', 'اماني', 'عائشة', 'عائشه',
  'خديجة', 'خديجه', 'زينب', 'أسماء', 'اسماء', 'هدى', 'مها', 'رغد', 'أروى', 'اروى',
  'بلقيس', 'ياسمين', 'سلمى', 'إيمان', 'ايمان', 'ريم', 'ندى', 'آلاء', 'الاء', 'شيماء',
  'دعاء', 'رحمة', 'رحمه', 'حنان', 'وفاء', 'هند', 'سمر', 'لمياء', 'غدير', 'أمل', 'امل',
  'سمية', 'سميه', 'خولة', 'خوله', 'منال', 'هديل', 'سجى', 'صفاء', 'مروة', 'مروه',
]);

const ARABIC_TO_LATIN_INITIAL: Record<string, string> = {
  أ: 'A', ا: 'A', إ: 'E', آ: 'A', ب: 'B', ت: 'T', ث: 'T', ج: 'J', ح: 'H', خ: 'K',
  د: 'D', ذ: 'Z', ر: 'R', ز: 'Z', س: 'S', ش: 'S', ص: 'S', ض: 'D', ط: 'T', ظ: 'Z',
  ع: 'A', غ: 'G', ف: 'F', ق: 'Q', ك: 'K', ل: 'L', م: 'M', ن: 'N', ه: 'H', و: 'W', ي: 'Y',
};

function inferGenderFromName(fullName: string): Gender {
  const first = (fullName || '').trim().split(/\s+/)[0] || '';
  return FEMALE_FIRST_NAMES.has(first) ? 'female' : 'male';
}

function toPseudonym(fullName: string): string {
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'طالبة. G';
  const first = parts[0];
  if (first.endsWith('.')) return fullName.trim();
  const second = parts[1] || first;
  const ch = second[0]?.toUpperCase() || 'A';
  const latin = ARABIC_TO_LATIN_INITIAL[ch] || (/^[A-Z]$/.test(ch) ? ch : 'A');
  return `${first}. ${latin}`;
}

function inferSpecialtyFromMajor(major: string): TalentSpecialty {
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
  if (m.includes('سكرتارية') || m.includes('حاسوب') || m.includes('icdl') || m.includes('تسويق')) {
    return 'مسوق';
  }
  if (m.includes('مونتاج') || m.includes('تصوير')) {
    return 'مصور';
  }
  return 'مصمم';
}

function defaultSkillsForMajor(major: string, specialty: TalentSpecialty): string[] {
  if (specialty === 'مبرمج') {
    return ['تطوير الويب', 'بناء الأنظمة', 'قواعد البيانات'];
  }
  if (specialty === 'محاسب') {
    return ['نظام بلاس والتاجر', 'إعداد الميزانيات', 'تقارير مالية'];
  }
  if (specialty === 'مسوق') {
    return ['كتابة المحتوى', 'تسويق رقمي', 'إدارة حملات'];
  }
  if (specialty === 'مصور') {
    return ['مونتاج إعلاني', 'تصوير منتجات', 'تعديل ألوان'];
  }
  if (specialty === 'كاتب بحوث') {
    return ['كتابة أبحاث أكاديمية', 'تنسيق Word', 'تلخيص ومراجعة'];
  }
  if ((major || '').includes('AutoCAD')) {
    return ['AutoCAD', 'تصميم 3D', 'مخططات معمارية'];
  }
  return ['تصميم منشورات', 'هوية بصرية', 'مطبوعات'];
}

function normalizeCategoryName(raw: string): string {
  return (raw || '').replace(/\s+/g, ' ').trim().slice(0, 120);
}

function toLegacyDbWorkCategory(category: string): 'برمجة' | 'تصميم' | 'محاسبة' | 'اتصالات' {
  const c = normalizeCategoryName(category).toLowerCase();
  if (
    c.includes('محاسب') ||
    c.includes('مصرف') ||
    c.includes('سكرتارية') ||
    c.includes('مكاتب') ||
    c.includes('icdl') ||
    c.includes('حاسوب') ||
    c.includes('بحوث') ||
    c.includes('بحث') ||
    c.includes('مسوق') ||
    c.includes('تسويق')
  ) {
    return 'محاسبة';
  }
  if (c.includes('شبكات') || c.includes('أمن') || c.includes('اتصالات') || c.includes('ألياف') || c.includes('هواتف')) {
    return 'اتصالات';
  }
  if (
    c.includes('تصميم') ||
    c.includes('مصمم') ||
    c.includes('جرافيك') ||
    c.includes('مونتاج') ||
    c.includes('مصور') ||
    c.includes('تصوير') ||
    c.includes('autocad') ||
    c.includes('3d')
  ) {
    return 'تصميم';
  }
  return 'برمجة';
}

function isWorkCategoryConstraintError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === '23514' || Boolean(error.message?.includes('works_category_check'));
}

let memoryProfilesMap: Record<string, StudentProfileExtra> | null = null;
let memoryTeacherProfilesMap: Record<string, TeacherProfileExtra> | null = null;
let memoryFemaleRequests: FemaleHireRequest[] | null = null;
let memoryMaleHireRequests: MaleHireRequest[] | null = null;
let memoryLegacyStudentMap: Record<string, string> | null = null;
let memoryWorkCategoriesMap: Record<string, string> | null = null;
let memoryCommissions: CommissionRecord[] | null = null;
let enforcingDeadlinesPromise: Promise<void> | null = null;

async function getWorkCategoriesMap(): Promise<Record<string, string>> {
  const fromStorage = await readStorageJson<Record<string, string>>(WORK_CATEGORIES_META_PATH, {});
  if (Object.keys(fromStorage).length > 0) {
    memoryWorkCategoriesMap = fromStorage;
    return fromStorage;
  }
  return memoryWorkCategoriesMap ?? {};
}

async function saveWorkCategoryExact(workId: string, exactCategory: string): Promise<void> {
  const clean = normalizeCategoryName(exactCategory);
  if (!workId || !clean) return;
  const current = await getWorkCategoriesMap();
  current[workId] = clean;
  memoryWorkCategoriesMap = current;
  await writeStorageJson(WORK_CATEGORIES_META_PATH, current);
}

async function removeWorkCategoryExact(workId: string): Promise<void> {
  if (!workId) return;
  const current = await getWorkCategoriesMap();
  if (current[workId]) {
    delete current[workId];
    memoryWorkCategoriesMap = current;
    await writeStorageJson(WORK_CATEGORIES_META_PATH, current);
  }
}

async function insertWorkRecord(payload: {
  user_id: string;
  student_name: string;
  title: string;
  description: string;
  price: number;
  category: string;
  image_url: string;
  file_url: string;
}) {
  const exactCategory = normalizeCategoryName(payload.category) || CATEGORIES[0];
  let { data: inserted, error } = await supabase
    .from('works')
    .insert({ ...payload, category: exactCategory })
    .select('*')
    .single();

  if (isWorkCategoryConstraintError(error)) {
    const fallbackCategory = toLegacyDbWorkCategory(exactCategory);
    const retry = await supabase
      .from('works')
      .insert({ ...payload, category: fallbackCategory })
      .select('*')
      .single();
    inserted = retry.data;
    error = retry.error;
    if (!error && inserted) {
      await saveWorkCategoryExact(inserted.id, exactCategory);
      return { data: { ...inserted, category: exactCategory }, error: null };
    }
  } else if (!error && inserted) {
    await saveWorkCategoryExact(inserted.id, exactCategory);
    return { data: { ...inserted, category: exactCategory }, error: null };
  }

  return { data: inserted, error };
}

async function updateWorkRecord(workId: string, updatePayload: Record<string, string | number>) {
  const nextCategory =
    typeof updatePayload.category === 'string' ? normalizeCategoryName(updatePayload.category) : '';
  const payload = nextCategory ? { ...updatePayload, category: nextCategory } : updatePayload;

  let { data: updated, error } = await supabase
    .from('works')
    .update(payload)
    .eq('id', workId)
    .select('*')
    .single();

  if (nextCategory && isWorkCategoryConstraintError(error)) {
    const fallbackCategory = toLegacyDbWorkCategory(nextCategory);
    const retry = await supabase
      .from('works')
      .update({ ...payload, category: fallbackCategory })
      .eq('id', workId)
      .select('*')
      .single();
    updated = retry.data;
    error = retry.error;
    if (!error && updated) {
      await saveWorkCategoryExact(workId, nextCategory);
      return { data: { ...updated, category: nextCategory }, error: null };
    }
  } else if (!error && updated && nextCategory) {
    await saveWorkCategoryExact(workId, nextCategory);
    return { data: { ...updated, category: nextCategory }, error: null };
  }

  return { data: updated, error };
}

async function getLegacyStudentMap(): Promise<Record<string, string>> {
  const fromStorage = await readStorageJson<Record<string, string>>(LEGACY_STUDENT_MAP_PATH, {});
  if (Object.keys(fromStorage).length > 0) {
    memoryLegacyStudentMap = fromStorage;
    return fromStorage;
  }
  return memoryLegacyStudentMap ?? {};
}

async function saveLegacyStudentMap(map: Record<string, string>): Promise<void> {
  memoryLegacyStudentMap = map;
  await writeStorageJson(LEGACY_STUDENT_MAP_PATH, map);
}

async function getStudentProfilesMap(): Promise<Record<string, StudentProfileExtra>> {
  const fromStorage = await readStorageJson<Record<string, StudentProfileExtra>>(STUDENT_PROFILES_META_PATH, {});
  if (Object.keys(fromStorage).length > 0) {
    memoryProfilesMap = fromStorage;
    return fromStorage;
  }
  return memoryProfilesMap ?? {};
}

async function saveStudentProfileExtra(userId: string, extra: StudentProfileExtra): Promise<void> {
  const current = await getStudentProfilesMap();
  current[userId] = extra;
  memoryProfilesMap = current;
  await writeStorageJson(STUDENT_PROFILES_META_PATH, current);
}

async function getTeacherProfilesMap(): Promise<Record<string, TeacherProfileExtra>> {
  const fromStorage = await readStorageJson<Record<string, TeacherProfileExtra>>(TEACHER_PROFILES_META_PATH, {});
  if (Object.keys(fromStorage).length > 0) {
    memoryTeacherProfilesMap = fromStorage;
    return fromStorage;
  }
  return memoryTeacherProfilesMap ?? {};
}

async function saveTeacherProfileExtra(userId: string, extra: TeacherProfileExtra): Promise<void> {
  const current = await getTeacherProfilesMap();
  current[userId] = extra;
  memoryTeacherProfilesMap = current;
  await writeStorageJson(TEACHER_PROFILES_META_PATH, current);
}

function getYemenDateKey(dateInput?: string | Date): string {
  const d = dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  // Yemen Standard Time is UTC+3 (no DST)
  const yemenMs = d.getTime() + 3 * 60 * 60 * 1000;
  return new Date(yemenMs).toISOString().slice(0, 10);
}

function isLeadTeacher(
  user?: { id?: string; role?: string; full_name?: string; major?: string } | null,
  teacherProfilesMap?: Record<string, TeacherProfileExtra>
): boolean {
  if (!user || user.role !== 'teacher') return false;
  if (user.id && teacherProfilesMap?.[user.id]?.is_department_teacher) {
    return false;
  }
  const cleanName = (user.full_name || '').trim();
  if (/amani/i.test(cleanName) || cleanName.includes('أماني')) {
    return true;
  }
  const cleanMajor = normalizeCategoryName(user.major || '');
  return !cleanMajor || cleanMajor === 'هيئة التدريس' || cleanMajor === 'إدارة المعهد';
}

function getTeacherDepartmentScope(
  user: { id: string; role: string; full_name?: string; major?: string },
  teacherProfilesMap?: Record<string, TeacherProfileExtra>
): string | null {
  if (user.role === 'owner' || isLeadTeacher(user, teacherProfilesMap)) {
    return null;
  }
  return normalizeCategoryName(user.major || '') || '__unassigned__';
}

function resolveDepartmentBucket(rawValue?: string): string {
  const clean = normalizeCategoryName(rawValue || '').toLowerCase();
  if (!clean) return '';
  if (clean.includes('autocad') || clean.includes('3d') || clean.includes('هندسي')) {
    return 'autocad';
  }
  if (
    clean === 'التصميم الجرافيكي والمونتاج' ||
    clean === 'مصمم' ||
    clean === 'مصور' ||
    clean.includes('جرافيك') ||
    clean.includes('مونتاج') ||
    clean.includes('تصميم') ||
    clean.includes('تصوير')
  ) {
    return 'design';
  }
  if (clean.includes('الذكاء الاصطناعي') || clean.includes('ذكاء') || clean.includes('تحليل البيانات')) {
    return 'ai';
  }
  if (clean.includes('شبكات') || clean.includes('أمن المعلومات')) {
    return 'networks';
  }
  if (clean.includes('اتصالات') || clean.includes('ألياف')) {
    return 'telecom';
  }
  if (clean.includes('هواتف')) {
    return 'phones';
  }
  if (clean.includes('برمجة') || clean === 'مبرمج' || clean.includes('مواقع') || clean.includes('تطبيقات')) {
    return 'programming';
  }
  if (clean.includes('محاسب') || clean.includes('مصرف')) {
    return 'accounting';
  }
  if (clean.includes('سكرتارية') || clean.includes('مكاتب') || clean.includes('بحوث') || clean.includes('بحث')) {
    return 'office_research';
  }
  if (clean.includes('icdl') || clean.includes('حاسوب')) {
    return 'icdl';
  }
  if (clean.includes('تسويق') || clean === 'مسوق') {
    return 'marketing';
  }
  return clean;
}

function doesDepartmentMatch(teacherDept: string | null, candidates: Array<string | undefined | null>): boolean {
  if (!teacherDept) return true;
  if (teacherDept === '__unassigned__') return false;
  const cleanDept = normalizeCategoryName(teacherDept).toLowerCase();
  const teacherBucket = resolveDepartmentBucket(teacherDept);

  for (const raw of candidates) {
    const val = normalizeCategoryName(raw || '').toLowerCase();
    if (!val) continue;
    if (val === cleanDept) return true;
    const candidateBucket = resolveDepartmentBucket(val);
    if (teacherBucket && candidateBucket && teacherBucket === candidateBucket) {
      return true;
    }
  }
  return false;
}

function resolveStudentProfile(
  user: { id: string; full_name: string; major: string },
  profilesMap: Record<string, StudentProfileExtra>
): StudentProfileExtra {
  const stored = profilesMap[user.id];
  if (stored) {
    const specialty = TALENT_SPECIALTIES.includes(stored.specialty)
      ? stored.specialty
      : inferSpecialtyFromMajor(user.major);
    const gender: Gender = stored.gender === 'female' ? 'female' : 'male';
    const alias_name =
      gender === 'female'
        ? (stored.alias_name && stored.alias_name.trim() ? stored.alias_name.trim() : toPseudonym(user.full_name))
        : user.full_name;
    const primaryWallet: WalletType | '' =
      stored.primary_wallet && WALLET_TYPES.includes(stored.primary_wallet as WalletType)
        ? (stored.primary_wallet as WalletType)
        : '';
    return {
      gender,
      alias_name,
      specialty,
      skills: Array.isArray(stored.skills) && stored.skills.length > 0 ? stored.skills : defaultSkillsForMajor(user.major, specialty),
      avatar_style: stored.avatar_style === 'initial' ? 'initial' : 'hijab',
      bio: stored.bio || '',
      wallet_jaib: typeof stored.wallet_jaib === 'string' ? stored.wallet_jaib.trim() : '',
      wallet_floosak: typeof stored.wallet_floosak === 'string' ? stored.wallet_floosak.trim() : '',
      wallet_onecash: typeof stored.wallet_onecash === 'string' ? stored.wallet_onecash.trim() : '',
      wallet_kuraimi: typeof stored.wallet_kuraimi === 'string' ? stored.wallet_kuraimi.trim() : '',
      primary_wallet: primaryWallet,
      commission_paused: Boolean(stored.commission_paused),
    };
  }
  const gender = inferGenderFromName(user.full_name);
  const specialty = inferSpecialtyFromMajor(user.major);
  return {
    gender,
    alias_name: gender === 'female' ? toPseudonym(user.full_name) : user.full_name,
    specialty,
    skills: defaultSkillsForMajor(user.major, specialty),
    avatar_style: 'hijab',
    bio: '',
    wallet_jaib: '',
    wallet_floosak: '',
    wallet_onecash: '',
    wallet_kuraimi: '',
    primary_wallet: '',
    commission_paused: false,
  };
}

function getPrimaryWalletPublicInfo(profile: StudentProfileExtra): {
  primary_wallet_type: WalletType | '';
  primary_wallet_label: string;
  primary_wallet_number: string;
} {
  // Female privacy safeguard: never expose female personal/wallet numbers publicly
  if (profile.gender === 'female' || !profile.primary_wallet) {
    return {
      primary_wallet_type: '',
      primary_wallet_label: '',
      primary_wallet_number: '',
    };
  }
  const key = profile.primary_wallet;
  const walletMap: Record<WalletType, string> = {
    jaib: profile.wallet_jaib || '',
    floosak: profile.wallet_floosak || '',
    onecash: profile.wallet_onecash || '',
    kuraimi: profile.wallet_kuraimi || '',
  };
  const num = (walletMap[key] || '').trim();
  if (!num) {
    return {
      primary_wallet_type: '',
      primary_wallet_label: '',
      primary_wallet_number: '',
    };
  }
  return {
    primary_wallet_type: key,
    primary_wallet_label: WALLET_LABELS[key],
    primary_wallet_number: num,
  };
}

function parseNumericAmountYER(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 0;
  }
  if (typeof raw !== 'string') return 0;
  const normalizedDigits = raw
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[,،\s]/g, '');
  const match = normalizedDigits.match(/\d+(\.\d+)?/);
  if (!match) return 0;
  const num = Math.round(Number(match[0]));
  return Number.isFinite(num) && num > 0 ? num : 0;
}

function formatCommissionNoticeTextServer(orderPrice: number, commissionAmount: number): string {
  const priceStr = new Intl.NumberFormat('en-US').format(Math.round(orderPrice));
  const commStr = new Intl.NumberFormat('en-US').format(Math.round(commissionAmount));
  return `وافقت على طلب بـ ${priceStr}، عليك نسبة موقع ${PLATFORM_COMMISSION_RATE}% = ${commStr}، حولها الآن عبر محفظة جيب إلى رقم الإدارة ${PLATFORM_COMMISSION_JAIB_NUMBER}، معك 24 ساعة، ثم ارفع صورة التحويل في نفس الطلب`;
}

async function getCommissions(): Promise<CommissionRecord[]> {
  try {
    const { data, error } = await supabase.storage.from(META_BUCKET).download(COMMISSIONS_META_PATH);
    if (!error && data) {
      const parsed = JSON.parse(await data.text()) as CommissionRecord[];
      if (Array.isArray(parsed)) {
        memoryCommissions = parsed;
        return parsed;
      }
    }
  } catch {
    // Fall through
  }
  return memoryCommissions ?? [];
}

async function saveCommissions(list: CommissionRecord[]): Promise<void> {
  memoryCommissions = list;
  await writeStorageJson(COMMISSIONS_META_PATH, list);
}

async function createCommissionIfEligible(params: {
  studentId: string;
  studentName: string;
  studentGender: Gender;
  sourceType: CommissionRecord['source_type'];
  sourceId: string;
  requestTitle: string;
  rawAmount: unknown;
}): Promise<CommissionRecord | null> {
  if (!params.studentId || params.studentId.startsWith('demo-student-')) return null;
  const orderPrice = parseNumericAmountYER(params.rawAmount);
  if (orderPrice <= 0) return null;

  const current = await getCommissions();
  const existing = current.find((c) => c.source_type === params.sourceType && c.source_id === params.sourceId);
  if (existing) return existing;

  const now = Date.now();
  const commissionAmount = Math.round((orderPrice * PLATFORM_COMMISSION_RATE) / 100);
  if (commissionAmount <= 0) return null;

  const record: CommissionRecord = {
    id: `comm-${crypto.randomUUID()}`,
    student_id: params.studentId,
    student_name: params.studentName,
    student_gender: params.studentGender,
    source_type: params.sourceType,
    source_id: params.sourceId,
    request_title: params.requestTitle,
    order_price: orderPrice,
    commission_rate: PLATFORM_COMMISSION_RATE,
    commission_amount: commissionAmount,
    status: 'pending',
    receipt_url: '',
    due_at: new Date(now + COMMISSION_DEADLINE_MS).toISOString(),
    created_at: new Date(now).toISOString(),
  };

  current.unshift(record);
  await saveCommissions(current);
  return record;
}

async function enforceCommissionDeadlines(): Promise<void> {
  if (enforcingDeadlinesPromise) {
    return enforcingDeadlinesPromise;
  }
  enforcingDeadlinesPromise = (async () => {
    try {
      const list = await getCommissions();
      if (list.length === 0) return;

      const now = Date.now();
      const nowIso = new Date(now).toISOString();
      let changed = false;
      const newlyOverdueStudents = new Set<string>();

      for (const item of list) {
        if (item.status !== 'pending' || Boolean(item.receipt_url?.trim())) continue;
        const dueMs = new Date(item.due_at).getTime();
        if (!Number.isFinite(dueMs) || now < dueMs) continue;

        const wasAlreadyHandled = Boolean(item.second_warning_at && item.auto_suspended_at);
        if (!item.second_warning_at) {
          item.second_warning_at = nowIso;
          changed = true;
        }
        if (!item.auto_suspended_at) {
          item.auto_suspended_at = nowIso;
          changed = true;
        }
        if (!wasAlreadyHandled) {
          newlyOverdueStudents.add(item.student_id);
        }
      }

      if (newlyOverdueStudents.size > 0) {
        const profilesMap = await getStudentProfilesMap();
        for (const studentId of newlyOverdueStudents) {
          await supabase.from('users').update({ is_banned: true }).eq('id', studentId);
          const { data: userRow } = await supabase
            .from('users')
            .select('id, full_name, major')
            .eq('id', studentId)
            .maybeSingle();
          const resolved = resolveStudentProfile(
            { id: studentId, full_name: userRow?.full_name || 'طالب', major: userRow?.major || '' },
            profilesMap
          );
          if (!resolved.commission_paused) {
            await saveStudentProfileExtra(studentId, { ...resolved, commission_paused: true });
          }
          broadcastNotification({
            userIds: [studentId],
            roles: ['owner', 'teacher'],
            type: 'commission_overdue',
          });
        }
      }

      if (changed) {
        await saveCommissions(list);
      }
    } catch {
      // Non-fatal background check
    } finally {
      enforcingDeadlinesPromise = null;
    }
  })();
  return enforcingDeadlinesPromise;
}

async function getFemaleRequests(): Promise<FemaleHireRequest[]> {
  try {
    const { data, error } = await supabase.storage.from(META_BUCKET).download(FEMALE_REQUESTS_META_PATH);
    if (!error && data) {
      const parsed = JSON.parse(await data.text()) as FemaleHireRequest[];
      if (Array.isArray(parsed)) {
        memoryFemaleRequests = parsed;
        return parsed;
      }
    }
  } catch {
    // Fall through
  }
  return memoryFemaleRequests ?? [];
}

async function saveFemaleRequests(list: FemaleHireRequest[]): Promise<void> {
  memoryFemaleRequests = list;
  await writeStorageJson(FEMALE_REQUESTS_META_PATH, list);
}

async function getMaleHireRequests(): Promise<MaleHireRequest[]> {
  try {
    const { data, error } = await supabase.storage.from(META_BUCKET).download(MALE_HIRE_REQUESTS_META_PATH);
    if (!error && data) {
      const parsed = JSON.parse(await data.text()) as MaleHireRequest[];
      if (Array.isArray(parsed)) {
        memoryMaleHireRequests = parsed;
        return parsed;
      }
    }
  } catch {
    // Fall through
  }
  return memoryMaleHireRequests ?? [];
}

async function saveMaleHireRequests(list: MaleHireRequest[]): Promise<void> {
  memoryMaleHireRequests = list;
  await writeStorageJson(MALE_HIRE_REQUESTS_META_PATH, list);
}

interface DemoWorkRecord {
  id: string;
  user_id: string;
  student_name: string;
  student_phone: string;
  student_major: string;
  student_avatar: string;
  student_gender: Gender;
  student_specialty: TalentSpecialty;
  student_avatar_style: AvatarStyle;
  student_skills: string[];
  title: string;
  description: string;
  price: number;
  category: (typeof CATEGORIES)[number];
  image_url: string;
  file_url: string;
  avg_rating: number;
  reviews_count: number;
  completed_orders_count: number;
  is_demo: true;
  is_quick_service?: boolean;
  delivery_time?: string;
  created_at: string;
}

interface DemoOrderRecord {
  id: string;
  work_id: string;
  work_title: string;
  buyer_name: string;
  buyer_phone: string;
  buyer_address: string;
  message: string;
  status: string;
  created_at: string;
}

function buildDefaultDemoWorks(): DemoWorkRecord[] {
  const baseTime = Date.now();
  const items: Array<Omit<DemoWorkRecord, 'file_url' | 'student_avatar' | 'is_demo' | 'created_at'>> = [
    {
      id: 'demo-work-1',
      user_id: 'demo-student-1',
      student_name: 'أحمد المنصوري',
      student_phone: '770100101',
      student_major: 'برمجة المواقع والتطبيقات',
      student_gender: 'male',
      student_specialty: 'مبرمج',
      student_avatar_style: 'initial',
      student_skills: ['React', 'Node.js', 'متاجر إلكترونية'],
      title: 'تصميم متجر إلكتروني كامل',
      description: 'أصمم لك متجر إلكتروني سريع ومتجاوب مع الجوال مع لوحة تحكم وإدارة طلبات.',
      price: 45000,
      category: 'برمجة المواقع والتطبيقات',
      image_url: '/src/assets/images/work_programming_app_1796167262126.jpg',
      avg_rating: 5,
      reviews_count: 12,
      completed_orders_count: 9,
      is_quick_service: true,
      delivery_time: '3 أيام',
    },
    {
      id: 'demo-work-2',
      user_id: 'demo-student-2',
      student_name: 'سارة. A',
      student_phone: '',
      student_major: 'التصميم الجرافيكي والمونتاج',
      student_gender: 'female',
      student_specialty: 'مصمم',
      student_avatar_style: 'hijab',
      student_skills: ['تصميم منشورات', 'هوية بصرية', 'Illustrator'],
      title: 'تصميم منشور إعلاني وهوية بصرية',
      description: 'تصميم منشورات سوشيال ميديا عصرية وهوية بصرية متكاملة لمشروعك بجودة طباعة عالية.',
      price: 8000,
      category: 'التصميم الجرافيكي والمونتاج',
      image_url: '/src/assets/images/service_social_post_design_1796178022058.jpg',
      avg_rating: 4.9,
      reviews_count: 14,
      completed_orders_count: 11,
      is_quick_service: true,
      delivery_time: '24 ساعة',
    },
    {
      id: 'demo-work-3',
      user_id: 'demo-student-3',
      student_name: 'محمد الشبكي',
      student_phone: '770100103',
      student_major: 'الشبكات وأمن المعلومات',
      student_gender: 'male',
      student_specialty: 'مبرمج',
      student_avatar_style: 'initial',
      student_skills: ['MikroTik', 'أمن الشبكات', 'سيرفرات'],
      title: 'تركيب وتأمين شبكة مكتب',
      description: 'تركيب شبكة كاملة للمكتب والشركات مع إعداد جدار حماية وتأمين ضد الاختراق.',
      price: 50000,
      category: 'الشبكات وأمن المعلومات',
      image_url: '/src/assets/images/work_telecom_network_1796167261384.jpg',
      avg_rating: 5,
      reviews_count: 14,
      completed_orders_count: 11,
      delivery_time: 'يومين',
    },
    {
      id: 'demo-work-4',
      user_id: 'demo-student-4',
      student_name: 'يوسف الشجاع',
      student_phone: '770100104',
      student_major: 'التصميم الجرافيكي والمونتاج',
      student_gender: 'male',
      student_specialty: 'مصور',
      student_avatar_style: 'initial',
      student_skills: ['مونتاج Premiere', 'تصوير منتجات', 'Reels إعلاني'],
      title: 'مونتاج فيديو إعلاني احترافي',
      description: 'مونتاج وتعديل ألوان لفيديوهات الإعلانات والريلز مع مؤثرات صوتية وحركية نظيفة.',
      price: 15000,
      category: 'التصميم الجرافيكي والمونتاج',
      image_url: '/src/assets/images/service_video_montage_1796178022418.jpg',
      avg_rating: 4.8,
      reviews_count: 10,
      completed_orders_count: 8,
      is_quick_service: true,
      delivery_time: '48 ساعة',
    },
    {
      id: 'demo-work-5',
      user_id: 'demo-student-5',
      student_name: 'نور. M',
      student_phone: '',
      student_major: 'السكرتارية وإدارة المكاتب',
      student_gender: 'female',
      student_specialty: 'مسوق',
      student_avatar_style: 'initial',
      student_skills: ['كتابة أبحاث', 'محتوى تسويقي', 'تنسيق Word'],
      title: 'كتابة بحث وتقارير احترافية',
      description: 'كتابة وتنسيق الأبحاث العلمية والتقارير التجارية والمحتوى التسويقي بدون أخطاء إملائية.',
      price: 6000,
      category: 'السكرتارية وإدارة المكاتب',
      image_url: '/src/assets/images/work_office_admin_1796174447198.jpg',
      avg_rating: 5,
      reviews_count: 11,
      completed_orders_count: 9,
      is_quick_service: true,
      delivery_time: '24 ساعة',
    },
    {
      id: 'demo-work-6',
      user_id: 'demo-student-6',
      student_name: 'خالد الحميري',
      student_phone: '770100106',
      student_major: 'التصميم الهندسي - AutoCAD و 3D',
      student_gender: 'male',
      student_specialty: 'مصمم',
      student_avatar_style: 'initial',
      student_skills: ['AutoCAD', '3D Max', 'رسم معماري'],
      title: 'رسم مخطط منزل AutoCAD و 3D',
      description: 'رسم مخطط معماري كامل لمنزلك أو مشروعك ببرنامج AutoCAD مع تعديلات مجانية.',
      price: 35000,
      category: 'التصميم الهندسي - AutoCAD و 3D',
      image_url: '/src/assets/images/work_autocad_design_1796174446793.jpg',
      avg_rating: 4.7,
      reviews_count: 8,
      completed_orders_count: 6,
      delivery_time: '3 أيام',
    },
    {
      id: 'demo-work-7',
      user_id: 'demo-student-7',
      student_name: 'عمر السريحي',
      student_phone: '770100107',
      student_major: 'الذكاء الاصطناعي وتحليل البيانات',
      student_gender: 'male',
      student_specialty: 'مسوق',
      student_avatar_style: 'initial',
      student_skills: ['إعلانات ممولة', 'تحليل المبيعات', 'خطط تسويقية'],
      title: 'حملة تسويق وتحليل بيانات المبيعات',
      description: 'أحول بيانات متجرك لتقارير مبيعات واضحة مع خطة تسويق وإعلانات ممولة لزيادة العملاء.',
      price: 28000,
      category: 'الذكاء الاصطناعي وتحليل البيانات',
      image_url: '/src/assets/images/work_ai_analytics_1796174445746.jpg',
      avg_rating: 4.8,
      reviews_count: 9,
      completed_orders_count: 7,
      is_quick_service: true,
      delivery_time: 'يومين',
    },
    {
      id: 'demo-work-8',
      user_id: 'demo-student-8',
      student_name: 'مريم. K',
      student_phone: '',
      student_major: 'المحاسبة والأنظمة المصرفية',
      student_gender: 'female',
      student_specialty: 'محاسب',
      student_avatar_style: 'hijab',
      student_skills: ['بلاس والتاجر', 'تقارير مالية', 'جرد وميزانيات'],
      title: 'إعداد نظام محاسبي وميزانية متجر',
      description: 'تجهيز نظام محاسبي متكامل وجداول جرد وتقارير أرباح وخسائر دقيقة للشركات والمتاجر.',
      price: 40000,
      category: 'المحاسبة والأنظمة المصرفية',
      image_url: '/src/assets/images/work_accounting_ledger_1796167262137.jpg',
      avg_rating: 4.9,
      reviews_count: 9,
      completed_orders_count: 6,
      delivery_time: '3 أيام',
    },
    {
      id: 'demo-work-9',
      user_id: 'demo-student-9',
      student_name: 'فاطمة. S',
      student_phone: '',
      student_major: 'الذكاء الاصطناعي وتحليل البيانات',
      student_gender: 'female',
      student_specialty: 'مبرمج',
      student_avatar_style: 'hijab',
      student_skills: ['Python', 'Power BI', 'لوحات بيانات'],
      title: 'برمجة لوحة تقارير ذكية للشركات',
      description: 'تصميم وبرمجة لوحة متابعة مبيعات ومؤشرات أداء تفاعلية للشركات والمؤسسات.',
      price: 38000,
      category: 'الذكاء الاصطناعي وتحليل البيانات',
      image_url: '/src/assets/images/work_icdl_course_1796174447890.jpg',
      avg_rating: 5,
      reviews_count: 7,
      completed_orders_count: 5,
      delivery_time: '4 أيام',
    },
    {
      id: 'demo-work-10',
      user_id: 'demo-student-10',
      student_name: 'عبدالله العواضي',
      student_phone: '770100110',
      student_major: 'المحاسبة والأنظمة المصرفية',
      student_gender: 'male',
      student_specialty: 'محاسب',
      student_avatar_style: 'initial',
      student_skills: ['Excel متقدم', 'إمساك دفاتر', 'تدقيق مالي'],
      title: 'تنظيم حسابات وجرد سنوي للشركات',
      description: 'مراجعة الحسابات وإعداد ملفات الإكسل المحاسبية الآلية وتقارير الرواتب والفواتير.',
      price: 32000,
      category: 'المحاسبة والأنظمة المصرفية',
      image_url: '/src/assets/images/work_phone_repair_1796174445541.jpg',
      avg_rating: 4.6,
      reviews_count: 11,
      completed_orders_count: 8,
      delivery_time: '3 أيام',
    },
  ];

  return items.map((item, idx) => ({
    ...item,
    file_url: '',
    student_avatar: '',
    is_demo: true,
    created_at: new Date(baseTime - (idx + 1) * 3600_000).toISOString(),
  }));
}

function sanitizeDemoWork(d: DemoWorkRecord): DemoWorkRecord {
  const isFemale = d.student_gender === 'female';
  return {
    ...d,
    student_name: isFemale ? toPseudonym(d.student_name) : d.student_name,
    student_phone: isFemale ? '' : (d.student_phone || ''),
    student_avatar: '',
    student_gender: isFemale ? 'female' : 'male',
    student_specialty: d.student_specialty || inferSpecialtyFromMajor(d.student_major),
    student_avatar_style: d.student_avatar_style || (isFemale ? 'hijab' : 'initial'),
    student_skills: Array.isArray(d.student_skills) ? d.student_skills : [],
  };
}

let memoryDemoWorks: DemoWorkRecord[] | null = null;
let memoryDemoOrders: DemoOrderRecord[] | null = null;

async function getDemoWorks(): Promise<DemoWorkRecord[]> {
  try {
    const { data, error } = await supabase.storage.from(META_BUCKET).download(DEMO_WORKS_META_PATH);
    if (!error && data) {
      const parsed = JSON.parse(await data.text()) as DemoWorkRecord[];
      if (Array.isArray(parsed)) {
        memoryDemoWorks = parsed;
        return parsed;
      }
    }
  } catch {
    // Fall through to memory/seed
  }

  if (memoryDemoWorks !== null) {
    return memoryDemoWorks;
  }

  const seeded = buildDefaultDemoWorks();
  memoryDemoWorks = seeded;
  await writeStorageJson(DEMO_WORKS_META_PATH, seeded);
  return seeded;
}

async function saveDemoWorks(list: DemoWorkRecord[]): Promise<void> {
  memoryDemoWorks = list;
  await writeStorageJson(DEMO_WORKS_META_PATH, list);
}

async function getDemoOrders(): Promise<DemoOrderRecord[]> {
  try {
    const { data, error } = await supabase.storage.from(META_BUCKET).download(DEMO_ORDERS_META_PATH);
    if (!error && data) {
      const parsed = JSON.parse(await data.text()) as DemoOrderRecord[];
      if (Array.isArray(parsed)) {
        memoryDemoOrders = parsed;
        return parsed;
      }
    }
  } catch {
    // Fall through
  }
  return memoryDemoOrders ?? [];
}

async function saveDemoOrders(list: DemoOrderRecord[]): Promise<void> {
  memoryDemoOrders = list;
  await writeStorageJson(DEMO_ORDERS_META_PATH, list);
}

let legacySyncDone = false;
let legacySyncInFlight: Promise<void> | null = null;

/**
 * Idempotently converts all legacy standalone demo student cards (e.g. demo-student-1 .. demo-student-10,
 * including نور. M) into real registered student accounts in Supabase `users` + `_meta/student_profiles.json`,
 * while strictly leaving Owner and Teacher (Amani Ai) accounts untouched.
 */
async function ensureLegacyStudentsLinked(): Promise<void> {
  if (legacySyncDone) return;
  if (legacySyncInFlight) {
    await legacySyncInFlight;
    return;
  }

  legacySyncInFlight = (async () => {
    try {
      const [demoWorks, legacyMap, profilesMap, existingStudentsRes] = await Promise.all([
        getDemoWorks(),
        getLegacyStudentMap(),
        getStudentProfilesMap(),
        supabase.from('users').select('id, username, full_name, phone, major, role').eq('role', 'student'),
      ]);

      if (existingStudentsRes.error) {
        return;
      }

      const existingStudents = existingStudentsRes.data ?? [];
      const studentById = new Map(existingStudents.map((s) => [s.id, s]));
      const studentByUsername = new Map(existingStudents.map((s) => [s.username, s]));

      let demoWorksChanged = false;
      let legacyMapChanged = false;
      let profilesChanged = false;

      const defaultSeedSecret = process.env.LEGACY_DEFAULT_PASSWORD || '';

      for (const dw of demoWorks) {
        const legacyId = dw.user_id;
        let realStudentId = '';

        if (legacyId.startsWith('demo-student-')) {
          const mapped = legacyMap[legacyId];
          if (mapped && studentById.has(mapped)) {
            realStudentId = mapped;
          } else {
            const legacyUsername = `legacy_${legacyId}`;
            const existingByUsername = studentByUsername.get(legacyUsername);
            const existingByName = existingStudents.find(
              (s) => s.full_name.trim() === dw.student_name.trim()
            );
            const matched = existingByUsername || existingByName;

            if (matched) {
              realStudentId = matched.id;
            } else {
              const seedPassword = defaultSeedSecret || crypto.randomBytes(24).toString('hex');
              const passwordHash = hashPassword(seedPassword);
              const nameParts = dw.student_name.trim().split(/\s+/);
              const lastName = (nameParts[1] || 'GTI').replace(/\.$/, '');
              const isFemale = dw.student_gender === 'female';

              const payloadWithLast = {
                username: legacyUsername,
                full_name: dw.student_name.trim(),
                last_name: lastName,
                phone: isFemale ? '' : (dw.student_phone || ''),
                major: dw.student_major,
                password: passwordHash,
                role: 'student',
                is_banned: false,
              };

              let { data: inserted, error: insErr } = await supabase
                .from('users')
                .insert(payloadWithLast)
                .select('id, username, full_name, phone, major, role')
                .single();

              if (insErr && (insErr.code === '42703' || insErr.message?.includes('last_name'))) {
                const { last_name: _ignored, ...payloadNoLast } = payloadWithLast;
                const retry = await supabase
                  .from('users')
                  .insert(payloadNoLast)
                  .select('id, username, full_name, phone, major, role')
                  .single();
                inserted = retry.data;
                insErr = retry.error;
              }

              if (!insErr && inserted) {
                realStudentId = inserted.id;
                studentById.set(inserted.id, inserted);
                studentByUsername.set(inserted.username, inserted);
                existingStudents.push(inserted);
              }
            }
          }

          if (realStudentId) {
            if (legacyMap[legacyId] !== realStudentId) {
              legacyMap[legacyId] = realStudentId;
              legacyMapChanged = true;
            }
            if (dw.user_id !== realStudentId) {
              dw.user_id = realStudentId;
              demoWorksChanged = true;
            }
          }
        } else if (studentById.has(legacyId)) {
          realStudentId = legacyId;
        }

        if (realStudentId && !profilesMap[realStudentId]) {
          const isFemale = dw.student_gender === 'female';
          profilesMap[realStudentId] = {
            gender: isFemale ? 'female' : 'male',
            alias_name: isFemale ? toPseudonym(dw.student_name) : dw.student_name,
            specialty: TALENT_SPECIALTIES.includes(dw.student_specialty)
              ? dw.student_specialty
              : inferSpecialtyFromMajor(dw.student_major),
            skills: Array.isArray(dw.student_skills) && dw.student_skills.length > 0
              ? dw.student_skills
              : defaultSkillsForMajor(dw.student_major, dw.student_specialty),
            avatar_style: dw.student_avatar_style === 'initial' ? 'initial' : 'hijab',
            bio: '',
          };
          profilesChanged = true;
        }
      }

      if (legacyMapChanged) {
        await saveLegacyStudentMap(legacyMap);
      }
      if (profilesChanged) {
        memoryProfilesMap = profilesMap;
        await writeStorageJson(STUDENT_PROFILES_META_PATH, profilesMap);
      }
      if (demoWorksChanged) {
        await saveDemoWorks(demoWorks);
      }

      // Migrate any legacy demo-student-X references inside female requests and male hire requests
      if (Object.keys(legacyMap).length > 0) {
        const [femaleReqs, maleReqs] = await Promise.all([getFemaleRequests(), getMaleHireRequests()]);
        let femaleChanged = false;
        for (const r of femaleReqs) {
          if (r.student_id.startsWith('demo-student-') && legacyMap[r.student_id]) {
            r.student_id = legacyMap[r.student_id];
            femaleChanged = true;
          }
        }
        if (femaleChanged) {
          await saveFemaleRequests(femaleReqs);
        }

        let maleChanged = false;
        for (const r of maleReqs) {
          if (r.student_id.startsWith('demo-student-') && legacyMap[r.student_id]) {
            r.student_id = legacyMap[r.student_id];
            maleChanged = true;
          }
        }
        if (maleChanged) {
          await saveMaleHireRequests(maleReqs);
        }
      }

      legacySyncDone = true;
    } catch {
      // Allow retry on subsequent calls if transient error occurred
    } finally {
      legacySyncInFlight = null;
    }
  })();

  await legacySyncInFlight;
}

async function getAllReviews(): Promise<ReviewRecord[]> {
  const { data, error } = await supabase
    .from('reviews')
    .select('*')
    .order('created_at', { ascending: false });

  if (!error && data) {
    return data as ReviewRecord[];
  }
  if (isMissingTableError(error)) {
    const list = await readStorageJson<ReviewRecord[]>(REVIEWS_META_PATH, []);
    return [...list].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }
  return [];
}

async function createReviewRecord(input: Omit<ReviewRecord, 'id' | 'created_at'>): Promise<ReviewRecord | null> {
  const { data, error } = await supabase
    .from('reviews')
    .insert(input)
    .select('*')
    .single();

  if (!error && data) {
    return data as ReviewRecord;
  }

  if (isMissingTableError(error)) {
    const list = await readStorageJson<ReviewRecord[]>(REVIEWS_META_PATH, []);
    if (list.some((r) => r.order_id === input.order_id)) {
      return null;
    }
    const created: ReviewRecord = {
      ...input,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    };
    list.unshift(created);
    const saved = await writeStorageJson(REVIEWS_META_PATH, list);
    return saved ? created : null;
  }

  return null;
}

async function deleteReviewRecord(reviewId: string): Promise<boolean> {
  const { error } = await supabase.from('reviews').delete().eq('id', reviewId);
  if (!error) {
    return true;
  }
  if (isMissingTableError(error)) {
    const list = await readStorageJson<ReviewRecord[]>(REVIEWS_META_PATH, []);
    const next = list.filter((r) => r.id !== reviewId);
    return writeStorageJson(REVIEWS_META_PATH, next);
  }
  return false;
}

function normalizePhoneDigits(phone: string): string {
  return (phone || '').replace(/[^\d]/g, '').slice(-9);
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  let rawToken = '';
  if (authHeader && authHeader.startsWith('Bearer ')) {
    rawToken = authHeader.slice(7).trim();
  } else if (req.cookies?.[COOKIE_NAME]) {
    rawToken = String(req.cookies[COOKIE_NAME]);
  }

  if (!rawToken) {
    res.status(401).json({ error: 'يجب تسجيل الدخول أولاً للمتابعة.' });
    return;
  }

  const payload = verifyToken(rawToken);
  if (!payload) {
    clearSessionCookie(res);
    res.status(401).json({ error: 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً.' });
    return;
  }

  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !verifyMutationOrigin(req)) {
    res.status(403).json({ error: 'طلب غير مصرح به.' });
    return;
  }

  const { data: user, error } = await supabase
    .from('users')
    .select('id, username, full_name, phone, major, role, is_banned, created_at')
    .eq('id', payload.id)
    .maybeSingle();

  if (error) {
    if (isMissingTableError(error)) {
      res.status(503).json({ setupRequired: true, error: 'جداول قاعدة البيانات غير مهيأة بعد.', sql: getSetupSql() });
      return;
    }
    res.status(500).json({ error: 'تعذر التحقق من الحساب في قاعدة البيانات.' });
    return;
  }

  if (!user) {
    clearSessionCookie(res);
    res.status(401).json({ error: 'الحساب غير موجود.' });
    return;
  }

  const [avatarMap, profilesMap] = await Promise.all([
    getAvatarMap(),
    getStudentProfilesMap(),
  ]);
  const extra = user.role === 'student' ? resolveStudentProfile(user as SafeUser, profilesMap) : null;

  // Permanent bans remain locked out; temporary commission-overdue pauses allow entering /my-account to upload transfer receipt
  if (user.is_banned && !extra?.commission_paused) {
    clearSessionCookie(res);
    res.status(403).json({ error: 'تم حظر هذا الحساب من قبل إدارة المعهد.' });
    return;
  }

  req.user = {
    ...(user as SafeUser),
    avatar_url:
      extra?.gender === 'female'
        ? ''
        : ((user as SafeUser).avatar_url || avatarMap[user.id] || ''),
    ...(extra ? extra : {}),
  };
  next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user || (req.user.role !== 'owner' && req.user.role !== 'teacher')) {
    res.status(403).json({ error: 'هذه الصلاحية مخصصة للمالك والأستاذة فقط.' });
    return;
  }
  next();
}

function requireOwner(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'owner') {
    res.status(403).json({ error: 'هذه الصلاحية مخصصة لمالك معهد GTI فقط.' });
    return;
  }
  next();
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB max
  },
});

const ALLOWED_EXTENSIONS = new Set([
  '.jpg', '.jpeg', '.png', '.webp', '.gif',
  '.pdf',
  '.mp4', '.webm', '.mov',
  '.zip', '.rar', '.7z',
  '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt',
]);

export async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  // Automatically link legacy student cards to real Supabase accounts on startup when configured
  if (isSupabaseConfigured) {
    ensureLegacyStudentsLinked().catch(() => {});
  }

  // Health & Supabase tables existence check
  app.get('/api/health', async (_req: Request, res: Response) => {
    if (!isSupabaseConfigured) {
      res.status(503).json({
        ok: false,
        setupRequired: true,
        error: 'لم يتم ضبط متغيرات البيئة SUPABASE_URL و SUPABASE_ANON_KEY بعد.',
      });
      return;
    }

    const missing: string[] = [];
    for (const table of ['users', 'works', 'orders']) {
      const { error } = await supabase.from(table).select('id').limit(1);
      if (isMissingTableError(error)) {
        missing.push(table);
      }
    }

    if (missing.length > 0) {
      res.json({
        ok: false,
        setupRequired: true,
        missing,
        sql: getSetupSql(),
      });
      return;
    }

    res.json({ ok: true, setupRequired: false });
  });

  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    if (!isSupabaseConfigured && req.path !== '/health') {
      res.status(503).json({
        setupRequired: true,
        error: 'إعدادات قاعدة البيانات غير مكتملة: يرجى إضافة SUPABASE_URL و SUPABASE_ANON_KEY في متغيرات البيئة.',
      });
      return;
    }
    next();
  });

  // Register (student, teacher, owner) - student requires major & supports gender/specialty/skills privacy
  app.post('/api/auth/register', async (req: Request, res: Response) => {
    try {
      const {
        first_name,
        last_name,
        major,
        password,
        confirmPassword,
        role,
        gender,
        alias_name,
        specialty,
        skills,
        avatar_style,
        phone,
      } = req.body ?? {};

      if (!ROLES.includes(role)) {
        res.status(400).json({ error: 'نوع الحساب غير صالح.' });
        return;
      }

      const cleanFirstName = typeof first_name === 'string' ? first_name.trim() : '';
      const cleanLastName = typeof last_name === 'string' ? last_name.trim() : '';
      const cleanMajor = typeof major === 'string' ? major.trim() : '';
      const rawPassword = typeof password === 'string' ? password : '';
      const rawConfirm = typeof confirmPassword === 'string' ? confirmPassword : '';

      if (cleanFirstName.length < 1 || cleanFirstName.length > 40) {
        res.status(400).json({ error: 'يرجى إدخال الاسم بشكل صحيح.' });
        return;
      }
      if (cleanLastName.length < 1 || cleanLastName.length > 40) {
        res.status(400).json({ error: 'يرجى إدخال اللقب بشكل صحيح.' });
        return;
      }
      const normalizedMajor = normalizeCategoryName(cleanMajor);
      if (role === 'student' && !normalizedMajor) {
        res.status(400).json({ error: 'يرجى اختيار قسمك أو تخصصك.' });
        return;
      }
      if (rawPassword.length < 6 || rawPassword.length > 128) {
        res.status(400).json({ error: 'كلمة المرور يجب أن لا تقل عن 6 أحرف.' });
        return;
      }
      if (rawPassword !== rawConfirm) {
        res.status(400).json({ error: 'كلمتا المرور غير متطابقتين.' });
        return;
      }

      const fullName = `${cleanFirstName} ${cleanLastName}`;
      const baseUsername = `${cleanFirstName}${cleanLastName}`.replace(/\s+/g, '') || 'user';
      const passwordHash = hashPassword(rawPassword);

      const userMajor =
        role === 'student' ? normalizedMajor : role === 'teacher' ? 'هيئة التدريس' : 'إدارة المعهد';
      const cleanGender: Gender =
        gender === 'female' ? 'female' : gender === 'male' ? 'male' : inferGenderFromName(fullName);
      const cleanPhone =
        role === 'student' && cleanGender === 'male' && typeof phone === 'string'
          ? phone.trim().slice(0, 25)
          : '';

      let created: SafeUser | null = null;
      let lastInsertError: { code?: string; message?: string } | null = null;

      for (let attempt = 0; attempt < 3; attempt++) {
        const autoUsername = `${baseUsername}${crypto.randomInt(1000, 999999)}`;

        const payloadWithLastName = {
          username: autoUsername,
          full_name: fullName,
          last_name: cleanLastName,
          phone: cleanPhone,
          major: userMajor,
          password: passwordHash,
          role,
          is_banned: false,
        };

        let { data, error: insertErr } = await supabase
          .from('users')
          .insert(payloadWithLastName)
          .select('id, username, full_name, phone, major, role, is_banned, created_at')
          .single();

        // Fallback if last_name column has not been added to Supabase yet
        if (insertErr && (insertErr.code === '42703' || insertErr.message?.includes('last_name'))) {
          const { last_name: _ignored, ...payloadWithoutLastName } = payloadWithLastName;
          const retryRes = await supabase
            .from('users')
            .insert(payloadWithoutLastName)
            .select('id, username, full_name, phone, major, role, is_banned, created_at')
            .single();
          data = retryRes.data;
          insertErr = retryRes.error;
        }

        if (!insertErr && data) {
          created = { ...(data as SafeUser), last_name: cleanLastName };
          lastInsertError = null;
          break;
        }

        lastInsertError = insertErr;

        if (insertErr?.code === '23505') {
          continue;
        }
        break;
      }

      if (lastInsertError || !created) {
        if (isMissingTableError(lastInsertError)) {
          res.status(503).json({
            setupRequired: true,
            error: 'يجب تهيئة جداول وصلاحيات Supabase أولاً.',
            sql: getSetupSql(),
          });
          return;
        }
        res.status(500).json({ error: lastInsertError?.message || 'تعذر إنشاء الحساب في قاعدة البيانات.' });
        return;
      }

      if (role === 'student') {
        const cleanSpecialty: TalentSpecialty = TALENT_SPECIALTIES.includes(specialty)
          ? specialty
          : inferSpecialtyFromMajor(userMajor);
        const rawSkills = Array.isArray(skills)
          ? skills
          : typeof skills === 'string'
          ? skills.split(/[،,]+/)
          : [];
        const cleanSkills = rawSkills
          .map((s) => (typeof s === 'string' ? s.trim() : ''))
          .filter(Boolean)
          .slice(0, 8);
        const cleanAlias =
          cleanGender === 'female'
            ? (typeof alias_name === 'string' && alias_name.trim() ? alias_name.trim().slice(0, 40) : toPseudonym(fullName))
            : fullName;
        const cleanAvatarStyle: AvatarStyle = avatar_style === 'initial' ? 'initial' : 'hijab';
        const extra: StudentProfileExtra = {
          gender: cleanGender,
          alias_name: cleanAlias,
          specialty: cleanSpecialty,
          skills: cleanSkills.length > 0 ? cleanSkills : defaultSkillsForMajor(userMajor, cleanSpecialty),
          avatar_style: cleanAvatarStyle,
          bio: '',
        };
        await saveStudentProfileExtra(created.id, extra);
        created = { ...created, ...extra, avatar_url: '' };
      }

      const token = signToken({
        id: created.id,
        username: created.username,
        role: created.role,
        exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
      });
      setSessionCookie(res, token);
      broadcastNotification({ roles: ['owner'], type: 'user_registered' });

      res.status(201).json({ user: created, token });
    } catch {
      res.status(500).json({ error: 'حدث خطأ غير متوقع أثناء التسجيل.' });
    }
  });

  // Login using name (matches full_name, first name, username, or female alias_name) + password (+ optional role)
  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      await ensureLegacyStudentsLinked();

      const { name, first_name, last_name, full_name, password, role } = req.body ?? {};
      const cleanInputName = typeof name === 'string' ? name.trim() : '';
      const cleanFirstName = typeof first_name === 'string' ? first_name.trim() : '';
      const cleanLastName = typeof last_name === 'string' ? last_name.trim() : '';
      const lookupName =
        cleanInputName ||
        (typeof full_name === 'string' && full_name.trim()) ||
        `${cleanFirstName} ${cleanLastName}`.trim();
      const rawPassword = typeof password === 'string' ? password : '';

      if (!lookupName || !rawPassword) {
        res.status(400).json({ error: 'يرجى إدخال الاسم وكلمة المرور.' });
        return;
      }

      const requestedRole = role && ROLES.includes(role) ? (role as (typeof ROLES)[number]) : null;

      const [userRes, profilesMap, avatarMap, teacherProfilesMap] = await Promise.all([
        supabase
          .from('users')
          .select('id, username, full_name, phone, major, password, role, is_banned, created_at'),
        getStudentProfilesMap(),
        getAvatarMap(),
        getTeacherProfilesMap(),
      ]);
      const { data: userRows, error } = userRes;

      if (error) {
        if (isMissingTableError(error)) {
          res.status(503).json({
            setupRequired: true,
            error: 'يجب تهيئة جداول وصلاحيات Supabase أولاً.',
            sql: getSetupSql(),
          });
          return;
        }
        res.status(500).json({ error: 'تعذر الاتصال بقاعدة البيانات.' });
        return;
      }

      const normalizedLookup = lookupName.toLowerCase();
      const nameMatchedRows = (userRows ?? []).filter((row) => {
        const full = (row.full_name || '').trim().toLowerCase();
        const uname = (row.username || '').trim().toLowerCase();
        const alias = (profilesMap[row.id]?.alias_name || '').trim().toLowerCase();
        return (
          full === normalizedLookup ||
          full.startsWith(`${normalizedLookup} `) ||
          uname === normalizedLookup ||
          (Boolean(alias) && alias === normalizedLookup)
        );
      });

      const validCredRows = nameMatchedRows.filter((row) => verifyPassword(rawPassword, row.password));

      const isAllowedInPortal = (row: (typeof nameMatchedRows)[number]): boolean => {
        if (!requestedRole) return true;
        if (requestedRole === 'student') return row.role === 'student';
        if (requestedRole === 'teacher') return row.role === 'teacher';
        if (requestedRole === 'owner') {
          return row.role === 'owner' || isLeadTeacher(row, teacherProfilesMap);
        }
        return false;
      };

      const matchedUser = validCredRows.find(isAllowedInPortal);

      if (!matchedUser) {
        if (requestedRole === 'teacher') {
          if (validCredRows.length > 0) {
            res.status(403).json({ error: 'هذا الدخول للأساتذة فقط' });
            return;
          }
          res.status(401).json({ error: 'الاسم أو كلمة المرور غير صحيحة لهذا الحساب.' });
          return;
        }

        if (requestedRole === 'owner') {
          if (nameMatchedRows.some(isAllowedInPortal)) {
            res.status(401).json({ error: 'كلمة المرور غير صحيحة لهذا الحساب.' });
            return;
          }
          res.status(403).json({ error: 'ليس لديك صلاحية' });
          return;
        }

        if (requestedRole === 'student') {
          if (validCredRows.length > 0) {
            res.status(403).json({ error: 'هذا الدخول للطلاب فقط' });
            return;
          }
        }

        res.status(401).json({ error: 'الاسم أو كلمة المرور غير صحيحة لهذا الحساب.' });
        return;
      }

      const extra = matchedUser.role === 'student' ? resolveStudentProfile(matchedUser as SafeUser, profilesMap) : null;

      if (matchedUser.is_banned && !extra?.commission_paused) {
        res.status(403).json({ error: 'تم حظر هذا الحساب ولا يمكنه تسجيل الدخول.' });
        return;
      }

      const { password: _omitted, ...baseUser } = matchedUser;
      const safeUser: SafeUser = {
        ...(baseUser as SafeUser),
        avatar_url: extra?.gender === 'female' ? '' : (avatarMap[baseUser.id] || ''),
        ...(matchedUser.role === 'teacher'
          ? {
              teacher_specialty: teacherProfilesMap[matchedUser.id]?.specialty || matchedUser.major,
              is_lead_teacher: isLeadTeacher(matchedUser, teacherProfilesMap),
            }
          : {}),
        ...(extra ? extra : {}),
      };

      const token = signToken({
        id: safeUser.id,
        username: safeUser.username,
        role: safeUser.role,
        exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
      });
      setSessionCookie(res, token);

      res.json({ user: safeUser, token });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء تسجيل الدخول.' });
    }
  });

  app.post('/api/auth/logout', (_req: Request, res: Response) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    await enforceCommissionDeadlines();
    const [profilesMap, { data: freshUser }] = await Promise.all([
      getStudentProfilesMap(),
      supabase
        .from('users')
        .select('id, username, full_name, phone, major, role, is_banned, created_at')
        .eq('id', req.user!.id)
        .maybeSingle(),
    ]);
    if (freshUser && req.user!.role === 'student') {
      const freshExtra = resolveStudentProfile(freshUser as SafeUser, profilesMap);
      res.json({
        user: {
          ...req.user!,
          is_banned: Boolean(freshUser.is_banned),
          ...freshExtra,
          ...(freshExtra.gender === 'female' ? { avatar_url: '', phone: '' } : {}),
        },
      });
      return;
    }
    res.json({ user: req.user });
  });

  app.patch('/api/auth/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const {
        full_name,
        phone,
        major,
        avatar_url,
        gender,
        alias_name,
        specialty,
        skills,
        avatar_style,
        bio,
        wallet_jaib,
        wallet_floosak,
        wallet_onecash,
        wallet_kuraimi,
        primary_wallet,
      } = req.body ?? {};
      const updates: Record<string, string> = {};

      if (typeof full_name === 'string') {
        const cleanName = full_name.trim();
        if (cleanName.length < 2 || cleanName.length > 80) {
          res.status(400).json({ error: 'الاسم الكامل يجب أن يكون بين حرفين و 80 حرفاً.' });
          return;
        }
        updates.full_name = cleanName;
      }

      const nextGender: Gender =
        req.user!.role === 'student'
          ? (gender === 'female' ? 'female' : gender === 'male' ? 'male' : (req.user!.gender || 'male'))
          : 'male';

      if (typeof phone === 'string') {
        const cleanPhone = phone.trim();
        if (cleanPhone.length > 25) {
          res.status(400).json({ error: 'رقم الهاتف غير صالح.' });
          return;
        }
        // Female students' numbers are strictly private and never saved/shown publicly
        updates.phone = nextGender === 'female' ? '' : cleanPhone;
      } else if (nextGender === 'female' && req.user!.phone) {
        updates.phone = '';
      }

      // Only lead teachers or unassigned teachers may update department; department-scoped teachers cannot self-reassign.
      if (typeof major === 'string' && req.user!.role === 'teacher') {
        const cleanMajor = normalizeCategoryName(major);
        if (!cleanMajor) {
          res.status(400).json({ error: 'يرجى اختيار قسم صحيح.' });
          return;
        }
        const teacherProfilesMap = await getTeacherProfilesMap();
        const existingScope = getTeacherDepartmentScope(req.user!, teacherProfilesMap);
        if (existingScope && normalizeCategoryName(existingScope) !== cleanMajor) {
          res.status(403).json({ error: 'لا يمكن تغيير القسم المعين لك إلا من المالك أو المشرفة العامة.' });
          return;
        }
        updates.major = cleanMajor;
      }

      let cleanAvatar: string | undefined;
      if (typeof avatar_url === 'string') {
        // Strict female privacy: female students CANNOT set a personal photo
        if (nextGender === 'female') {
          cleanAvatar = '';
        } else {
          const trimmed = avatar_url.trim();
          if (!isSafeHttpUrl(trimmed)) {
            res.status(400).json({ error: 'رابط الصورة الشخصية غير صالح.' });
            return;
          }
          cleanAvatar = trimmed;
        }
      }

      let updatedUser = req.user!;
      if (Object.keys(updates).length > 0 || cleanAvatar !== undefined) {
        const payload = cleanAvatar !== undefined ? { ...updates, avatar_url: cleanAvatar } : updates;
        let { data: updated, error } = await supabase
          .from('users')
          .update(payload)
          .eq('id', req.user!.id)
          .select('id, username, full_name, phone, major, role, is_banned, created_at')
          .single();

        if (error && (error.code === '42703' || error.message?.includes('avatar_url'))) {
          if (Object.keys(updates).length > 0) {
            const retryRes = await supabase
              .from('users')
              .update(updates)
              .eq('id', req.user!.id)
              .select('id, username, full_name, phone, major, role, is_banned, created_at')
              .single();
            updated = retryRes.data;
            error = retryRes.error;
          } else {
            updated = req.user!;
            error = null;
          }
        }

        if (error || !updated) {
          res.status(500).json({ error: 'تعذر تحديث بيانات الحساب.' });
          return;
        }

        if (cleanAvatar !== undefined) {
          await saveAvatarToMap(req.user!.id, cleanAvatar);
        }

        const avatarMap = await getAvatarMap();
        updatedUser = {
          ...(updated as SafeUser),
          avatar_url:
            nextGender === 'female'
              ? ''
              : (cleanAvatar !== undefined ? cleanAvatar : (req.user!.avatar_url || avatarMap[req.user!.id] || '')),
        };
      }

      if (req.user!.role === 'student') {
        const profilesMap = await getStudentProfilesMap();
        const existingExtra = resolveStudentProfile(updatedUser, profilesMap);
        const cleanSpecialty: TalentSpecialty = TALENT_SPECIALTIES.includes(specialty)
          ? specialty
          : existingExtra.specialty;
        const cleanSkills = Array.isArray(skills)
          ? skills.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
          : typeof skills === 'string'
          ? skills.split(/[،,]+/).map((s) => s.trim()).filter(Boolean).slice(0, 8)
          : existingExtra.skills;
        const cleanAlias =
          nextGender === 'female'
            ? (typeof alias_name === 'string' && alias_name.trim()
                ? alias_name.trim().slice(0, 40)
                : existingExtra.alias_name || toPseudonym(updatedUser.full_name))
            : updatedUser.full_name;
        const sanitizeWalletNum = (val: unknown, fallback: string): string => {
          if (typeof val !== 'string') return fallback;
          return val.trim().slice(0, 30);
        };
        const nextJaib = sanitizeWalletNum(wallet_jaib, existingExtra.wallet_jaib || '');
        const nextFloosak = sanitizeWalletNum(wallet_floosak, existingExtra.wallet_floosak || '');
        const nextOnecash = sanitizeWalletNum(wallet_onecash, existingExtra.wallet_onecash || '');
        const nextKuraimi = sanitizeWalletNum(wallet_kuraimi, existingExtra.wallet_kuraimi || '');

        let nextPrimaryWallet: WalletType | '' = existingExtra.primary_wallet || '';
        if (typeof primary_wallet === 'string') {
          const trimmedWallet = primary_wallet.trim();
          if (!trimmedWallet) {
            nextPrimaryWallet = '';
          } else if (WALLET_TYPES.includes(trimmedWallet as WalletType)) {
            nextPrimaryWallet = trimmedWallet as WalletType;
          } else {
            res.status(400).json({ error: 'نوع المحفظة الأساسية غير صالح.' });
            return;
          }
        }

        const nextExtra: StudentProfileExtra = {
          gender: nextGender,
          alias_name: cleanAlias,
          specialty: cleanSpecialty,
          skills: cleanSkills.length > 0 ? cleanSkills : existingExtra.skills,
          avatar_style: avatar_style === 'initial' ? 'initial' : avatar_style === 'hijab' ? 'hijab' : existingExtra.avatar_style,
          bio: typeof bio === 'string' ? bio.trim().slice(0, 400) : existingExtra.bio,
          wallet_jaib: nextJaib,
          wallet_floosak: nextFloosak,
          wallet_onecash: nextOnecash,
          wallet_kuraimi: nextKuraimi,
          primary_wallet: nextPrimaryWallet,
          commission_paused: Boolean(existingExtra.commission_paused),
        };
        await saveStudentProfileExtra(req.user!.id, nextExtra);
        updatedUser = { ...updatedUser, ...nextExtra, ...(nextGender === 'female' ? { avatar_url: '', phone: '' } : {}) };
      }

      res.json({ user: updatedUser });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء تحديث الحساب.' });
    }
  });

  // Public live platform statistics from Supabase (real students excluding demo/admin, and completed orders)
  app.get('/api/public-stats', async (_req: Request, res: Response) => {
    try {
      const [studentsRes, ordersRes] = await Promise.all([
        supabase
          .from('users')
          .select('id, username, role')
          .eq('role', 'student'),
        supabase
          .from('orders')
          .select('id, status'),
      ]);

      if (studentsRes.error && !isMissingTableError(studentsRes.error)) {
        res.status(500).json({ error: 'تعذر تحميل إحصائيات الطلاب.' });
        return;
      }
      if (ordersRes.error && !isMissingTableError(ordersRes.error)) {
        res.status(500).json({ error: 'تعذر تحميل إحصائيات الطلبات.' });
        return;
      }

      const realStudents = (studentsRes.data ?? []).filter((u) => {
        const uname = (u.username || '').trim().toLowerCase();
        const uid = (u.id || '').trim().toLowerCase();
        return (
          u.role === 'student' &&
          !uname.startsWith('legacy_demo-') &&
          !uname.startsWith('demo_') &&
          !uid.startsWith('demo-student-')
        );
      });

      const completedOrders = (ordersRes.data ?? []).filter((o) => isDeliveredStatus(o.status));

      res.json({
        studentsCount: realStudents.length,
        completedOrdersCount: completedOrders.length,
        privacyPercentage: 100,
      });
    } catch {
      res.status(500).json({ error: 'تعذر تحميل الإحصائيات العامة.' });
    }
  });

  // Public works feed (supports category, search in title/description/student_name, and sort) with strict female privacy
  app.get('/api/works', async (req: Request, res: Response) => {
    try {
      await ensureLegacyStudentsLinked();
      const category = normalizeCategoryName(typeof req.query.category === 'string' ? req.query.category : '');
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const sort = typeof req.query.sort === 'string' ? req.query.sort.trim() : 'newest';
      const realOnly = req.query.realOnly === '1';

      const [worksRes, demoWorksRaw, demoOrders, profilesMap, workCategoriesMap] = await Promise.all([
        supabase
          .from('works')
          .select('id, user_id, student_name, title, description, price, category, image_url, file_url, created_at')
          .order('created_at', { ascending: false }),
        getDemoWorks(),
        getDemoOrders(),
        getStudentProfilesMap(),
        getWorkCategoriesMap(),
      ]);

      const { data: works, error } = worksRes;
      if (error && !isMissingTableError(error)) {
        res.status(500).json({ error: 'تعذر تحميل الأعمال من قاعدة البيانات.' });
        return;
      }

      const workList = (works ?? []).map((w) => ({
        ...w,
        category: workCategoriesMap[w.id] || w.category,
      }));
      const userIds = Array.from(
        new Set([
          ...workList.map((w) => w.user_id).filter(Boolean),
          ...demoWorksRaw.map((d) => d.user_id).filter((uid) => uid && !uid.startsWith('demo-student-')),
        ])
      );
      const workIds = workList.map((w) => w.id);

      const userMap = new Map<string, { username: string; full_name: string; phone: string; major: string; is_banned: boolean }>();
      const [authorsRes, avatarMap, allReviews, ordersRes] = await Promise.all([
        userIds.length > 0
          ? supabase.from('users').select('id, username, full_name, phone, major, is_banned').in('id', userIds)
          : Promise.resolve({ data: [] as Array<{ id: string; username: string; full_name: string; phone: string; major: string; is_banned: boolean }> }),
        getAvatarMap(),
        getAllReviews(),
        workIds.length > 0
          ? supabase.from('orders').select('work_id, status').in('work_id', workIds)
          : Promise.resolve({ data: [] as Array<{ work_id: string; status: string }> }),
      ]);

      for (const author of authorsRes.data ?? []) {
        userMap.set(author.id, {
          username: author.username || '',
          full_name: author.full_name || '',
          phone: author.phone || '',
          major: author.major || '',
          is_banned: Boolean(author.is_banned),
        });
      }

      const reviewAgg = new Map<string, { sum: number; count: number }>();
      for (const rev of allReviews) {
        const cur = reviewAgg.get(rev.work_id) || { sum: 0, count: 0 };
        cur.sum += Number(rev.rating) || 0;
        cur.count += 1;
        reviewAgg.set(rev.work_id, cur);
      }

      const completedAgg = new Map<string, number>();
      for (const ord of [...(ordersRes.data ?? []), ...demoOrders]) {
        if (isDeliveredStatus(ord.status)) {
          completedAgg.set(ord.work_id, (completedAgg.get(ord.work_id) || 0) + 1);
        }
      }

      const realEnriched = workList
        .filter((w) => !userMap.get(w.user_id)?.is_banned)
        .map((w) => {
          const author = userMap.get(w.user_id);
          const profile = resolveStudentProfile(
            { id: w.user_id, full_name: author?.full_name || w.student_name, major: author?.major || w.category },
            profilesMap
          );
          const isFemale = profile.gender === 'female';
          const rev = reviewAgg.get(w.id);
          const reviewsCount = rev ? rev.count : 0;
          const avgRating = rev && rev.count > 0 ? Number((rev.sum / rev.count).toFixed(1)) : 0;
          return {
            ...w,
            student_name: isFemale ? profile.alias_name : (author?.full_name || w.student_name),
            student_phone: isFemale ? '' : (author?.phone || ''),
            student_major: author?.major || w.category,
            student_avatar: isFemale ? '' : (avatarMap[w.user_id] || ''),
            student_gender: profile.gender,
            student_specialty: profile.specialty,
            student_avatar_style: profile.avatar_style,
            avg_rating: avgRating,
            reviews_count: reviewsCount,
            completed_orders_count: completedAgg.get(w.id) || 0,
            is_demo: false,
          };
        });

      const filteredDemos = demoWorksRaw
        .filter((d) => !userMap.get(d.user_id)?.is_banned)
        .map(sanitizeDemoWork);

      const demoEnriched = filteredDemos.map((d) => {
        const author = userMap.get(d.user_id);
        const profile = author
          ? resolveStudentProfile({ id: d.user_id, full_name: author.full_name, major: author.major }, profilesMap)
          : null;
        const isFemale = profile ? profile.gender === 'female' : d.student_gender === 'female';
        const extraRev = reviewAgg.get(d.id);
        const totalReviews = d.reviews_count + (extraRev ? extraRev.count : 0);
        const avgRating =
          extraRev && extraRev.count > 0
            ? Number(((d.avg_rating * d.reviews_count + extraRev.sum) / totalReviews).toFixed(1))
            : d.avg_rating;
        return {
          ...d,
          student_name: profile ? (isFemale ? profile.alias_name : author!.full_name) : d.student_name,
          student_phone: isFemale ? '' : (author?.phone || d.student_phone),
          student_major: author?.major || d.student_major,
          student_avatar: isFemale ? '' : (avatarMap[d.user_id] || ''),
          student_gender: profile ? profile.gender : d.student_gender,
          student_specialty: profile ? profile.specialty : d.student_specialty,
          student_avatar_style: profile ? profile.avatar_style : d.student_avatar_style,
          avg_rating: avgRating,
          reviews_count: totalReviews,
          completed_orders_count: d.completed_orders_count + (completedAgg.get(d.id) || 0),
        };
      });

      const filteredRealEnriched = realOnly
        ? realEnriched.filter((w) => {
            const uname = (userMap.get(w.user_id)?.username || '').toLowerCase();
            return !uname.startsWith('legacy_demo-') && !uname.startsWith('demo_');
          })
        : realEnriched;

      let enriched = realOnly ? [...filteredRealEnriched] : [...filteredRealEnriched, ...demoEnriched];
      if (category) {
        enriched = enriched.filter((w) => normalizeCategoryName(w.category) === category);
      }

      if (search) {
        const lower = search.toLowerCase();
        enriched = enriched.filter(
          (w) =>
            w.title.toLowerCase().includes(lower) ||
            w.description.toLowerCase().includes(lower) ||
            w.student_name.toLowerCase().includes(lower)
        );
      }

      if (sort === 'cheapest') {
        enriched.sort((a, b) => Number(a.price) - Number(b.price));
      } else if (sort === 'expensive') {
        enriched.sort((a, b) => Number(b.price) - Number(a.price));
      } else if (sort === 'top_rated') {
        enriched.sort(
          (a, b) =>
            (b.avg_rating || 0) - (a.avg_rating || 0) ||
            (b.reviews_count || 0) - (a.reviews_count || 0) ||
            (b.completed_orders_count || 0) - (a.completed_orders_count || 0)
        );
      }

      res.json({ works: enriched });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء جلب الأعمال.' });
    }
  });

  // Public single work detail (strict female privacy: no phone, no personal avatar, pseudonym only)
  app.get('/api/works/:id', async (req: Request, res: Response) => {
    try {
      await ensureLegacyStudentsLinked();
      const { id } = req.params;

      if (id.startsWith('demo-work-')) {
        const [demoWorks, allReviews, demoOrders, profilesMap, avatarMap] = await Promise.all([
          getDemoWorks(),
          getAllReviews(),
          getDemoOrders(),
          getStudentProfilesMap(),
          getAvatarMap(),
        ]);
        const foundDemo = demoWorks.find((d) => d.id === id);
        if (!foundDemo) {
          res.status(404).json({ error: 'العمل غير موجود أو تم حذفه.' });
          return;
        }
        const demoWork = sanitizeDemoWork(foundDemo);
        let author: { full_name: string; phone: string; major: string; is_banned: boolean } | null = null;
        if (!demoWork.user_id.startsWith('demo-student-')) {
          const { data: u } = await supabase
            .from('users')
            .select('full_name, phone, major, is_banned')
            .eq('id', demoWork.user_id)
            .maybeSingle();
          author = u ?? null;
        }
        if (author?.is_banned) {
          res.status(404).json({ error: 'هذا العمل غير متاح حالياً.' });
          return;
        }
        const profile = author
          ? resolveStudentProfile({ id: demoWork.user_id, full_name: author.full_name, major: author.major }, profilesMap)
          : null;
        const isFemale = profile ? profile.gender === 'female' : demoWork.student_gender === 'female';

        const workReviews = allReviews.filter((r) => r.work_id === demoWork.id);
        const extraSum = workReviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
        const totalReviews = demoWork.reviews_count + workReviews.length;
        const avgRating =
          workReviews.length > 0
            ? Number(((demoWork.avg_rating * demoWork.reviews_count + extraSum) / totalReviews).toFixed(1))
            : demoWork.avg_rating;
        const extraCompleted = demoOrders.filter(
          (o) => o.work_id === demoWork.id && isDeliveredStatus(o.status)
        ).length;

        res.json({
          work: {
            ...demoWork,
            student_name: profile ? (isFemale ? profile.alias_name : author!.full_name) : demoWork.student_name,
            student_phone: isFemale ? '' : (author?.phone || demoWork.student_phone),
            student_major: author?.major || demoWork.student_major,
            student_avatar: isFemale ? '' : (avatarMap[demoWork.user_id] || ''),
            student_gender: profile ? profile.gender : demoWork.student_gender,
            student_specialty: profile ? profile.specialty : demoWork.student_specialty,
            student_avatar_style: profile ? profile.avatar_style : demoWork.student_avatar_style,
            avg_rating: avgRating,
            reviews_count: totalReviews,
            completed_orders_count: demoWork.completed_orders_count + extraCompleted,
          },
          reviews: workReviews,
        });
        return;
      }

      const { data: work, error } = await supabase
        .from('works')
        .select('id, user_id, student_name, title, description, price, category, image_url, file_url, created_at')
        .eq('id', id)
        .maybeSingle();

      if (error) {
        if (isMissingTableError(error)) {
          res.status(503).json({ setupRequired: true, error: 'قاعدة البيانات غير مهيأة.' });
          return;
        }
        res.status(400).json({ error: 'معرف العمل غير صالح.' });
        return;
      }

      if (!work) {
        res.status(404).json({ error: 'العمل غير موجود أو تم حذفه.' });
        return;
      }

      const [authorRes, avatarMap, allReviews, ordersRes, profilesMap, workCategoriesMap] = await Promise.all([
        supabase.from('users').select('full_name, phone, major, is_banned').eq('id', work.user_id).maybeSingle(),
        getAvatarMap(),
        getAllReviews(),
        supabase.from('orders').select('id, status').eq('work_id', work.id),
        getStudentProfilesMap(),
        getWorkCategoriesMap(),
      ]);

      const author = authorRes.data;
      if (author?.is_banned) {
        res.status(404).json({ error: 'هذا العمل غير متاح حالياً.' });
        return;
      }

      const resolvedCategory = workCategoriesMap[work.id] || work.category;
      const profile = resolveStudentProfile(
        { id: work.user_id, full_name: author?.full_name || work.student_name, major: author?.major || resolvedCategory },
        profilesMap
      );
      const isFemale = profile.gender === 'female';

      const workReviews = allReviews.filter((r) => r.work_id === work.id);
      const reviewsCount = workReviews.length;
      const avgRating =
        reviewsCount > 0
          ? Number((workReviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0) / reviewsCount).toFixed(1))
          : 0;
      const completedOrdersCount = (ordersRes.data ?? []).filter((o) => isDeliveredStatus(o.status)).length;

      res.json({
        work: {
          ...work,
          category: resolvedCategory,
          student_name: isFemale ? profile.alias_name : (author?.full_name || work.student_name),
          student_phone: isFemale ? '' : (author?.phone || ''),
          student_major: author?.major || resolvedCategory,
          student_avatar: isFemale ? '' : (avatarMap[work.user_id] || ''),
          student_gender: profile.gender,
          student_specialty: profile.specialty,
          student_avatar_style: profile.avatar_style,
          avg_rating: avgRating,
          reviews_count: reviewsCount,
          completed_orders_count: completedOrdersCount,
        },
        reviews: workReviews,
      });
    } catch {
      res.status(500).json({ error: 'تعذر تحميل تفاصيل العمل.' });
    }
  });

  // Create work (student only - auto-accepts all UI departments, specialties, and custom categories)
  app.post('/api/works', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (req.user!.role !== 'student') {
        res.status(403).json({ error: 'نشر الأعمال متاح لحسابات الطلاب فقط.' });
        return;
      }
      if (req.user!.commission_paused) {
        res.status(403).json({
          error: 'انتهت مهلة الدفع، تواصل مع الإدارة — حسابك موقوف مؤقتاً حتى سداد نسبة الموقع (10%) ورفع صورة التحويل.',
        });
        return;
      }

      const { title, description, price, image_url, file_url, category } = req.body ?? {};
      const requestedCategory = typeof category === 'string' ? normalizeCategoryName(category) : '';
      const studentFallbackCategory =
        normalizeCategoryName(req.user!.major || '') ||
        normalizeCategoryName(req.user!.specialty || '') ||
        CATEGORIES[0];
      const finalCategory = requestedCategory || studentFallbackCategory;

      const cleanTitle = typeof title === 'string' ? title.trim() : '';
      const cleanDesc = typeof description === 'string' ? description.trim() : '';
      const numericPrice = Number(price);
      const cleanImageUrl = typeof image_url === 'string' ? image_url.trim() : '';
      const cleanFileUrl = typeof file_url === 'string' ? file_url.trim() : '';

      if (cleanTitle.length < 3 || cleanTitle.length > 120) {
        res.status(400).json({ error: 'اسم العمل يجب أن يكون بين 3 و 120 حرفاً.' });
        return;
      }
      if (cleanDesc.length < 10 || cleanDesc.length > 3000) {
        res.status(400).json({ error: 'وصف العمل يجب أن لا يقل عن 10 أحرف.' });
        return;
      }
      if (!Number.isFinite(numericPrice) || numericPrice < 0) {
        res.status(400).json({ error: 'يرجى إدخال سعر صحيح بالريال اليمني.' });
        return;
      }
      if (!isSafeHttpUrl(cleanImageUrl) || !isSafeHttpUrl(cleanFileUrl)) {
        res.status(400).json({ error: 'روابط الملفات غير صالحة.' });
        return;
      }

      const isFemale = req.user!.gender === 'female';
      const displayAuthorName = isFemale
        ? (req.user!.alias_name || toPseudonym(req.user!.full_name))
        : req.user!.full_name;

      const { data: inserted, error } = await insertWorkRecord({
        user_id: req.user!.id,
        student_name: displayAuthorName,
        title: cleanTitle,
        description: cleanDesc,
        price: numericPrice,
        category: finalCategory,
        image_url: cleanImageUrl,
        file_url: cleanFileUrl,
      });

      if (error || !inserted) {
        res.status(500).json({ error: error?.message || 'تعذر نشر العمل في قاعدة البيانات.' });
        return;
      }

      res.status(201).json({
        work: {
          ...inserted,
          category: finalCategory,
          student_name: displayAuthorName,
          student_phone: isFemale ? '' : (req.user!.phone || ''),
          student_avatar: isFemale ? '' : (req.user!.avatar_url || ''),
          student_gender: req.user!.gender || (isFemale ? 'female' : 'male'),
          student_specialty: req.user!.specialty,
          student_avatar_style: req.user!.avatar_style,
        },
      });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء نشر العمل.' });
    }
  });

  // Update own work (student owner only - supports both regular and linked legacy demo works)
  app.patch('/api/works/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (req.user!.commission_paused) {
        res.status(403).json({
          error: 'انتهت مهلة الدفع، تواصل مع الإدارة — حسابك موقوف مؤقتاً حتى سداد نسبة الموقع (10%) وتأكيد الإدارة.',
        });
        return;
      }
      const { id } = req.params;
      const { title, description, price, image_url, file_url, category } = req.body ?? {};
      const cleanTitle = typeof title === 'string' ? title.trim() : '';
      const cleanDesc = typeof description === 'string' ? description.trim() : '';
      const numericPrice = Number(price);
      const cleanImageUrl = typeof image_url === 'string' ? image_url.trim() : '';
      const cleanFileUrl = typeof file_url === 'string' ? file_url.trim() : '';
      const cleanCategory = typeof category === 'string' ? normalizeCategoryName(category) : '';

      if (cleanTitle.length < 3 || cleanTitle.length > 120) {
        res.status(400).json({ error: 'اسم العمل يجب أن يكون بين 3 و 120 حرفاً.' });
        return;
      }
      if (cleanDesc.length < 10 || cleanDesc.length > 3000) {
        res.status(400).json({ error: 'وصف العمل يجب أن لا يقل عن 10 أحرف.' });
        return;
      }
      if (!Number.isFinite(numericPrice) || numericPrice < 0) {
        res.status(400).json({ error: 'يرجى إدخال سعر صحيح بالريال اليمني.' });
        return;
      }
      if (!isSafeHttpUrl(cleanImageUrl) || !isSafeHttpUrl(cleanFileUrl)) {
        res.status(400).json({ error: 'روابط الملفات غير صالحة.' });
        return;
      }

      if (id.startsWith('demo-work-')) {
        const current = await getDemoWorks();
        const idx = current.findIndex((w) => w.id === id);
        if (idx === -1) {
          res.status(404).json({ error: 'العمل غير موجود.' });
          return;
        }
        if (current[idx].user_id !== req.user!.id) {
          res.status(403).json({ error: 'لا تملك صلاحية تعديل هذا العمل.' });
          return;
        }
        current[idx] = {
          ...current[idx],
          title: cleanTitle,
          description: cleanDesc,
          price: numericPrice,
          ...(cleanCategory ? { category: cleanCategory as (typeof CATEGORIES)[number] } : {}),
          image_url: cleanImageUrl || current[idx].image_url,
          file_url: cleanFileUrl,
        };
        await saveDemoWorks(current);
        res.json({ work: sanitizeDemoWork(current[idx]) });
        return;
      }

      const { data: existing, error: findErr } = await supabase
        .from('works')
        .select('id, user_id, category')
        .eq('id', id)
        .maybeSingle();

      if (findErr || !existing) {
        res.status(404).json({ error: 'العمل غير موجود.' });
        return;
      }

      if (existing.user_id !== req.user!.id) {
        res.status(403).json({ error: 'لا تملك صلاحية تعديل هذا العمل.' });
        return;
      }

      const updateFields: Record<string, string | number> = {
        title: cleanTitle,
        description: cleanDesc,
        price: numericPrice,
        image_url: cleanImageUrl,
        file_url: cleanFileUrl,
      };
      if (cleanCategory) {
        updateFields.category = cleanCategory;
      }

      const { data: updated, error: updateErr } = await updateWorkRecord(id, updateFields);

      if (updateErr || !updated) {
        res.status(500).json({ error: updateErr?.message || 'تعذر تعديل العمل.' });
        return;
      }

      const workCategoriesMap = await getWorkCategoriesMap();
      res.json({
        work: {
          ...updated,
          category: cleanCategory || workCategoriesMap[id] || updated.category,
        },
      });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء تعديل العمل.' });
    }
  });

  // Delete own work (or admin - supports both regular and linked legacy demo works)
  app.delete('/api/works/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const isAdmin = req.user!.role === 'owner' || req.user!.role === 'teacher';

      if (id.startsWith('demo-work-')) {
        const current = await getDemoWorks();
        const found = current.find((w) => w.id === id);
        if (!found) {
          res.status(404).json({ error: 'العمل غير موجود.' });
          return;
        }
        if (found.user_id !== req.user!.id && !isAdmin) {
          res.status(403).json({ error: 'لا تملك صلاحية حذف هذا العمل.' });
          return;
        }
        await saveDemoWorks(current.filter((w) => w.id !== id));
        res.json({ ok: true });
        return;
      }

      const { data: existing, error: findErr } = await supabase
        .from('works')
        .select('id, user_id')
        .eq('id', id)
        .maybeSingle();

      if (findErr || !existing) {
        res.status(404).json({ error: 'العمل غير موجود.' });
        return;
      }

      if (existing.user_id !== req.user!.id && !isAdmin) {
        res.status(403).json({ error: 'لا تملك صلاحية حذف هذا العمل.' });
        return;
      }

      const { error: delErr } = await supabase.from('works').delete().eq('id', id);
      if (delErr) {
        res.status(500).json({ error: 'تعذر حذف العمل.' });
        return;
      }
      await removeWorkCategoryExact(id);

      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء حذف العمل.' });
    }
  });

  // Upload file to Supabase Storage bucket 'gti-files'
  app.post('/api/upload', requireAuth, upload.single('file'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'لم يتم اختيار أي ملف للرفع.' });
        return;
      }

      const ext = path.extname(file.originalname).toLowerCase();
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        res.status(400).json({
          error: 'صيغة الملف غير مدعومة. الصيغ المسموحة: صور، PDF، فيديو، ZIP/RAR، مستندات.',
        });
        return;
      }

      const safeUuid = crypto.randomBytes(6).toString('hex');
      const asciiBase = path
        .basename(file.originalname, ext)
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 32) || 'file';
      const storagePath = `${req.user!.id}/${Date.now()}-${safeUuid}-${asciiBase}${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('gti-files')
        .upload(storagePath, file.buffer, {
          contentType: file.mimetype || 'application/octet-stream',
          upsert: false,
        });

      if (uploadError) {
        res.status(500).json({
          error: `تعذر رفع الملف إلى مساحة gti-files: ${uploadError.message}`,
        });
        return;
      }

      const { data: publicUrlData } = supabase.storage.from('gti-files').getPublicUrl(storagePath);

      res.status(201).json({
        url: publicUrlData.publicUrl,
        path: storagePath,
        name: file.originalname,
        size: file.size,
        mimeType: file.mimetype,
      });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء رفع الملف.' });
    }
  });

  // List student's uploaded files in gti-files bucket
  app.get('/api/my-files', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const folder = req.user!.id;
      const { data, error } = await supabase.storage.from('gti-files').list(folder, {
        limit: 100,
        sortBy: { column: 'created_at', order: 'desc' },
      });

      if (error) {
        res.status(500).json({ error: `تعذر قراءة الملفات من gti-files: ${error.message}` });
        return;
      }

      const files = (data ?? [])
        .filter((item) => item.name && item.name !== '.emptyFolderPlaceholder')
        .map((item) => {
          const fullPath = `${folder}/${item.name}`;
          const { data: urlData } = supabase.storage.from('gti-files').getPublicUrl(fullPath);
          return {
            name: item.name,
            path: fullPath,
            url: urlData.publicUrl,
            size: item.metadata?.size ?? 0,
            mimeType: item.metadata?.mimetype ?? '',
            created_at: item.created_at ?? '',
          };
        });

      res.json({ files });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء جلب ملفاتك.' });
    }
  });

  // Delete student's own file from gti-files bucket
  app.delete('/api/my-files', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const filePath = typeof req.body?.path === 'string' ? req.body.path.trim() : '';
      const expectedPrefix = `${req.user!.id}/`;

      if (!filePath || !filePath.startsWith(expectedPrefix) || filePath.includes('..')) {
        res.status(403).json({ error: 'لا تملك صلاحية حذف هذا الملف.' });
        return;
      }

      const { data: urlData } = supabase.storage.from('gti-files').getPublicUrl(filePath);
      const publicUrl = urlData.publicUrl;

      const { error } = await supabase.storage.from('gti-files').remove([filePath]);
      if (error) {
        res.status(500).json({ error: `تعذر حذف الملف: ${error.message}` });
        return;
      }

      // Clear references in works if deleted file was attached
      await supabase
        .from('works')
        .update({ file_url: '' })
        .eq('user_id', req.user!.id)
        .eq('file_url', publicUrl);

      await supabase
        .from('works')
        .update({ image_url: '' })
        .eq('user_id', req.user!.id)
        .eq('image_url', publicUrl);

      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء حذف الملف.' });
    }
  });

  // Student's own works + overall rating/order stats (includes linked legacy works)
  app.get('/api/my-works', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      await ensureLegacyStudentsLinked();
      const [worksRes, demoWorksRaw, demoOrders, workCategoriesMap] = await Promise.all([
        supabase
          .from('works')
          .select('*')
          .eq('user_id', req.user!.id)
          .order('created_at', { ascending: false }),
        getDemoWorks(),
        getDemoOrders(),
        getWorkCategoriesMap(),
      ]);

      if (worksRes.error) {
        res.status(500).json({ error: 'تعذر تحميل أعمالك.' });
        return;
      }

      const realWorks = (worksRes.data ?? []).map((w) => ({
        ...w,
        category: workCategoriesMap[w.id] || w.category,
        is_demo: false,
      }));
      const linkedDemoWorks = demoWorksRaw
        .filter((d) => d.user_id === req.user!.id)
        .map(sanitizeDemoWork);

      const myWorks = [...realWorks, ...linkedDemoWorks];
      const realWorkIds = realWorks.map((w) => w.id);
      const demoWorkIds = linkedDemoWorks.map((w) => w.id);
      const allWorkIds = myWorks.map((w) => w.id);

      const [allReviews, ordersRes] = await Promise.all([
        getAllReviews(),
        realWorkIds.length > 0
          ? supabase.from('orders').select('id, work_id, status').in('work_id', realWorkIds)
          : Promise.resolve({ data: [] as Array<{ id: string; work_id: string; status: string }> }),
      ]);

      const myReviews = allReviews.filter((r) => r.student_id === req.user!.id || allWorkIds.includes(r.work_id));
      const baseDemoRevCount = linkedDemoWorks.reduce((acc, d) => acc + (d.reviews_count || 0), 0);
      const baseDemoRevSum = linkedDemoWorks.reduce((acc, d) => acc + (d.avg_rating || 0) * (d.reviews_count || 0), 0);
      const reviewsCount = myReviews.length + baseDemoRevCount;
      const totalRevSum = myReviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0) + baseDemoRevSum;
      const avgRating = reviewsCount > 0 ? Number((totalRevSum / reviewsCount).toFixed(1)) : 0;

      const realOrdersList = ordersRes.data ?? [];
      const matchingDemoOrders = demoOrders.filter((o) => demoWorkIds.includes(o.work_id));
      const baseDemoCompleted = linkedDemoWorks.reduce((acc, d) => acc + (d.completed_orders_count || 0), 0);
      const completedOrdersCount =
        realOrdersList.filter((o) => isDeliveredStatus(o.status)).length +
        matchingDemoOrders.filter((o) => isDeliveredStatus(o.status)).length +
        baseDemoCompleted;

      res.json({
        works: myWorks,
        stats: {
          avg_rating: avgRating,
          reviews_count: reviewsCount,
          works_count: myWorks.length,
          orders_count: realOrdersList.length + matchingDemoOrders.length,
          completed_orders_count: completedOrdersCount,
        },
      });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء جلب أعمالك.' });
    }
  });

  // Orders placed on student's own works (includes linked legacy work orders)
  app.get('/api/my-orders', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      await ensureLegacyStudentsLinked();
      const [worksRes, demoWorksRaw, demoOrders] = await Promise.all([
        supabase.from('works').select('id').eq('user_id', req.user!.id),
        getDemoWorks(),
        getDemoOrders(),
      ]);

      if (worksRes.error) {
        res.status(500).json({ error: 'تعذر تحميل الطلبات.' });
        return;
      }

      const realWorkIds = (worksRes.data ?? []).map((w) => w.id);
      const demoWorkIds = demoWorksRaw.filter((d) => d.user_id === req.user!.id).map((d) => d.id);

      const [ordersRes, allReviews] = await Promise.all([
        realWorkIds.length > 0
          ? supabase
              .from('orders')
              .select('*')
              .in('work_id', realWorkIds)
              .order('created_at', { ascending: false })
          : Promise.resolve({ data: [], error: null }),
        getAllReviews(),
      ]);

      if (ordersRes.error) {
        res.status(500).json({ error: 'تعذر تحميل الطلبات الواردة.' });
        return;
      }

      const reviewedOrderIds = new Set(allReviews.map((r) => r.order_id));
      const realNormalized = (ordersRes.data ?? []).map((row) => ({
        ...normalizeOrderRow(row),
        has_review: reviewedOrderIds.has(row.id),
      }));
      const demoNormalized = demoOrders
        .filter((o) => demoWorkIds.includes(o.work_id))
        .map((row) => ({
          ...normalizeOrderRow(row),
          has_review: reviewedOrderIds.has(row.id),
        }));

      const combined = [...realNormalized, ...demoNormalized].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      res.json({ orders: combined });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء جلب الطلبات.' });
    }
  });

  // Student updates order status for their own work
  app.patch('/api/my-orders/:id/status', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const status = typeof req.body?.status === 'string' ? req.body.status.trim() : '';

      if (!ORDER_STATUSES.includes(status as (typeof ORDER_STATUSES)[number])) {
        res.status(400).json({ error: 'حالة الطلب غير صالحة.' });
        return;
      }

      const isAdmin = req.user!.role === 'owner' || req.user!.role === 'teacher';

      if (id.startsWith('demo-order-')) {
        const [demoOrders, demoWorks] = await Promise.all([getDemoOrders(), getDemoWorks()]);
        const targetIdx = demoOrders.findIndex((o) => o.id === id);
        if (targetIdx === -1) {
          res.status(404).json({ error: 'الطلب غير موجود.' });
          return;
        }
        const linkedWork = demoWorks.find((w) => w.id === demoOrders[targetIdx].work_id);
        if (!isAdmin && linkedWork?.user_id !== req.user!.id) {
          res.status(403).json({ error: 'لا تملك صلاحية تعديل هذا الطلب.' });
          return;
        }
        demoOrders[targetIdx] = { ...demoOrders[targetIdx], status };
        await saveDemoOrders(demoOrders);
        if ((status === 'قيد التنفيذ' || isDeliveredStatus(status)) && linkedWork?.user_id) {
          const profilesMap = await getStudentProfilesMap();
          const { data: stUser } = await supabase
            .from('users')
            .select('id, full_name, major')
            .eq('id', linkedWork.user_id)
            .maybeSingle();
          const stProfile = stUser
            ? resolveStudentProfile(stUser, profilesMap)
            : { gender: linkedWork.student_gender || 'male', alias_name: linkedWork.student_name };
          await createCommissionIfEligible({
            studentId: linkedWork.user_id,
            studentName: stProfile.gender === 'female' ? stProfile.alias_name : (stUser?.full_name || linkedWork.student_name),
            studentGender: stProfile.gender,
            sourceType: 'order',
            sourceId: id,
            requestTitle: `طلب خدمة: ${linkedWork.title}`,
            rawAmount: linkedWork.price,
          });
        }
        broadcastNotification({
          userIds: linkedWork?.user_id ? [linkedWork.user_id] : [],
          roles: ['owner', 'teacher'],
          type: 'order_status',
        });
        res.json({ order: normalizeOrderRow(demoOrders[targetIdx]) });
        return;
      }

      const { data: order } = await supabase
        .from('orders')
        .select('id, work_id')
        .eq('id', id)
        .maybeSingle();

      if (!order) {
        res.status(404).json({ error: 'الطلب غير موجود.' });
        return;
      }

      const { data: work } = await supabase
        .from('works')
        .select('user_id, title, price, student_name')
        .eq('id', order.work_id)
        .maybeSingle();

      if (!isAdmin && work?.user_id !== req.user!.id) {
        res.status(403).json({ error: 'لا تملك صلاحية تعديل هذا الطلب.' });
        return;
      }

      const { data: updated, error } = await supabase
        .from('orders')
        .update({ status })
        .eq('id', id)
        .select('*')
        .single();

      if (error || !updated) {
        res.status(500).json({ error: 'تعذر تحديث حالة الطلب.' });
        return;
      }

      if ((status === 'قيد التنفيذ' || isDeliveredStatus(status)) && work?.user_id) {
        const [{ data: stUser }, profilesMap] = await Promise.all([
          supabase.from('users').select('id, full_name, major').eq('id', work.user_id).maybeSingle(),
          getStudentProfilesMap(),
        ]);
        const stProfile = resolveStudentProfile(
          { id: work.user_id, full_name: stUser?.full_name || work.student_name || '', major: stUser?.major || '' },
          profilesMap
        );
        await createCommissionIfEligible({
          studentId: work.user_id,
          studentName: stProfile.gender === 'female' ? stProfile.alias_name : (stUser?.full_name || work.student_name || 'طالب'),
          studentGender: stProfile.gender,
          sourceType: 'order',
          sourceId: updated.id,
          requestTitle: `طلب خدمة: ${work.title}`,
          rawAmount: work.price,
        });
      }

      broadcastNotification({
        userIds: work?.user_id ? [work.user_id] : [],
        roles: ['owner', 'teacher'],
        type: 'order_status',
      });
      res.json({ order: normalizeOrderRow(updated) });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء تحديث الطلب.' });
    }
  });

  // Public: Submit an order for a work (with Sana'a address)
  app.post('/api/orders', async (req: Request, res: Response) => {
    try {
      const { work_id, buyer_name, buyer_phone, buyer_address, message } = req.body ?? {};
      const cleanWorkId = typeof work_id === 'string' ? work_id.trim() : '';
      const cleanBuyerName = typeof buyer_name === 'string' ? buyer_name.trim() : '';
      const cleanBuyerPhone = typeof buyer_phone === 'string' ? buyer_phone.trim() : '';
      const cleanBuyerAddress = typeof buyer_address === 'string' ? buyer_address.trim() : '';
      const cleanMessage = typeof message === 'string' ? message.trim() : '';

      if (!cleanWorkId) {
        res.status(400).json({ error: 'معرف العمل مطلوب.' });
        return;
      }
      if (cleanBuyerName.length < 2 || cleanBuyerName.length > 80) {
        res.status(400).json({ error: 'يرجى إدخال اسم الزبون بشكل صحيح.' });
        return;
      }
      if (cleanBuyerPhone.length < 7 || cleanBuyerPhone.length > 20) {
        res.status(400).json({ error: 'يرجى إدخال رقم واتساب صحيح للتواصل.' });
        return;
      }
      if (cleanBuyerAddress.length < 3 || cleanBuyerAddress.length > 200) {
        res.status(400).json({ error: 'يرجى كتابة عنوانك في صنعاء بشكل واضح.' });
        return;
      }

      if (cleanWorkId.startsWith('demo-work-')) {
        const demoWorks = await getDemoWorks();
        const demoWork = demoWorks.find((d) => d.id === cleanWorkId);
        if (!demoWork) {
          res.status(404).json({ error: 'العمل المطلوب غير موجود.' });
          return;
        }
        const demoOrders = await getDemoOrders();
        const newDemoOrder: DemoOrderRecord = {
          id: `demo-order-${crypto.randomUUID()}`,
          work_id: demoWork.id,
          work_title: demoWork.title,
          buyer_name: cleanBuyerName,
          buyer_phone: cleanBuyerPhone,
          buyer_address: cleanBuyerAddress,
          message: cleanMessage,
          status: 'جديد',
          created_at: new Date().toISOString(),
        };
        demoOrders.unshift(newDemoOrder);
        await saveDemoOrders(demoOrders);

        const safeDemo = sanitizeDemoWork(demoWork);
        let liveName = safeDemo.student_name;
        let livePhone = safeDemo.student_phone;
        if (!safeDemo.user_id.startsWith('demo-student-')) {
          const [{ data: studentRow }, profilesMap] = await Promise.all([
            supabase.from('users').select('phone, full_name, major').eq('id', safeDemo.user_id).maybeSingle(),
            getStudentProfilesMap(),
          ]);
          if (studentRow) {
            const prof = resolveStudentProfile(
              { id: safeDemo.user_id, full_name: studentRow.full_name, major: studentRow.major },
              profilesMap
            );
            const isFemale = prof.gender === 'female';
            liveName = isFemale ? prof.alias_name : studentRow.full_name;
            livePhone = isFemale ? '' : (studentRow.phone || safeDemo.student_phone);
          }
        }

        broadcastNotification({
          userIds: demoWork.user_id ? [demoWork.user_id] : [],
          roles: ['owner', 'teacher'],
          type: 'new_order',
        });

        res.status(201).json({
          order: {
            ...newDemoOrder,
            student_id: demoWork.user_id,
            student_name: liveName,
            student_phone: livePhone,
            has_review: false,
          },
        });
        return;
      }

      const { data: work, error: workErr } = await supabase
        .from('works')
        .select('id, title, user_id, student_name')
        .eq('id', cleanWorkId)
        .maybeSingle();

      if (workErr || !work) {
        res.status(404).json({ error: 'العمل المطلوب غير موجود.' });
        return;
      }

      const baseInsert = {
        work_id: work.id,
        work_title: work.title,
        buyer_name: cleanBuyerName,
        buyer_phone: cleanBuyerPhone,
        buyer_address: cleanBuyerAddress,
        message: cleanMessage,
        status: 'جديد',
      };

      let { data: order, error: insertErr } = await supabase
        .from('orders')
        .insert(baseInsert)
        .select('*')
        .single();

      // Fallback if buyer_address column has not been added to Supabase yet
      if (insertErr && (insertErr.code === '42703' || insertErr.message?.includes('buyer_address'))) {
        const retryRes = await supabase
          .from('orders')
          .insert({
            work_id: work.id,
            work_title: work.title,
            buyer_name: cleanBuyerName,
            buyer_phone: cleanBuyerPhone,
            message: packAddressIntoMessage(cleanBuyerAddress, cleanMessage),
            status: 'جديد',
          })
          .select('*')
          .single();
        order = retryRes.data;
        insertErr = retryRes.error;
      }

      if (insertErr || !order) {
        res.status(500).json({ error: insertErr?.message || 'تعذر حفظ الطلب في قاعدة البيانات.' });
        return;
      }

      const [{ data: studentUser }, profilesMap] = await Promise.all([
        supabase
          .from('users')
          .select('phone, full_name, major')
          .eq('id', work.user_id)
          .maybeSingle(),
        getStudentProfilesMap(),
      ]);
      const profile = resolveStudentProfile(
        { id: work.user_id, full_name: studentUser?.full_name || work.student_name, major: studentUser?.major || '' },
        profilesMap
      );
      const isFemale = profile.gender === 'female';

      broadcastNotification({
        userIds: work.user_id ? [work.user_id] : [],
        roles: ['owner', 'teacher'],
        type: 'new_order',
      });

      res.status(201).json({
        order: {
          ...normalizeOrderRow(order),
          student_id: work.user_id,
          student_name: isFemale ? profile.alias_name : (studentUser?.full_name || work.student_name),
          student_phone: isFemale ? '' : (studentUser?.phone || ''),
          has_review: false,
        },
      });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء إرسال الطلب.' });
    }
  });

  // Public: Verify delivered order on a work by customer's WhatsApp phone to allow rating
  app.get('/api/orders/lookup-delivered', async (req: Request, res: Response) => {
    try {
      const workId = typeof req.query.work_id === 'string' ? req.query.work_id.trim() : '';
      const phone = typeof req.query.phone === 'string' ? req.query.phone.trim() : '';
      const phoneDigits = normalizePhoneDigits(phone);

      if (!workId || phoneDigits.length < 7) {
        res.status(400).json({ error: 'يرجى إدخال رقم الواتساب المستخدم عند الطلب للتحقق.' });
        return;
      }

      const [ordersRes, allReviews, demoOrders] = await Promise.all([
        workId.startsWith('demo-work-')
          ? Promise.resolve({ data: [] as DemoOrderRecord[] })
          : supabase
              .from('orders')
              .select('*')
              .eq('work_id', workId)
              .order('created_at', { ascending: false }),
        getAllReviews(),
        getDemoOrders(),
      ]);

      const reviewedIds = new Set(allReviews.map((r) => r.order_id));
      const candidateOrders = workId.startsWith('demo-work-')
        ? demoOrders.filter((o) => o.work_id === workId)
        : ordersRes.data ?? [];

      const matched = candidateOrders.find(
        (o) =>
          isDeliveredStatus(o.status) &&
          normalizePhoneDigits(o.buyer_phone) === phoneDigits &&
          !reviewedIds.has(o.id)
      );

      if (!matched) {
        res.status(404).json({
          error: 'لم يتم العثور على طلب بحالة "تم التسليم" لهذا الرقم، أو تم تقييمه مسبقاً.',
        });
        return;
      }

      res.json({ order: normalizeOrderRow(matched) });
    } catch {
      res.status(500).json({ error: 'تعذر التحقق من الطلب.' });
    }
  });

  // Public: Order details page (/order/:id) with privacy-safe contact & review eligibility
  app.get('/api/orders/:id', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      if (id.startsWith('demo-order-')) {
        const [demoOrders, demoWorks, allReviews] = await Promise.all([
          getDemoOrders(),
          getDemoWorks(),
          getAllReviews(),
        ]);
        const demoOrder = demoOrders.find((o) => o.id === id);
        if (!demoOrder) {
          res.status(404).json({ error: 'الطلب غير موجود.' });
          return;
        }
        const rawWork = demoWorks.find((w) => w.id === demoOrder.work_id) || null;
        const demoWork = rawWork ? sanitizeDemoWork(rawWork) : null;
        let liveName = demoWork?.student_name || '';
        let livePhone = demoWork?.student_phone || '';
        if (demoWork && !demoWork.user_id.startsWith('demo-student-')) {
          const [{ data: studentRow }, profilesMap] = await Promise.all([
            supabase.from('users').select('phone, full_name, major').eq('id', demoWork.user_id).maybeSingle(),
            getStudentProfilesMap(),
          ]);
          if (studentRow) {
            const prof = resolveStudentProfile(
              { id: demoWork.user_id, full_name: studentRow.full_name, major: studentRow.major },
              profilesMap
            );
            const isFemale = prof.gender === 'female';
            liveName = isFemale ? prof.alias_name : studentRow.full_name;
            livePhone = isFemale ? '' : (studentRow.phone || demoWork.student_phone);
          }
        }
        const existingReview = allReviews.find((r) => r.order_id === demoOrder.id) || null;
        res.json({
          order: {
            ...demoOrder,
            student_id: demoWork?.user_id || '',
            student_name: liveName,
            student_phone: livePhone,
            has_review: Boolean(existingReview),
          },
          work: demoWork,
          review: existingReview,
        });
        return;
      }

      const { data: order, error } = await supabase
        .from('orders')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (error || !order) {
        res.status(404).json({ error: 'الطلب غير موجود.' });
        return;
      }

      const [workRes, allReviews, profilesMap] = await Promise.all([
        supabase
          .from('works')
          .select('id, user_id, student_name, title, price, category')
          .eq('id', order.work_id)
          .maybeSingle(),
        getAllReviews(),
        getStudentProfilesMap(),
      ]);

      let studentPhone = '';
      let studentName = workRes.data?.student_name || '';
      let primaryWalletLabel = '';
      let primaryWalletNumber = '';
      const studentId = workRes.data?.user_id || '';
      if (studentId) {
        const { data: studentRow } = await supabase
          .from('users')
          .select('phone, full_name, major')
          .eq('id', studentId)
          .maybeSingle();
        const profile = resolveStudentProfile(
          { id: studentId, full_name: studentRow?.full_name || studentName, major: studentRow?.major || '' },
          profilesMap
        );
        const isFemale = profile.gender === 'female';
        studentPhone = isFemale ? '' : (studentRow?.phone || '');
        studentName = isFemale ? profile.alias_name : (studentRow?.full_name || studentName);
        const walletPublic = getPrimaryWalletPublicInfo(profile);
        primaryWalletLabel = walletPublic.primary_wallet_label;
        primaryWalletNumber = walletPublic.primary_wallet_number;
      }

      const existingReview = allReviews.find((r) => r.order_id === order.id) || null;

      res.json({
        order: {
          ...normalizeOrderRow(order),
          student_id: studentId,
          student_name: studentName,
          student_phone: studentPhone,
          primary_wallet_label: primaryWalletLabel,
          primary_wallet_number: primaryWalletNumber,
          has_review: Boolean(existingReview),
        },
        work: workRes.data || null,
        review: existingReview,
      });
    } catch {
      res.status(500).json({ error: 'تعذر تحميل تفاصيل الطلب.' });
    }
  });

  // Public: Submit review for a delivered order
  app.post('/api/reviews', async (req: Request, res: Response) => {
    try {
      const { order_id, work_id, rating, comment } = req.body ?? {};
      const cleanOrderId = typeof order_id === 'string' ? order_id.trim() : '';
      const cleanWorkId = typeof work_id === 'string' ? work_id.trim() : '';
      const numericRating = Math.round(Number(rating));
      const cleanComment = typeof comment === 'string' ? comment.trim() : '';

      if (!cleanOrderId || !cleanWorkId) {
        res.status(400).json({ error: 'بيانات الطلب غير مكتملة.' });
        return;
      }
      if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
        res.status(400).json({ error: 'يرجى اختيار تقييم من 1 إلى 5 نجوم.' });
        return;
      }
      if (cleanComment.length > 1000) {
        res.status(400).json({ error: 'التعليق طويل جداً.' });
        return;
      }

      let targetOrder: { id: string; work_id: string; buyer_name: string; status: string } | null = null;
      let studentId = '';

      if (cleanOrderId.startsWith('demo-order-')) {
        const [demoOrders, demoWorks] = await Promise.all([getDemoOrders(), getDemoWorks()]);
        targetOrder = demoOrders.find((o) => o.id === cleanOrderId && o.work_id === cleanWorkId) || null;
        studentId = demoWorks.find((w) => w.id === cleanWorkId)?.user_id || '';
      } else {
        const { data: order, error: orderErr } = await supabase
          .from('orders')
          .select('*')
          .eq('id', cleanOrderId)
          .maybeSingle();

        if (!orderErr && order && order.work_id === cleanWorkId) {
          targetOrder = order;
          const { data: work } = await supabase
            .from('works')
            .select('user_id')
            .eq('id', cleanWorkId)
            .maybeSingle();
          studentId = work?.user_id || '';
        }
      }

      if (!targetOrder) {
        res.status(404).json({ error: 'الطلب غير موجود لهذا العمل.' });
        return;
      }

      if (!isDeliveredStatus(targetOrder.status)) {
        res.status(400).json({ error: 'يمكن التقييم فقط بعد أن تصبح حالة الطلب "تم التسليم".' });
        return;
      }

      const existingReviews = await getAllReviews();
      if (existingReviews.some((r) => r.order_id === cleanOrderId)) {
        res.status(409).json({ error: 'تم تقييم هذا الطلب مسبقاً.' });
        return;
      }

      const created = await createReviewRecord({
        work_id: cleanWorkId,
        order_id: cleanOrderId,
        student_id: studentId,
        reviewer_name: targetOrder.buyer_name,
        rating: numericRating,
        comment: cleanComment,
      });

      if (!created) {
        res.status(500).json({ error: 'تعذر حفظ التقييم، حاول مرة أخرى.' });
        return;
      }

      res.status(201).json({ review: created });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء إرسال التقييم.' });
    }
  });

  // Public: GTI Talents Directory (/talents & /companies) with strict female privacy & unified legacy+real cards
  app.get('/api/talents', async (req: Request, res: Response) => {
    try {
      await ensureLegacyStudentsLinked();
      const specialty = typeof req.query.specialty === 'string' ? req.query.specialty.trim() : '';
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const realOnly = req.query.realOnly === '1';

      const [studentsRes, worksRes, ordersRes, allReviews, avatarMap, profilesMap, demoWorksRaw, demoOrders, workCategoriesMap] =
        await Promise.all([
          supabase
            .from('users')
            .select('id, username, full_name, major, phone, is_banned, created_at')
            .eq('role', 'student')
            .eq('is_banned', false),
          supabase.from('works').select('id, user_id, title, price, category, image_url, created_at').order('created_at', { ascending: false }),
          supabase.from('orders').select('work_id, status'),
          getAllReviews(),
          getAvatarMap(),
          getStudentProfilesMap(),
          realOnly ? Promise.resolve([] as DemoWorkRecord[]) : getDemoWorks(),
          realOnly ? Promise.resolve([] as DemoOrderRecord[]) : getDemoOrders(),
          getWorkCategoriesMap(),
        ]);

      const filteredStudentsData = realOnly
        ? (studentsRes.data ?? []).filter((s) => {
            const uname = (s.username || '').toLowerCase();
            return !uname.startsWith('legacy_demo-') && !uname.startsWith('demo_');
          })
        : (studentsRes.data ?? []);

      const realWorks = (worksRes.data ?? []).map((w) => ({
        ...w,
        category: workCategoriesMap[w.id] || w.category,
      }));
      const realStudentIds = new Set(filteredStudentsData.map((s) => s.id));

      const worksByStudent = new Map<
        string,
        Array<{ id: string; title: string; image_url: string; price: number; category: string }>
      >();
      const workOwner = new Map<string, string>();

      for (const w of realWorks) {
        workOwner.set(w.id, w.user_id);
        const arr = worksByStudent.get(w.user_id) || [];
        arr.push(w);
        worksByStudent.set(w.user_id, arr);
      }

      // Attach linked demo works to their real student accounts (never duplicate!)
      const demoWorksByRealStudent = new Map<string, DemoWorkRecord[]>();
      const orphanDemosByStudent = new Map<string, DemoWorkRecord[]>();

      for (const raw of demoWorksRaw) {
        const d = sanitizeDemoWork(raw);
        workOwner.set(d.id, d.user_id);
        if (realStudentIds.has(d.user_id)) {
          const list = demoWorksByRealStudent.get(d.user_id) || [];
          list.push(d);
          demoWorksByRealStudent.set(d.user_id, list);
          const arr = worksByStudent.get(d.user_id) || [];
          arr.push({
            id: d.id,
            title: d.title,
            image_url: d.image_url,
            price: d.price,
            category: d.category,
          });
          worksByStudent.set(d.user_id, arr);
        } else if (d.user_id.startsWith('demo-student-')) {
          const list = orphanDemosByStudent.get(d.user_id) || [];
          list.push(d);
          orphanDemosByStudent.set(d.user_id, list);
        }
      }

      const completedByStudent = new Map<string, number>();
      for (const ord of [...(ordersRes.data ?? []), ...demoOrders]) {
        if (isDeliveredStatus(ord.status)) {
          const ownerId = workOwner.get(ord.work_id);
          if (ownerId) {
            completedByStudent.set(ownerId, (completedByStudent.get(ownerId) || 0) + 1);
          }
        }
      }

      const reviewStatsByStudent = new Map<string, { sum: number; count: number }>();
      for (const rev of allReviews) {
        const ownerId = rev.student_id || workOwner.get(rev.work_id);
        if (!ownerId) continue;
        const cur = reviewStatsByStudent.get(ownerId) || { sum: 0, count: 0 };
        cur.sum += Number(rev.rating) || 0;
        cur.count += 1;
        reviewStatsByStudent.set(ownerId, cur);
      }

      const realTalents = filteredStudentsData.map((st) => {
        const profile = resolveStudentProfile(st, profilesMap);
        const isFemale = profile.gender === 'female';
        const stWorks = worksByStudent.get(st.id) || [];
        const linkedDemos = demoWorksByRealStudent.get(st.id) || [];
        const rev = reviewStatsByStudent.get(st.id);

        const baseDemoRevCount = linkedDemos.reduce((acc, d) => acc + (d.reviews_count || 0), 0);
        const baseDemoRevSum = linkedDemos.reduce((acc, d) => acc + (d.avg_rating || 0) * (d.reviews_count || 0), 0);
        const baseDemoCompleted = linkedDemos.reduce((acc, d) => acc + (d.completed_orders_count || 0), 0);

        const reviewsCount = (rev ? rev.count : 0) + baseDemoRevCount;
        const totalSum = (rev ? rev.sum : 0) + baseDemoRevSum;
        const avgRating = reviewsCount > 0 ? Number((totalSum / reviewsCount).toFixed(1)) : 0;
        const completedCount = (completedByStudent.get(st.id) || 0) + baseDemoCompleted;

        return {
          id: st.id,
          display_name: isFemale ? profile.alias_name : st.full_name,
          gender: profile.gender,
          specialty: profile.specialty,
          major: st.major,
          skills: profile.skills,
          bio: profile.bio,
          phone: isFemale ? '' : (st.phone || ''),
          avatar_url: isFemale ? '' : (avatarMap[st.id] || ''),
          avatar_style: profile.avatar_style,
          avg_rating: avgRating,
          reviews_count: reviewsCount,
          works_count: stWorks.length,
          completed_orders_count: completedCount,
          preview_works: stWorks.slice(0, 3).map((w) => ({
            id: w.id,
            title: w.title,
            image_url: w.image_url,
            price: w.price,
            category: w.category,
          })),
          is_demo: false,
        };
      });

      const orphanTalents = Array.from(orphanDemosByStudent.values()).map((items) => {
        const first = items[0];
        const isFemale = first.student_gender === 'female';
        const workIds = items.map((w) => w.id);
        const extraCompleted = demoOrders.filter((o) => workIds.includes(o.work_id) && isDeliveredStatus(o.status)).length;
        const extraReviews = allReviews.filter((r) => workIds.includes(r.work_id) || r.student_id === first.user_id);
        const totalReviews = first.reviews_count + extraReviews.length;
        const extraSum = extraReviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
        const avgRating =
          extraReviews.length > 0
            ? Number(((first.avg_rating * first.reviews_count + extraSum) / totalReviews).toFixed(1))
            : first.avg_rating;

        return {
          id: first.user_id,
          display_name: first.student_name,
          gender: first.student_gender,
          specialty: first.student_specialty,
          major: first.student_major,
          skills: first.student_skills,
          bio: '',
          phone: isFemale ? '' : first.student_phone,
          avatar_url: '',
          avatar_style: first.student_avatar_style,
          avg_rating: avgRating,
          reviews_count: totalReviews,
          works_count: items.length,
          completed_orders_count: first.completed_orders_count + extraCompleted,
          preview_works: items.slice(0, 3).map((w) => ({
            id: w.id,
            title: w.title,
            image_url: w.image_url,
            price: w.price,
            category: w.category,
          })),
          is_demo: true,
        };
      });

      let allTalents = realOnly ? [...realTalents] : [...realTalents, ...orphanTalents];

      if (specialty && TALENT_SPECIALTIES.includes(specialty as TalentSpecialty)) {
        allTalents = allTalents.filter((t) => t.specialty === specialty);
      }

      if (search) {
        const lower = search.toLowerCase();
        allTalents = allTalents.filter(
          (t) =>
            t.display_name.toLowerCase().includes(lower) ||
            t.specialty.toLowerCase().includes(lower) ||
            t.major.toLowerCase().includes(lower) ||
            t.skills.some((sk) => sk.toLowerCase().includes(lower))
        );
      }

      allTalents.sort(
        (a, b) =>
          b.avg_rating - a.avg_rating ||
          b.completed_orders_count - a.completed_orders_count ||
          b.works_count - a.works_count
      );

      res.json({ talents: allTalents });
    } catch {
      res.status(500).json({ error: 'تعذر تحميل قائمة مواهب GTI.' });
    }
  });

  // Public: Top 6 featured students ranked by rating (with strict female privacy, no duplicates)
  app.get('/api/students/top', async (_req: Request, res: Response) => {
    try {
      await ensureLegacyStudentsLinked();
      const [studentsRes, worksRes, ordersRes, allReviews, avatarMap, profilesMap, demoWorksRaw, demoOrders] = await Promise.all([
        supabase
          .from('users')
          .select('id, full_name, major, phone, is_banned')
          .eq('role', 'student')
          .eq('is_banned', false),
        supabase.from('works').select('id, user_id'),
        supabase.from('orders').select('work_id, status'),
        getAllReviews(),
        getAvatarMap(),
        getStudentProfilesMap(),
        getDemoWorks(),
        getDemoOrders(),
      ]);

      const realStudentIds = new Set((studentsRes.data ?? []).map((s) => s.id));
      const worksByStudent = new Map<string, string[]>();
      const workOwner = new Map<string, string>();
      for (const w of worksRes.data ?? []) {
        workOwner.set(w.id, w.user_id);
        const list = worksByStudent.get(w.user_id) || [];
        list.push(w.id);
        worksByStudent.set(w.user_id, list);
      }

      const demoByRealStudent = new Map<string, DemoWorkRecord[]>();
      const orphanDemos: DemoWorkRecord[] = [];
      for (const raw of demoWorksRaw) {
        const d = sanitizeDemoWork(raw);
        workOwner.set(d.id, d.user_id);
        if (realStudentIds.has(d.user_id)) {
          const arr = worksByStudent.get(d.user_id) || [];
          arr.push(d.id);
          worksByStudent.set(d.user_id, arr);
          const list = demoByRealStudent.get(d.user_id) || [];
          list.push(d);
          demoByRealStudent.set(d.user_id, list);
        } else if (d.user_id.startsWith('demo-student-')) {
          orphanDemos.push(d);
        }
      }

      const completedByStudent = new Map<string, number>();
      for (const ord of [...(ordersRes.data ?? []), ...demoOrders]) {
        if (isDeliveredStatus(ord.status)) {
          const ownerId = workOwner.get(ord.work_id);
          if (ownerId) {
            completedByStudent.set(ownerId, (completedByStudent.get(ownerId) || 0) + 1);
          }
        }
      }

      const reviewStatsByStudent = new Map<string, { sum: number; count: number }>();
      for (const rev of allReviews) {
        const ownerId = rev.student_id || workOwner.get(rev.work_id);
        if (!ownerId) continue;
        const cur = reviewStatsByStudent.get(ownerId) || { sum: 0, count: 0 };
        cur.sum += Number(rev.rating) || 0;
        cur.count += 1;
        reviewStatsByStudent.set(ownerId, cur);
      }

      const realRanked = (studentsRes.data ?? []).map((st) => {
        const profile = resolveStudentProfile(st, profilesMap);
        const isFemale = profile.gender === 'female';
        const linkedDemos = demoByRealStudent.get(st.id) || [];
        const r = reviewStatsByStudent.get(st.id);
        const baseRevCount = linkedDemos.reduce((acc, d) => acc + (d.reviews_count || 0), 0);
        const baseRevSum = linkedDemos.reduce((acc, d) => acc + (d.avg_rating || 0) * (d.reviews_count || 0), 0);
        const baseCompleted = linkedDemos.reduce((acc, d) => acc + (d.completed_orders_count || 0), 0);

        const reviewsCount = (r ? r.count : 0) + baseRevCount;
        const totalSum = (r ? r.sum : 0) + baseRevSum;
        const avgRating = reviewsCount > 0 ? Number((totalSum / reviewsCount).toFixed(1)) : 0;
        const worksCount = (worksByStudent.get(st.id) || []).length;
        const completedCount = (completedByStudent.get(st.id) || 0) + baseCompleted;
        return {
          id: st.id,
          full_name: isFemale ? profile.alias_name : st.full_name,
          major: st.major,
          phone: isFemale ? '' : (st.phone || ''),
          avatar_url: isFemale ? '' : (avatarMap[st.id] || ''),
          gender: profile.gender,
          specialty: profile.specialty,
          avatar_style: profile.avatar_style,
          avg_rating: avgRating,
          reviews_count: reviewsCount,
          works_count: worksCount,
          completed_orders_count: completedCount,
        };
      });

      const orphanRanked = orphanDemos.map((d) => ({
        id: d.user_id,
        full_name: d.student_name,
        major: d.student_major,
        phone: d.student_gender === 'female' ? '' : d.student_phone,
        avatar_url: '',
        gender: d.student_gender,
        specialty: d.student_specialty,
        avatar_style: d.student_avatar_style,
        avg_rating: d.avg_rating,
        reviews_count: d.reviews_count,
        works_count: 1,
        completed_orders_count: d.completed_orders_count,
      }));

      const ranked = [...realRanked, ...orphanRanked]
        .sort(
          (a, b) =>
            b.avg_rating - a.avg_rating ||
            b.reviews_count - a.reviews_count ||
            b.completed_orders_count - a.completed_orders_count ||
            b.works_count - a.works_count
        )
        .slice(0, 6);

      res.json({ students: ranked });
    } catch {
      res.status(500).json({ error: 'تعذر تحميل قائمة الطلاب المميزين.' });
    }
  });

  // Public: Student profile page (/student/:id) with strict female privacy (merges real + linked legacy works)
  app.get('/api/students/:id', async (req: Request, res: Response) => {
    try {
      await ensureLegacyStudentsLinked();
      const rawId = req.params.id;
      const legacyMap = await getLegacyStudentMap();
      const id = rawId.startsWith('demo-student-') && legacyMap[rawId] ? legacyMap[rawId] : rawId;

      if (id.startsWith('demo-student-')) {
        const [demoWorks, demoOrders, allReviews] = await Promise.all([
          getDemoWorks(),
          getDemoOrders(),
          getAllReviews(),
        ]);
        const studentDemoWorks = demoWorks.filter((d) => d.user_id === id).map(sanitizeDemoWork);
        if (studentDemoWorks.length === 0) {
          res.status(404).json({ error: 'حساب الطالب غير موجود.' });
          return;
        }
        const first = studentDemoWorks[0];
        const isFemale = first.student_gender === 'female';
        const workIds = studentDemoWorks.map((w) => w.id);
        const studentOrders = demoOrders.filter((o) => workIds.includes(o.work_id));
        const extraCompleted = studentOrders.filter((o) => isDeliveredStatus(o.status)).length;
        const extraReviews = allReviews.filter((r) => workIds.includes(r.work_id) || r.student_id === id);

        const totalReviews = first.reviews_count + extraReviews.length;
        const totalCompleted = first.completed_orders_count + extraCompleted;

        res.json({
          student: {
            id: first.user_id,
            full_name: first.student_name,
            major: first.student_major,
            phone: isFemale ? '' : first.student_phone,
            avatar_url: '',
            gender: first.student_gender,
            specialty: first.student_specialty,
            avatar_style: first.student_avatar_style,
            skills: first.student_skills,
            created_at: first.created_at,
            avg_rating: first.avg_rating,
            reviews_count: totalReviews,
            works_count: studentDemoWorks.length,
            orders_count: totalCompleted + studentOrders.length,
            completed_orders_count: totalCompleted,
          },
          works: studentDemoWorks,
        });
        return;
      }

      const [studentRes, worksRes, allReviews, avatarMap, profilesMap, demoWorksRaw, demoOrders, workCategoriesMap] = await Promise.all([
        supabase
          .from('users')
          .select('id, full_name, phone, major, role, is_banned, created_at')
          .eq('id', id)
          .eq('role', 'student')
          .maybeSingle(),
        supabase
          .from('works')
          .select('*')
          .eq('user_id', id)
          .order('created_at', { ascending: false }),
        getAllReviews(),
        getAvatarMap(),
        getStudentProfilesMap(),
        getDemoWorks(),
        getDemoOrders(),
        getWorkCategoriesMap(),
      ]);

      const student = studentRes.data;
      if (studentRes.error || !student || student.is_banned) {
        res.status(404).json({ error: 'حساب الطالب غير موجود.' });
        return;
      }

      const profile = resolveStudentProfile(student, profilesMap);
      const isFemale = profile.gender === 'female';

      const studentWorks = (worksRes.data ?? []).map((w) => ({
        ...w,
        category: workCategoriesMap[w.id] || w.category,
      }));
      const linkedDemos = demoWorksRaw.filter((d) => d.user_id === id).map(sanitizeDemoWork);
      const realWorkIds = studentWorks.map((w) => w.id);
      const demoWorkIds = linkedDemos.map((d) => d.id);
      const allWorkIds = [...realWorkIds, ...demoWorkIds];

      const { data: ordersData } =
        realWorkIds.length > 0
          ? await supabase.from('orders').select('id, work_id, status').in('work_id', realWorkIds)
          : { data: [] as Array<{ id: string; work_id: string; status: string }> };

      const matchingDemoOrders = demoOrders.filter((o) => demoWorkIds.includes(o.work_id));

      const completedByWork = new Map<string, number>();
      let totalCompletedOrders = linkedDemos.reduce((acc, d) => acc + (d.completed_orders_count || 0), 0);
      for (const ord of [...(ordersData ?? []), ...matchingDemoOrders]) {
        if (isDeliveredStatus(ord.status)) {
          totalCompletedOrders += 1;
          completedByWork.set(ord.work_id, (completedByWork.get(ord.work_id) || 0) + 1);
        }
      }

      const reviewsByWork = new Map<string, { sum: number; count: number }>();
      let studentReviewSum = linkedDemos.reduce((acc, d) => acc + (d.avg_rating || 0) * (d.reviews_count || 0), 0);
      let studentReviewCount = linkedDemos.reduce((acc, d) => acc + (d.reviews_count || 0), 0);
      for (const rev of allReviews) {
        if (rev.student_id === id || allWorkIds.includes(rev.work_id)) {
          studentReviewSum += Number(rev.rating) || 0;
          studentReviewCount += 1;
          const cur = reviewsByWork.get(rev.work_id) || { sum: 0, count: 0 };
          cur.sum += Number(rev.rating) || 0;
          cur.count += 1;
          reviewsByWork.set(rev.work_id, cur);
        }
      }

      const enrichedRealWorks = studentWorks.map((w) => {
        const rev = reviewsByWork.get(w.id);
        return {
          ...w,
          student_name: isFemale ? profile.alias_name : student.full_name,
          student_phone: isFemale ? '' : (student.phone || ''),
          student_major: student.major || w.category,
          student_avatar: isFemale ? '' : (avatarMap[student.id] || ''),
          student_gender: profile.gender,
          student_specialty: profile.specialty,
          student_avatar_style: profile.avatar_style,
          avg_rating: rev && rev.count > 0 ? Number((rev.sum / rev.count).toFixed(1)) : 0,
          reviews_count: rev ? rev.count : 0,
          completed_orders_count: completedByWork.get(w.id) || 0,
          is_demo: false,
        };
      });

      const enrichedDemoWorks = linkedDemos.map((d) => {
        const extraRev = reviewsByWork.get(d.id);
        const totalWorkReviews = d.reviews_count + (extraRev ? extraRev.count : 0);
        const avgWorkRating =
          extraRev && extraRev.count > 0
            ? Number(((d.avg_rating * d.reviews_count + extraRev.sum) / totalWorkReviews).toFixed(1))
            : d.avg_rating;
        return {
          ...d,
          student_name: isFemale ? profile.alias_name : student.full_name,
          student_phone: isFemale ? '' : (student.phone || d.student_phone),
          student_major: student.major || d.student_major,
          student_avatar: isFemale ? '' : (avatarMap[student.id] || ''),
          student_gender: profile.gender,
          student_specialty: profile.specialty,
          student_avatar_style: profile.avatar_style,
          avg_rating: avgWorkRating,
          reviews_count: totalWorkReviews,
          completed_orders_count: d.completed_orders_count + (completedByWork.get(d.id) || 0),
        };
      });

      const combinedWorks = [...enrichedRealWorks, ...enrichedDemoWorks];
      const walletPublic = getPrimaryWalletPublicInfo(profile);

      res.json({
        student: {
          id: student.id,
          full_name: isFemale ? profile.alias_name : student.full_name,
          major: student.major,
          phone: isFemale ? '' : (student.phone || ''),
          avatar_url: isFemale ? '' : (avatarMap[student.id] || ''),
          gender: profile.gender,
          specialty: profile.specialty,
          avatar_style: profile.avatar_style,
          skills: profile.skills,
          bio: profile.bio,
          primary_wallet_type: walletPublic.primary_wallet_type,
          primary_wallet_label: walletPublic.primary_wallet_label,
          primary_wallet_number: walletPublic.primary_wallet_number,
          created_at: student.created_at,
          avg_rating:
            studentReviewCount > 0 ? Number((studentReviewSum / studentReviewCount).toFixed(1)) : 0,
          reviews_count: studentReviewCount,
          works_count: combinedWorks.length,
          orders_count: (ordersData ?? []).length + matchingDemoOrders.length,
          completed_orders_count: totalCompletedOrders,
        },
        works: combinedWorks,
      });
    } catch {
      res.status(500).json({ error: 'تعذر تحميل بروفايل الطالب.' });
    }
  });

  // ==================== 3-STEP SAFE FEMALE REQUEST WORKFLOW & MALE HIRING ====================

  // Public: Company/client submits "اطلب نفس الخدمة" or "اطلبها كموظفة عبر الإدارة" for a female student
  app.post('/api/female-requests', async (req: Request, res: Response) => {
    try {
      await ensureLegacyStudentsLinked();
      const { student_id, company_name, work_type, budget, company_phone, request_kind } = req.body ?? {};
      const isServiceMode = request_kind === 'service';
      const rawStudentId = typeof student_id === 'string' ? student_id.trim() : '';
      const legacyMap = await getLegacyStudentMap();
      const cleanStudentId =
        rawStudentId.startsWith('demo-student-') && legacyMap[rawStudentId]
          ? legacyMap[rawStudentId]
          : rawStudentId;
      const cleanCompanyName = typeof company_name === 'string' ? company_name.trim() : '';
      const cleanWorkType = typeof work_type === 'string' ? work_type.trim() : '';
      const cleanBudget = typeof budget === 'string' ? budget.trim() : '';
      const cleanCompanyPhone = typeof company_phone === 'string' ? company_phone.trim() : '';

      if (!cleanStudentId) {
        res.status(400).json({ error: 'يرجى تحديد الموهوبة المطلوبة.' });
        return;
      }
      if (cleanCompanyName.length < 2 || cleanCompanyName.length > 100) {
        res.status(400).json({
          error: isServiceMode ? 'يرجى إدخال اسمك بشكل صحيح.' : 'يرجى إدخال اسم الشركة أو الجهة بشكل صحيح.',
        });
        return;
      }
      if (cleanWorkType.length < 3 || cleanWorkType.length > 500) {
        res.status(400).json({
          error: isServiceMode ? 'يرجى توضيح ماذا تريد؟' : 'يرجى توضيح نوع الوظيفة المطلوبة.',
        });
        return;
      }
      if (cleanBudget.length < 1 || cleanBudget.length > 80) {
        res.status(400).json({
          error: isServiceMode ? 'يرجى تحديد الميزانية.' : 'يرجى تحديد الراتب المقترح.',
        });
        return;
      }
      if (cleanCompanyPhone.length < 7 || cleanCompanyPhone.length > 25) {
        res.status(400).json({
          error: isServiceMode ? 'يرجى إدخال رقمك بشكل صحيح.' : 'يرجى إدخال رقم تواصل الشركة بشكل صحيح.',
        });
        return;
      }

      let studentAlias = 'طالبة. G';
      let studentRealName = 'طالبة GTI';
      let studentSpecialty = 'مصمم';

      if (cleanStudentId.startsWith('demo-student-')) {
        const demoWorks = await getDemoWorks();
        const foundDemo = demoWorks.find((d) => d.user_id === cleanStudentId);
        if (!foundDemo) {
          res.status(404).json({ error: 'حساب الطالبة غير موجود.' });
          return;
        }
        const safeDemo = sanitizeDemoWork(foundDemo);
        studentAlias = safeDemo.student_name;
        studentRealName = safeDemo.student_name;
        studentSpecialty = safeDemo.student_specialty;
      } else {
        const [{ data: studentRow }, profilesMap] = await Promise.all([
          supabase
            .from('users')
            .select('id, full_name, major, role, is_banned')
            .eq('id', cleanStudentId)
            .eq('role', 'student')
            .maybeSingle(),
          getStudentProfilesMap(),
        ]);

        if (!studentRow || studentRow.is_banned) {
          res.status(404).json({ error: 'حساب الطالبة غير موجود أو غير نشط.' });
          return;
        }

        const profile = resolveStudentProfile(studentRow, profilesMap);
        studentAlias = profile.alias_name;
        studentRealName = studentRow.full_name;
        studentSpecialty = profile.specialty;
      }

      const kindLabel = isServiceMode ? '[طلب خدمة واحدة]' : '[توظيف دائم]';
      const newReq: FemaleHireRequest = {
        id: `freq-${crypto.randomUUID()}`,
        student_id: cleanStudentId,
        student_alias: studentAlias,
        student_real_name: studentRealName,
        student_specialty: studentSpecialty,
        company_name: cleanCompanyName,
        work_type: `${kindLabel} ${cleanWorkType}`,
        budget: cleanBudget,
        company_phone: cleanCompanyPhone,
        status: 'pending_teacher',
        created_at: new Date().toISOString(),
      };

      const existing = await getFemaleRequests();
      existing.unshift(newReq);
      await saveFemaleRequests(existing);

      broadcastNotification({ roles: ['teacher', 'owner'], type: 'female_request_new' });

      const whatsappLines = isServiceMode
        ? [
            'طلب خدمة واحدة لطالبة عبر الإدارة - GTI-Market',
            `الموهوبة المطلوبة: ${studentAlias} (${studentSpecialty})`,
            `اسم العميل: ${cleanCompanyName}`,
            `المطلوب: ${cleanWorkType}`,
            `الميزانية: ${cleanBudget}`,
            `رقم العميل: ${cleanCompanyPhone}`,
          ]
        : [
            'طلب توظيف طالبة عبر الإدارة - GTI-Market',
            `الموهوبة المطلوبة: ${studentAlias} (${studentSpecialty})`,
            `اسم الشركة: ${cleanCompanyName}`,
            `نوع الوظيفة: ${cleanWorkType}`,
            `الراتب: ${cleanBudget}`,
            `رقم الشركة: ${cleanCompanyPhone}`,
          ];
      const adminWhatsappUrl = `https://wa.me/${ADMIN_WHATSAPP_DIGITS}?text=${encodeURIComponent(whatsappLines.join('\n'))}`;

      // Strip student_real_name from public response
      const { student_real_name: _hiddenRealName, ...publicReq } = newReq;
      res.status(201).json({ request: publicReq, adminWhatsappUrl });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء إرسال الطلب عبر الإدارة.' });
    }
  });

  // Teacher (e.g. Amani Ai) & Owner: View supervised female requests ("طلبات البنات - للإشراف")
  app.get('/api/admin/female-requests', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const [list, teacherProfilesMap, studentsRes, profilesMap] = await Promise.all([
        getFemaleRequests(),
        getTeacherProfilesMap(),
        supabase.from('users').select('id, full_name, major').eq('role', 'student'),
        getStudentProfilesMap(),
      ]);
      const deptScope = getTeacherDepartmentScope(req.user!, teacherProfilesMap);
      const studentMap = new Map((studentsRes.data ?? []).map((s) => [s.id, s]));

      const filtered = deptScope
        ? list.filter((r) => {
            const st = studentMap.get(r.student_id);
            const prof = st ? resolveStudentProfile(st, profilesMap) : null;
            return doesDepartmentMatch(deptScope, [st?.major, prof?.specialty, r.student_specialty]);
          })
        : list;

      const sorted = [...filtered].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      const pendingCount = sorted.filter((r) => r.status === 'pending_teacher').length;
      res.json({ requests: sorted, pendingCount });
    } catch {
      res.status(500).json({ error: 'تعذر تحميل طلبات البنات.' });
    }
  });

  // Teacher (Amani Ai or department teacher for own department) & Owner: Approve or reject a female request
  app.patch('/api/admin/female-requests/:id/decision', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const decision = typeof req.body?.decision === 'string' ? req.body.decision.trim() : '';

      if (decision !== 'approve' && decision !== 'reject') {
        res.status(400).json({ error: 'قرار الإشراف غير صالح.' });
        return;
      }

      const [list, teacherProfilesMap, profilesMap] = await Promise.all([
        getFemaleRequests(),
        getTeacherProfilesMap(),
        getStudentProfilesMap(),
      ]);
      const idx = list.findIndex((r) => r.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'الطلب غير موجود.' });
        return;
      }

      const deptScope = getTeacherDepartmentScope(req.user!, teacherProfilesMap);
      if (deptScope) {
        const { data: st } = await supabase
          .from('users')
          .select('id, full_name, major')
          .eq('id', list[idx].student_id)
          .maybeSingle();
        const prof = st ? resolveStudentProfile(st, profilesMap) : null;
        if (!doesDepartmentMatch(deptScope, [st?.major, prof?.specialty, list[idx].student_specialty])) {
          res.status(403).json({ error: 'لا يمكنك إدارة طلبات طالبات خارج قسمك.' });
          return;
        }
      }

      list[idx] = {
        ...list[idx],
        status: decision === 'approve' ? 'teacher_approved' : 'teacher_rejected',
        teacher_reviewed_by: req.user!.full_name,
        teacher_reviewed_at: new Date().toISOString(),
      };
      await saveFemaleRequests(list);

      broadcastNotification({
        userIds: decision === 'approve' && list[idx].student_id ? [list[idx].student_id] : [],
        roles: ['teacher', 'owner'],
        type: decision === 'approve' ? 'female_request_approved' : 'female_request_rejected',
      });

      res.json({ request: list[idx] });
    } catch {
      res.status(500).json({ error: 'تعذر تحديث قرار الإشراف.' });
    }
  });

  // Female Student: Only requests approved by Teacher Amani Ai appear in her account!
  app.get('/api/my-female-requests', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const list = await getFemaleRequests();
      const mine = list
        .filter(
          (r) =>
            r.student_id === req.user!.id &&
            (r.status === 'teacher_approved' || r.status === 'student_accepted' || r.status === 'student_declined')
        )
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .map((r) => ({
          ...r,
          // Direct company phone contact only unlocked AFTER student accepts as well
          company_phone: r.status === 'student_accepted' ? r.company_phone : '',
        }));

      res.json({ requests: mine });
    } catch {
      res.status(500).json({ error: 'تعذر تحميل طلبات التوظيف الموافق عليها.' });
    }
  });

  // Female Student: Accept ("أقبل") or Decline ("أعتذر") a teacher-approved request
  app.patch('/api/my-female-requests/:id/respond', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const decision = typeof req.body?.decision === 'string' ? req.body.decision.trim() : '';

      if (decision !== 'accept' && decision !== 'decline') {
        res.status(400).json({ error: 'الرد غير صالح.' });
        return;
      }

      const list = await getFemaleRequests();
      const idx = list.findIndex((r) => r.id === id && r.student_id === req.user!.id);
      if (idx === -1) {
        res.status(404).json({ error: 'الطلب غير موجود.' });
        return;
      }

      if (list[idx].status !== 'teacher_approved') {
        res.status(400).json({ error: 'لا يمكن الرد على هذا الطلب إلا بعد موافقة الأستاذة وقبل حسمه.' });
        return;
      }

      list[idx] = {
        ...list[idx],
        status: decision === 'accept' ? 'student_accepted' : 'student_declined',
        student_responded_at: new Date().toISOString(),
      };
      await saveFemaleRequests(list);

      let commission: CommissionRecord | null = null;
      if (decision === 'accept') {
        commission = await createCommissionIfEligible({
          studentId: req.user!.id,
          studentName: req.user!.full_name || list[idx].student_alias,
          studentGender: 'female',
          sourceType: 'female_request',
          sourceId: list[idx].id,
          requestTitle: `${list[idx].company_name} — ${list[idx].work_type}`,
          rawAmount: list[idx].budget,
        });
      }

      broadcastNotification({
        userIds: [req.user!.id],
        roles: ['teacher', 'owner'],
        type: 'female_request_student_responded',
      });

      res.json({
        request: {
          ...list[idx],
          company_phone: list[idx].status === 'student_accepted' ? list[idx].company_phone : '',
        },
        commission,
      });
    } catch {
      res.status(500).json({ error: 'تعذر حفظ ردك على الطلب.' });
    }
  });

  // Public: Company/client submits "اطلب نفس الخدمة" or "اطلبه كموظف" request for a male talent
  // Male phone number stays hidden until the student explicitly clicks "أقبل" in "طلباتي".
  app.post('/api/hire-requests', async (req: Request, res: Response) => {
    try {
      await ensureLegacyStudentsLinked();
      const { student_id, company_name, work_type, budget, company_phone, request_kind } = req.body ?? {};
      const isServiceMode = request_kind === 'service';
      const rawStudentId = typeof student_id === 'string' ? student_id.trim() : '';
      const legacyMap = await getLegacyStudentMap();
      const cleanStudentId =
        rawStudentId.startsWith('demo-student-') && legacyMap[rawStudentId]
          ? legacyMap[rawStudentId]
          : rawStudentId;
      const cleanCompanyName = typeof company_name === 'string' ? company_name.trim() : '';
      const cleanWorkType = typeof work_type === 'string' ? work_type.trim() : '';
      const cleanBudget = typeof budget === 'string' ? budget.trim() : '';
      const cleanCompanyPhone = typeof company_phone === 'string' ? company_phone.trim() : '';

      if (!cleanStudentId || cleanCompanyName.length < 2 || cleanWorkType.length < 3 || cleanCompanyPhone.length < 7) {
        res.status(400).json({
          error: isServiceMode ? 'يرجى إكمال كافة بيانات طلب الخدمة.' : 'يرجى إكمال كافة بيانات طلب التوظيف.',
        });
        return;
      }

      let studentName = 'طالب GTI';
      let studentPhone = '';
      let studentSpecialty = 'مبرمج';

      if (cleanStudentId.startsWith('demo-student-')) {
        const demoWorks = await getDemoWorks();
        const found = demoWorks.find((d) => d.user_id === cleanStudentId);
        if (!found || found.student_gender === 'female') {
          res.status(404).json({ error: 'الطالب غير موجود.' });
          return;
        }
        studentName = found.student_name;
        studentPhone = found.student_phone;
        studentSpecialty = found.student_specialty;
      } else {
        const [{ data: st }, profilesMap] = await Promise.all([
          supabase.from('users').select('id, full_name, phone, major, role, is_banned').eq('id', cleanStudentId).maybeSingle(),
          getStudentProfilesMap(),
        ]);
        if (!st || st.role !== 'student' || st.is_banned) {
          res.status(404).json({ error: 'الطالب غير موجود.' });
          return;
        }
        const profile = resolveStudentProfile(st, profilesMap);
        if (profile.gender === 'female') {
          res.status(403).json({ error: 'التواصل مع الطالبات يتم عبر الإدارة فقط.' });
          return;
        }
        studentName = st.full_name;
        studentPhone = st.phone || '';
        studentSpecialty = profile.specialty;
      }

      const kindLabel = isServiceMode ? '[طلب خدمة واحدة]' : '[توظيف دائم]';
      const item: MaleHireRequest = {
        id: `hire-${crypto.randomUUID()}`,
        student_id: cleanStudentId,
        student_name: studentName,
        student_phone: studentPhone,
        student_specialty: studentSpecialty,
        company_name: cleanCompanyName,
        work_type: `${kindLabel} ${cleanWorkType}`,
        budget: cleanBudget || 'حسب الاتفاق',
        company_phone: cleanCompanyPhone,
        status: 'جديد',
        created_at: new Date().toISOString(),
      };

      const current = await getMaleHireRequests();
      current.unshift(item);
      await saveMaleHireRequests(current);

      broadcastNotification({
        userIds: cleanStudentId ? [cleanStudentId] : [],
        roles: ['owner', 'teacher'],
        type: 'male_hire_new',
      });

      // Withhold student_phone in public creation response until student accepts the request
      res.status(201).json({
        request: {
          ...item,
          student_phone: '',
        },
      });
    } catch {
      res.status(500).json({ error: 'تعذر إرسال طلب التوظيف.' });
    }
  });

  // Public status lookup for a company's submitted hire request (reveals student_phone ONLY after student accepts)
  app.get('/api/hire-requests/:id', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const list = await getMaleHireRequests();
      const found = list.find((r) => r.id === id);
      if (!found) {
        res.status(404).json({ error: 'طلب التوظيف غير موجود.' });
        return;
      }
      const isAccepted = found.status === 'مقبول';
      let livePhone = found.student_phone;
      let walletPublic: { primary_wallet_type: WalletType | ''; primary_wallet_label: string; primary_wallet_number: string } = {
        primary_wallet_type: '',
        primary_wallet_label: '',
        primary_wallet_number: '',
      };
      if (isAccepted && found.student_id && !found.student_id.startsWith('demo-student-')) {
        const [{ data: st }, profilesMap] = await Promise.all([
          supabase.from('users').select('phone, full_name, major').eq('id', found.student_id).maybeSingle(),
          getStudentProfilesMap(),
        ]);
        if (st?.phone) livePhone = st.phone;
        if (st) {
          const prof = resolveStudentProfile({ id: found.student_id, full_name: st.full_name, major: st.major }, profilesMap);
          walletPublic = getPrimaryWalletPublicInfo(prof);
        }
      }
      res.json({
        request: {
          id: found.id,
          student_id: found.student_id,
          student_name: found.student_name,
          student_specialty: found.student_specialty,
          company_name: found.company_name,
          work_type: found.work_type,
          budget: found.budget,
          status: found.status,
          student_phone: isAccepted ? livePhone : '',
          primary_wallet_type: isAccepted ? walletPublic.primary_wallet_type : '',
          primary_wallet_label: isAccepted ? walletPublic.primary_wallet_label : '',
          primary_wallet_number: isAccepted ? walletPublic.primary_wallet_number : '',
          created_at: found.created_at,
        },
      });
    } catch {
      res.status(500).json({ error: 'تعذر التحقق من حالة الطلب.' });
    }
  });

  // Student: View incoming male hiring requests
  app.get('/api/my-hire-requests', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const list = await getMaleHireRequests();
      const mine = list
        .filter((r) => r.student_id === req.user!.id)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .map((r) => ({
          ...r,
          company_phone: r.status === 'مقبول' ? r.company_phone : '',
        }));
      res.json({ requests: mine });
    } catch {
      res.status(500).json({ error: 'تعذر تحميل طلبات التوظيف.' });
    }
  });

  // Male Student: Accept ("أقبل") or Decline ("أعتذر") an incoming company hiring request
  app.patch('/api/my-hire-requests/:id/respond', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const decision = typeof req.body?.decision === 'string' ? req.body.decision.trim() : '';

      if (decision !== 'accept' && decision !== 'decline') {
        res.status(400).json({ error: 'الرد غير صالح.' });
        return;
      }

      const list = await getMaleHireRequests();
      const idx = list.findIndex((r) => r.id === id && r.student_id === req.user!.id);
      if (idx === -1) {
        res.status(404).json({ error: 'طلب التوظيف غير موجود.' });
        return;
      }

      if (list[idx].status !== 'جديد') {
        res.status(400).json({ error: 'تم الرد على طلب التوظيف هذا مسبقاً.' });
        return;
      }

      list[idx] = {
        ...list[idx],
        student_phone: req.user!.phone || list[idx].student_phone,
        status: decision === 'accept' ? 'مقبول' : 'معتذر',
      };
      await saveMaleHireRequests(list);

      let commission: CommissionRecord | null = null;
      if (decision === 'accept') {
        commission = await createCommissionIfEligible({
          studentId: req.user!.id,
          studentName: req.user!.full_name || list[idx].student_name,
          studentGender: 'male',
          sourceType: 'hire_request',
          sourceId: list[idx].id,
          requestTitle: `${list[idx].company_name} — ${list[idx].work_type}`,
          rawAmount: list[idx].budget,
        });
      }

      broadcastNotification({
        userIds: [req.user!.id],
        roles: ['owner', 'teacher'],
        type: 'male_hire_responded',
      });

      res.json({
        request: {
          ...list[idx],
          company_phone: list[idx].status === 'مقبول' ? list[idx].company_phone : '',
        },
        commission,
      });
    } catch {
      res.status(500).json({ error: 'تعذر حفظ ردك على طلب التوظيف.' });
    }
  });

  async function buildUserNotifications(user: SafeUser) {
    await enforceCommissionDeadlines();
    const [femaleRequests, maleHireRequests, readsMap, commissions] = await Promise.all([
      getFemaleRequests(),
      getMaleHireRequests(),
      getNotificationReadsMap(),
      getCommissions(),
    ]);
    const readSet = new Set<string>(readsMap[user.id] || []);
    const items: NotificationItem[] = [];

    if (user.role === 'teacher' || user.role === 'owner') {
      const [
        ordersRes,
        demoOrders,
        demoWorks,
        realWorksRes,
        studentsRes,
        profilesMap,
        teacherProfilesMap,
        workCategoriesMap,
        recentUsersRes,
      ] = await Promise.all([
        supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(30),
        getDemoOrders(),
        getDemoWorks(),
        supabase.from('works').select('id, user_id, category'),
        supabase.from('users').select('id, full_name, major').eq('role', 'student'),
        getStudentProfilesMap(),
        getTeacherProfilesMap(),
        getWorkCategoriesMap(),
        supabase
          .from('users')
          .select('id, full_name, major, role, created_at')
          .in('role', ['student', 'teacher'])
          .order('created_at', { ascending: false })
          .limit(12),
      ]);

      const leadTeacher = isLeadTeacher(user, teacherProfilesMap);
      const deptScope = getTeacherDepartmentScope(user, teacherProfilesMap);
      const studentMap = new Map((studentsRes.data || []).map((s) => [s.id, s]));
      const workMap = new Map<string, { id: string; user_id: string; category: string }>([
        ...(realWorksRes.data || []).map((w) => [
          w.id,
          { id: w.id, user_id: w.user_id, category: workCategoriesMap[w.id] || w.category },
        ] as const),
        ...demoWorks.map((d) => [d.id, { id: d.id, user_id: d.user_id, category: d.category }] as const),
      ]);

      const scopedFemaleRequests = deptScope
        ? femaleRequests.filter((r) => {
            const st = studentMap.get(r.student_id);
            const prof = st ? resolveStudentProfile(st, profilesMap) : null;
            return doesDepartmentMatch(deptScope, [st?.major, prof?.specialty, r.student_specialty]);
          })
        : femaleRequests;

      for (const r of scopedFemaleRequests) {
        if (r.status === 'pending_teacher') {
          const id = `freq-pending-${r.id}`;
          items.push({
            id,
            category: 'طلب جديد',
            title: `طلب إشراف طالبة: ${r.student_alias}`,
            description: `من شركة ${r.company_name} · ${r.work_type}`,
            created_at: r.created_at,
            targetPath: '/admin?tab=female_requests',
            isUnread: !readSet.has(id),
          });
        } else if (r.status === 'student_accepted') {
          const id = `freq-accepted-${r.id}`;
          items.push({
            id,
            category: 'قبول',
            title: `وافقت الطالبة ${r.student_alias} على الطلب`,
            description: `شركة ${r.company_name} · ${r.work_type}`,
            created_at: r.student_responded_at || r.created_at,
            targetPath: '/admin?tab=female_requests',
            isUnread: !readSet.has(id),
          });
        } else if (r.status === 'student_declined') {
          const id = `freq-declined-${r.id}`;
          items.push({
            id,
            category: 'رفض',
            title: `اعتذرت الطالبة ${r.student_alias} عن الطلب`,
            description: `شركة ${r.company_name} · ${r.work_type}`,
            created_at: r.student_responded_at || r.created_at,
            targetPath: '/admin?tab=female_requests',
            isUnread: !readSet.has(id),
          });
        } else if (r.status === 'teacher_rejected') {
          const id = `freq-trejected-${r.id}`;
          items.push({
            id,
            category: 'رفض',
            title: `تم رفض طلب طالبة (${r.student_alias})`,
            description: `شركة ${r.company_name}`,
            created_at: r.teacher_reviewed_at || r.created_at,
            targetPath: '/admin?tab=female_requests',
            isUnread: !readSet.has(id),
          });
        }
      }

      const rawOrders = [...(ordersRes.data || []), ...demoOrders];
      const scopedOrders = deptScope
        ? rawOrders.filter((row) => {
            const w = workMap.get(row.work_id);
            const st = w ? studentMap.get(w.user_id) : undefined;
            const prof = st ? resolveStudentProfile(st, profilesMap) : null;
            return doesDepartmentMatch(deptScope, [w?.category, st?.major, prof?.specialty]);
          })
        : rawOrders;

      for (const o of scopedOrders.map(normalizeOrderRow).slice(0, 20)) {
        const category: NotificationCategory =
          o.status === 'جديد'
            ? 'طلب جديد'
            : isDeliveredStatus(o.status)
            ? 'قبول'
            : o.status === 'ملغي'
            ? 'رفض'
            : 'رسالة من الإدارة';
        const id = `order-admin-${o.id}-${o.status}`;
        items.push({
          id,
          category,
          title:
            o.status === 'جديد'
              ? `طلب خدمة جديد: ${o.work_title}`
              : `تحديث طلب (${o.status}): ${o.work_title}`,
          description: `الزبون: ${o.buyer_name} · ${o.buyer_address || 'صنعاء'}`,
          created_at: o.created_at,
          targetPath: '/admin?tab=orders',
          isUnread: !readSet.has(id),
        });
      }

      const scopedHireRequests = deptScope
        ? maleHireRequests.filter((r) => {
            const st = studentMap.get(r.student_id);
            const prof = st ? resolveStudentProfile(st, profilesMap) : null;
            return doesDepartmentMatch(deptScope, [st?.major, prof?.specialty, r.student_specialty]);
          })
        : maleHireRequests;

      for (const r of scopedHireRequests.slice(0, 20)) {
        const category: NotificationCategory =
          r.status === 'جديد' ? 'طلب جديد' : r.status === 'مقبول' ? 'قبول' : 'رفض';
        const id = `hire-owner-${r.id}-${r.status}`;
        items.push({
          id,
          category,
          title:
            r.status === 'جديد'
              ? `طلب توظيف طالب: ${r.student_name}`
              : r.status === 'مقبول'
              ? `قبل الطالب ${r.student_name} طلب ${r.company_name}`
              : `اعتذر الطالب ${r.student_name} عن طلب ${r.company_name}`,
          description: `${r.company_name} · ${r.work_type}`,
          created_at: r.created_at,
          targetPath: '/admin?tab=orders',
          isUnread: !readSet.has(id),
        });
      }

      if (user.role === 'owner' || leadTeacher) {
        for (const u of (recentUsersRes.data || []) as Array<{
          id: string;
          full_name: string;
          major: string;
          role: string;
          created_at: string;
        }>) {
          if (u.id === user.id) continue;
          const id = `reg-user-${u.id}`;
          items.push({
            id,
            category: 'رسالة من الإدارة',
            title: `تسجيل ${u.role === 'teacher' ? 'أستاذ/ة جديد' : 'طالب/ة جديد'}: ${u.full_name}`,
            description: `القسم: ${u.major || 'GTI'}`,
            created_at: u.created_at,
            targetPath: u.role === 'teacher' ? '/admin?tab=teachers' : '/admin?tab=students',
            isUnread: !readSet.has(id),
          });
        }
      }

      const scopedCommissions = deptScope
        ? commissions.filter((c) => {
            const st = studentMap.get(c.student_id);
            const prof = st ? resolveStudentProfile(st, profilesMap) : null;
            return doesDepartmentMatch(deptScope, [st?.major, prof?.specialty]);
          })
        : commissions;

      for (const c of scopedCommissions.slice(0, 25)) {
        if (c.status === 'receipt_uploaded') {
          const id = `comm-owner-receipt-${c.id}`;
          items.push({
            id,
            category: 'طلب جديد',
            title: `رفع صورة تحويل نسبة 10% من ${c.student_name}`,
            description: `المبلغ: ${c.commission_amount} ريال · بانتظار تأكيد الدفع`,
            created_at: c.receipt_uploaded_at || c.created_at,
            targetPath: '/admin?tab=commissions',
            isUnread: !readSet.has(id),
          });
        } else if (c.second_warning_at && c.status === 'pending') {
          const id = `comm-owner-overdue-${c.id}`;
          items.push({
            id,
            category: 'رسالة من الإدارة',
            title: `تأخر سداد نسبة 10% (24 ساعة): ${c.student_name}`,
            description: `تم إيقاف الحساب مؤقتاً لحين سداد ${c.commission_amount} ريال`,
            created_at: c.second_warning_at,
            targetPath: '/admin?tab=commissions',
            isUnread: !readSet.has(id),
          });
        }
      }

      items.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      const limited = items.slice(0, 40);
      const pendingFemaleRequestsCount = scopedFemaleRequests.filter((r) => r.status === 'pending_teacher').length;
      const unreadCount = limited.filter((i) => i.isUnread).length;

      return {
        pendingFemaleRequestsCount,
        approvedFemaleRequestsCount: 0,
        pendingMaleHireRequestsCount: 0,
        unreadCount,
        items: limited,
      };
    }

    // Student notifications (Female privacy strictly respected: never include company_phone here)
    const [worksRes, demoWorks, demoOrders] = await Promise.all([
      supabase.from('works').select('id').eq('user_id', user.id),
      getDemoWorks(),
      getDemoOrders(),
    ]);
    const realWorkIds = (worksRes.data || []).map((w) => w.id);
    const demoWorkIds = demoWorks.filter((d) => d.user_id === user.id).map((d) => d.id);
    const realOrdersRes =
      realWorkIds.length > 0
        ? await supabase
            .from('orders')
            .select('*')
            .in('work_id', realWorkIds)
            .order('created_at', { ascending: false })
            .limit(25)
        : { data: [], error: null };

    const studentOrders = [
      ...(realOrdersRes.data || []),
      ...demoOrders.filter((o) => demoWorkIds.includes(o.work_id)),
    ].map(normalizeOrderRow);

    for (const o of studentOrders) {
      const category: NotificationCategory =
        o.status === 'جديد'
          ? 'طلب جديد'
          : isDeliveredStatus(o.status)
          ? 'قبول'
          : o.status === 'ملغي'
          ? 'رفض'
          : 'رسالة من الإدارة';
      const id = `order-student-${o.id}-${o.status}`;
      items.push({
        id,
        category,
        title:
          o.status === 'جديد'
            ? `طلب خدمة جديد: ${o.work_title}`
            : `حالة طلب (${o.status}): ${o.work_title}`,
        description: `الزبون: ${o.buyer_name} · ${o.buyer_address || 'صنعاء'}`,
        created_at: o.created_at,
        targetPath: '/my-account?tab=requests',
        isUnread: !readSet.has(id),
      });
    }

    if (user.gender === 'female') {
      for (const r of femaleRequests) {
        if (r.student_id !== user.id) continue;
        if (r.status === 'teacher_approved') {
          const id = `freq-approved-${r.id}`;
          items.push({
            id,
            category: 'رسالة من الإدارة',
            title: 'وصل لك طلب جديد من شركة',
            description: `بموافقة ${r.teacher_reviewed_by || 'الأستاذة المشرفة'} · ${r.company_name} — ${r.work_type}`,
            created_at: r.teacher_reviewed_at || r.created_at,
            targetPath: '/my-account?tab=requests',
            isUnread: !readSet.has(id),
          });
        } else if (r.status === 'student_accepted') {
          const id = `freq-self-accept-${r.id}`;
          items.push({
            id,
            category: 'قبول',
            title: `تم قبول طلب ${r.company_name}`,
            description: r.work_type,
            created_at: r.student_responded_at || r.created_at,
            targetPath: '/my-account?tab=requests',
            isUnread: !readSet.has(id),
          });
        } else if (r.status === 'student_declined') {
          const id = `freq-self-decline-${r.id}`;
          items.push({
            id,
            category: 'رفض',
            title: `تم الاعتذار عن طلب ${r.company_name}`,
            description: r.work_type,
            created_at: r.student_responded_at || r.created_at,
            targetPath: '/my-account?tab=requests',
            isUnread: !readSet.has(id),
          });
        }
      }
    } else {
      for (const r of maleHireRequests) {
        if (r.student_id !== user.id) continue;
        if (r.status === 'جديد') {
          const id = `hire-new-${r.id}`;
          items.push({
            id,
            category: 'طلب جديد',
            title: `طلب توظيف جديد من ${r.company_name}`,
            description: `${r.work_type} · الميزانية: ${r.budget}`,
            created_at: r.created_at,
            targetPath: '/my-account?tab=requests',
            isUnread: !readSet.has(id),
          });
        } else if (r.status === 'مقبول') {
          const id = `hire-accept-${r.id}`;
          items.push({
            id,
            category: 'قبول',
            title: `تم قبول طلب ${r.company_name}`,
            description: r.work_type,
            created_at: r.created_at,
            targetPath: '/my-account?tab=requests',
            isUnread: !readSet.has(id),
          });
        } else if (r.status === 'معتذر') {
          const id = `hire-decline-${r.id}`;
          items.push({
            id,
            category: 'رفض',
            title: `اعتذار عن طلب ${r.company_name}`,
            description: r.work_type,
            created_at: r.created_at,
            targetPath: '/my-account?tab=requests',
            isUnread: !readSet.has(id),
          });
        }
      }
    }

    for (const c of commissions) {
      if (c.student_id !== user.id) continue;
      if (c.status === 'pending' || c.status === 'receipt_uploaded') {
        const dueId = `comm-due-${c.id}`;
        items.push({
          id: dueId,
          category: 'رسالة من الإدارة',
          title: `نسبة موقع ${PLATFORM_COMMISSION_RATE}% مستحقة (${c.commission_amount} ريال)`,
          description: formatCommissionNoticeTextServer(c.order_price, c.commission_amount),
          created_at: c.created_at,
          targetPath: '/my-account?tab=requests',
          isUnread: !readSet.has(dueId),
        });
      }
      if (c.second_warning_at && c.status === 'pending') {
        const warn2Id = `comm-warn2-${c.id}`;
        items.push({
          id: warn2Id,
          category: 'رسالة من الإدارة',
          title: 'تنبيه ثاني: انتهت مهلة 24 ساعة وتم إيقاف حسابك مؤقتاً',
          description: `حول نسبة الموقع (${c.commission_amount} ريال) الآن عبر محفظة جيب إلى رقم الإدارة ${PLATFORM_COMMISSION_JAIB_NUMBER} ثم ارفع صورة التحويل في نفس الطلب لإعادة تفعيل الحساب.`,
          created_at: c.second_warning_at,
          targetPath: '/my-account?tab=requests',
          isUnread: !readSet.has(warn2Id),
        });
      }
      if (c.status === 'confirmed') {
        const confId = `comm-paid-${c.id}`;
        items.push({
          id: confId,
          category: 'قبول',
          title: `تم تأكيد استلام نسبة الموقع (${c.commission_amount} ريال)`,
          description: 'شكراً لالتزامك! حسابك مفعّل ونشط.',
          created_at: c.confirmed_at || c.created_at,
          targetPath: '/my-account?tab=requests',
          isUnread: !readSet.has(confId),
        });
      }
    }

    items.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    const limited = items.slice(0, 40);
    const approvedFemaleRequestsCount = femaleRequests.filter(
      (r) => r.student_id === user.id && r.status === 'teacher_approved'
    ).length;
    const pendingMaleHireRequestsCount = maleHireRequests.filter(
      (r) => r.student_id === user.id && r.status === 'جديد'
    ).length;
    const unreadCount = limited.filter((i) => i.isUnread).length;

    return {
      pendingFemaleRequestsCount: 0,
      approvedFemaleRequestsCount,
      pendingMaleHireRequestsCount,
      unreadCount,
      items: limited,
    };
  }

  // Real-time SSE notification stream for logged-in users (students, teachers, owner)
  app.get('/api/notifications/stream', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') {
      res.flushHeaders();
    }

    const subscriber: NotificationSubscriber = {
      userId: req.user!.id,
      role: req.user!.role,
      res,
    };
    notificationSubscribers.add(subscriber);
    res.write(`data: ${JSON.stringify({ type: 'connected', ts: Date.now() })}\n\n`);

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
        notificationSubscribers.delete(subscriber);
      }
    }, 20000);

    req.on('close', () => {
      clearInterval(heartbeat);
      notificationSubscribers.delete(subscriber);
    });
  });

  // Notification counts + structured categorized feed for logged-in Teacher/Owner and Students
  app.get('/api/my-notifications', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const payload = await buildUserNotifications(req.user!);
      res.json(payload);
    } catch {
      res.json({
        pendingFemaleRequestsCount: 0,
        approvedFemaleRequestsCount: 0,
        pendingMaleHireRequestsCount: 0,
        unreadCount: 0,
        items: [],
      });
    }
  });

  // Mark one or all notifications read for logged-in user
  app.post('/api/my-notifications/read', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const notificationId = typeof req.body?.notificationId === 'string' ? req.body.notificationId.trim() : '';
      const markAll = Boolean(req.body?.all);

      if (markAll) {
        const current = await buildUserNotifications(req.user!);
        await markUserNotificationsRead(
          req.user!.id,
          current.items.map((i) => i.id)
        );
      } else if (notificationId) {
        await markUserNotificationsRead(req.user!.id, [notificationId]);
      }

      const updated = await buildUserNotifications(req.user!);
      res.json(updated);
    } catch {
      res.status(500).json({ error: 'تعذر تحديث حالة الإشعارات.' });
    }
  });

  // Admin Overview (Owner, Lead Teacher Amani Ai, & Department-Scoped Teachers)
  app.get('/api/admin/overview', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      await Promise.all([ensureLegacyStudentsLinked(), enforceCommissionDeadlines()]);
      const [
        studentsRes,
        teachersRes,
        worksRes,
        ordersRes,
        allReviews,
        demoWorks,
        demoOrders,
        workCategoriesMap,
        profilesMap,
        teacherProfilesMap,
        femaleRequests,
        maleHireRequests,
      ] = await Promise.all([
        supabase
          .from('users')
          .select('id, username, full_name, phone, major, role, is_banned, created_at')
          .eq('role', 'student')
          .order('created_at', { ascending: false }),
        supabase
          .from('users')
          .select('id, username, full_name, phone, major, role, is_banned, created_at')
          .eq('role', 'teacher')
          .order('created_at', { ascending: false }),
        supabase
          .from('works')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('orders')
          .select('*')
          .order('created_at', { ascending: false }),
        getAllReviews(),
        getDemoWorks(),
        getDemoOrders(),
        getWorkCategoriesMap(),
        getStudentProfilesMap(),
        getTeacherProfilesMap(),
        getFemaleRequests(),
        getMaleHireRequests(),
      ]);

      if (studentsRes.error || teachersRes.error || worksRes.error || ordersRes.error) {
        res.status(500).json({ error: 'تعذر تحميل بيانات لوحة التحكم من Supabase.' });
        return;
      }

      const leadTeacher = isLeadTeacher(req.user!, teacherProfilesMap);
      const deptScope = getTeacherDepartmentScope(req.user!, teacherProfilesMap);

      const allStudents = (studentsRes.data ?? []).map((st) => {
        const prof = resolveStudentProfile(st, profilesMap);
        return {
          ...st,
          gender: prof.gender,
          specialty: prof.specialty,
          alias_name: prof.alias_name,
        };
      });
      const allTeachers = (teachersRes.data ?? []).map((t) => ({
        ...t,
        teacher_specialty: teacherProfilesMap[t.id]?.specialty || t.major,
        is_lead_teacher: isLeadTeacher(t, teacherProfilesMap),
      }));

      const realWorks = (worksRes.data ?? []).map((w) => ({
        ...w,
        category: workCategoriesMap[w.id] || w.category,
        is_demo: false,
      }));
      const allWorks = [...realWorks, ...demoWorks];
      const rawOrders = [...(ordersRes.data ?? []), ...demoOrders];

      const studentMap = new Map(allStudents.map((s) => [s.id, s]));
      const workMap = new Map(allWorks.map((w) => [w.id, w]));
      const reviewedIds = new Set(allReviews.map((r) => r.order_id));

      const scopedStudents = deptScope
        ? allStudents.filter((s) => doesDepartmentMatch(deptScope, [s.major, s.specialty]))
        : allStudents;

      const scopedWorks = deptScope
        ? allWorks.filter((w) => {
            const owner = studentMap.get(w.user_id);
            return doesDepartmentMatch(deptScope, [w.category, owner?.major, owner?.specialty]);
          })
        : allWorks;

      const scopedOrdersRaw = deptScope
        ? rawOrders.filter((row) => {
            const w = workMap.get(row.work_id);
            const owner = w ? studentMap.get(w.user_id) : undefined;
            return doesDepartmentMatch(deptScope, [w?.category, owner?.major, owner?.specialty]);
          })
        : rawOrders;

      let completedRevenue = 0;
      let pendingRevenue = 0;
      const scopedOrders = scopedOrdersRaw
        .map((row) => {
          const work = workMap.get(row.work_id);
          const owner = work ? studentMap.get(work.user_id) : undefined;
          const price = Number(work?.price) || 0;
          if (isDeliveredStatus(row.status)) {
            completedRevenue += price;
          } else if (row.status === 'جديد' || row.status === 'قيد التنفيذ') {
            pendingRevenue += price;
          }
          return {
            ...normalizeOrderRow(row),
            student_id: work?.user_id || '',
            student_name: owner?.full_name || work?.student_name || '',
            student_phone: owner?.phone || (work && 'student_phone' in work ? String(work.student_phone || '') : ''),
            has_review: reviewedIds.has(row.id),
          };
        })
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      const scopedHireRequests = (deptScope
        ? maleHireRequests.filter((h) => {
            const st = studentMap.get(h.student_id);
            return doesDepartmentMatch(deptScope, [st?.major, st?.specialty, h.student_specialty]);
          })
        : maleHireRequests
      ).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      const scopedFemaleRequests = deptScope
        ? femaleRequests.filter((f) => {
            const st = studentMap.get(f.student_id);
            return doesDepartmentMatch(deptScope, [st?.major, st?.specialty, f.student_specialty]);
          })
        : femaleRequests;

      const scopedReviews = allReviews
        .filter((rev) => {
          if (!deptScope) return true;
          const w = workMap.get(rev.work_id);
          const owner = w ? studentMap.get(w.user_id) : undefined;
          return doesDepartmentMatch(deptScope, [w?.category, owner?.major, owner?.specialty]);
        })
        .map((rev) => {
          const w = workMap.get(rev.work_id);
          return {
            ...rev,
            work_title: w?.title || 'عمل منشور',
            student_name: w?.student_name || '',
          };
        });

      const todayKey = getYemenDateKey();
      const studentsTodayCount = scopedStudents.filter((s) => getYemenDateKey(s.created_at) === todayKey).length;
      const newRequestsCount =
        scopedOrders.filter((o) => o.status === 'جديد').length +
        scopedHireRequests.filter((h) => h.status === 'جديد').length +
        scopedFemaleRequests.filter((f) => f.status === 'pending_teacher').length;
      const completedRequestsCount =
        scopedOrders.filter((o) => isDeliveredStatus(o.status)).length +
        scopedHireRequests.filter((h) => h.status === 'مقبول').length +
        scopedFemaleRequests.filter((f) => f.status === 'student_accepted').length;
      const cancelledRequestsCount =
        scopedOrders.filter((o) => o.status === 'ملغي').length +
        scopedHireRequests.filter((h) => h.status === 'معتذر').length +
        scopedFemaleRequests.filter((f) => f.status === 'teacher_rejected' || f.status === 'student_declined').length;

      res.json({
        stats: {
          studentsCount: scopedStudents.length,
          teachersCount: allTeachers.length,
          worksCount: scopedWorks.length,
          ordersCount: scopedOrders.length,
          reviewsCount: scopedReviews.length,
          completedRevenue,
          pendingRevenue,
          studentsTodayCount,
          newRequestsCount,
          completedRequestsCount,
          cancelledRequestsCount,
        },
        isLeadTeacher: leadTeacher,
        departmentScope: deptScope,
        students: scopedStudents,
        teachers: req.user?.role === 'owner' || leadTeacher ? allTeachers : [],
        works: scopedWorks,
        orders: scopedOrders,
        hireRequests: scopedHireRequests,
        reviews: scopedReviews,
      });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء تحميل لوحة التحكم.' });
    }
  });

  // Owner & Lead Teacher: Delete all 10 demo works without touching real student works
  app.delete('/api/admin/demo-works', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const teacherProfilesMap = await getTeacherProfilesMap();
      if (getTeacherDepartmentScope(req.user!, teacherProfilesMap)) {
        res.status(403).json({ error: 'هذه الصلاحية مخصصة للمالك والأستاذة المشرفة العامة فقط.' });
        return;
      }
      const current = await getDemoWorks();
      const deletedCount = current.length;
      await saveDemoWorks([]);
      res.json({ ok: true, deletedCount });
    } catch {
      res.status(500).json({ error: 'تعذر حذف الأعمال التجريبية.' });
    }
  });

  // Owner & Teacher: Edit work's title, price, or description (department-scoped for dept teachers)
  app.patch('/api/admin/works/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const { title, description, price, category } = req.body ?? {};
      const cleanTitle = typeof title === 'string' ? title.trim() : '';
      const cleanDesc = typeof description === 'string' ? description.trim() : '';
      const numericPrice = Number(price);
      const cleanCategory = typeof category === 'string' ? normalizeCategoryName(category) : '';

      if (cleanTitle.length < 3 || cleanTitle.length > 120) {
        res.status(400).json({ error: 'اسم العمل يجب أن يكون بين 3 و 120 حرفاً.' });
        return;
      }
      if (cleanDesc.length < 10 || cleanDesc.length > 3000) {
        res.status(400).json({ error: 'وصف العمل يجب أن لا يقل عن 10 أحرف.' });
        return;
      }
      if (!Number.isFinite(numericPrice) || numericPrice < 0) {
        res.status(400).json({ error: 'يرجى إدخال سعر صحيح بالريال اليمني.' });
        return;
      }

      const teacherProfilesMap = await getTeacherProfilesMap();
      const deptScope = getTeacherDepartmentScope(req.user!, teacherProfilesMap);

      if (id.startsWith('demo-work-')) {
        const current = await getDemoWorks();
        const idx = current.findIndex((w) => w.id === id);
        if (idx === -1) {
          res.status(404).json({ error: 'العمل غير موجود.' });
          return;
        }
        if (deptScope && !doesDepartmentMatch(deptScope, [current[idx].category, current[idx].student_major])) {
          res.status(403).json({ error: 'لا يمكنك تعديل عمل خارج قسمك.' });
          return;
        }
        current[idx] = {
          ...current[idx],
          title: cleanTitle,
          description: cleanDesc,
          price: numericPrice,
          ...(cleanCategory ? { category: cleanCategory as (typeof CATEGORIES)[number] } : {}),
        };
        await saveDemoWorks(current);
        res.json({ work: current[idx] });
        return;
      }

      const [existingWorkRes, workCategoriesMap, profilesMap] = await Promise.all([
        supabase.from('works').select('id, user_id, category').eq('id', id).maybeSingle(),
        getWorkCategoriesMap(),
        getStudentProfilesMap(),
      ]);
      if (!existingWorkRes.data) {
        res.status(404).json({ error: 'العمل غير موجود.' });
        return;
      }
      if (deptScope) {
        const { data: st } = await supabase
          .from('users')
          .select('id, full_name, major')
          .eq('id', existingWorkRes.data.user_id)
          .maybeSingle();
        const prof = st ? resolveStudentProfile(st, profilesMap) : null;
        const effectiveCat = workCategoriesMap[id] || existingWorkRes.data.category;
        if (!doesDepartmentMatch(deptScope, [effectiveCat, st?.major, prof?.specialty])) {
          res.status(403).json({ error: 'لا يمكنك تعديل عمل خارج قسمك.' });
          return;
        }
      }

      const updatePayload: Record<string, string | number> = {
        title: cleanTitle,
        description: cleanDesc,
        price: numericPrice,
      };
      if (cleanCategory) {
        updatePayload.category = cleanCategory;
      }

      const { data: updated, error } = await updateWorkRecord(id, updatePayload);

      if (error || !updated) {
        res.status(404).json({ error: 'العمل غير موجود أو تعذر تعديله.' });
        return;
      }

      res.json({
        work: {
          ...updated,
          category: cleanCategory || workCategoriesMap[id] || updated.category,
          is_demo: false,
        },
      });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء تعديل العمل.' });
    }
  });

  // Owner & Teacher: Delete abusive review / comment (department-scoped for dept teachers)
  app.delete('/api/admin/reviews/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const teacherProfilesMap = await getTeacherProfilesMap();
      const deptScope = getTeacherDepartmentScope(req.user!, teacherProfilesMap);
      if (deptScope) {
        const allReviews = await getAllReviews();
        const targetRev = allReviews.find((r) => r.id === id);
        if (!targetRev) {
          res.status(404).json({ error: 'التقييم غير موجود.' });
          return;
        }
        const [demoWorks, workCategoriesMap, profilesMap] = await Promise.all([
          getDemoWorks(),
          getWorkCategoriesMap(),
          getStudentProfilesMap(),
        ]);
        const demoWork = demoWorks.find((d) => d.id === targetRev.work_id);
        let workCat = demoWork?.category || '';
        let ownerMajor = demoWork?.student_major || '';
        let ownerSpecialty = '';
        if (!demoWork) {
          const { data: realW } = await supabase.from('works').select('user_id, category').eq('id', targetRev.work_id).maybeSingle();
          workCat = (realW && (workCategoriesMap[targetRev.work_id] || realW.category)) || '';
          if (realW?.user_id) {
            const { data: st } = await supabase.from('users').select('id, full_name, major').eq('id', realW.user_id).maybeSingle();
            ownerMajor = st?.major || '';
            ownerSpecialty = st ? resolveStudentProfile(st, profilesMap).specialty : '';
          }
        }
        if (!doesDepartmentMatch(deptScope, [workCat, ownerMajor, ownerSpecialty])) {
          res.status(403).json({ error: 'لا يمكنك حذف تقييم خارج قسمك.' });
          return;
        }
      }

      const ok = await deleteReviewRecord(id);
      if (!ok) {
        res.status(404).json({ error: 'التقييم غير موجود أو تعذر حذفه.' });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء حذف التقييم.' });
    }
  });

  // Admin: Delete work (department-scoped for dept teachers)
  app.delete('/api/admin/works/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const teacherProfilesMap = await getTeacherProfilesMap();
      const deptScope = getTeacherDepartmentScope(req.user!, teacherProfilesMap);

      if (id.startsWith('demo-work-')) {
        const current = await getDemoWorks();
        const targetDemo = current.find((w) => w.id === id);
        if (!targetDemo) {
          res.status(404).json({ error: 'العمل غير موجود.' });
          return;
        }
        if (deptScope && !doesDepartmentMatch(deptScope, [targetDemo.category, targetDemo.student_major])) {
          res.status(403).json({ error: 'لا يمكنك حذف عمل خارج قسمك.' });
          return;
        }
        const next = current.filter((w) => w.id !== id);
        await saveDemoWorks(next);
        res.json({ ok: true });
        return;
      }

      if (deptScope) {
        const [workRes, workCategoriesMap, profilesMap] = await Promise.all([
          supabase.from('works').select('id, user_id, category').eq('id', id).maybeSingle(),
          getWorkCategoriesMap(),
          getStudentProfilesMap(),
        ]);
        if (!workRes.data) {
          res.status(404).json({ error: 'العمل غير موجود.' });
          return;
        }
        const { data: st } = await supabase.from('users').select('id, full_name, major').eq('id', workRes.data.user_id).maybeSingle();
        const prof = st ? resolveStudentProfile(st, profilesMap) : null;
        if (!doesDepartmentMatch(deptScope, [workCategoriesMap[id] || workRes.data.category, st?.major, prof?.specialty])) {
          res.status(403).json({ error: 'لا يمكنك حذف عمل خارج قسمك.' });
          return;
        }
      }

      const { error } = await supabase.from('works').delete().eq('id', id);
      if (error) {
        res.status(500).json({ error: 'تعذر حذف المنشور.' });
        return;
      }
      await removeWorkCategoryExact(id);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء حذف المنشور.' });
    }
  });

  // Admin: Ban / Unban a student (department-scoped for dept teachers)
  app.patch('/api/admin/students/:id/ban', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const isBanned = Boolean(req.body?.is_banned);

      const [{ data: target }, teacherProfilesMap, profilesMap] = await Promise.all([
        supabase.from('users').select('id, full_name, major, role').eq('id', id).maybeSingle(),
        getTeacherProfilesMap(),
        getStudentProfilesMap(),
      ]);

      if (!target || target.role !== 'student') {
        res.status(404).json({ error: 'الطالب غير موجود.' });
        return;
      }

      const deptScope = getTeacherDepartmentScope(req.user!, teacherProfilesMap);
      if (deptScope) {
        const prof = resolveStudentProfile(target, profilesMap);
        if (!doesDepartmentMatch(deptScope, [target.major, prof.specialty])) {
          res.status(403).json({ error: 'لا يمكنك تعديل حساب طالب خارج قسمك.' });
          return;
        }
      }

      const { data: updated, error } = await supabase
        .from('users')
        .update({ is_banned: isBanned })
        .eq('id', id)
        .select('id, username, full_name, phone, major, role, is_banned, created_at')
        .single();

      if (error || !updated) {
        res.status(500).json({ error: 'تعذر تحديث حالة الحظر.' });
        return;
      }

      if (!isBanned) {
        const resolved = resolveStudentProfile(updated, profilesMap);
        if (resolved.commission_paused) {
          await saveStudentProfileExtra(id, { ...resolved, commission_paused: false });
        }
      }

      res.json({ student: updated });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء تحديث حالة الطالب.' });
    }
  });

  // Admin: Delete a student permanently (including fake/abusive accounts, department-scoped for dept teachers)
  app.delete('/api/admin/students/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const [{ data: target }, teacherProfilesMap, profilesMap] = await Promise.all([
        supabase.from('users').select('id, full_name, major, role').eq('id', id).maybeSingle(),
        getTeacherProfilesMap(),
        getStudentProfilesMap(),
      ]);

      if (!target || target.role !== 'student') {
        res.status(404).json({ error: 'الطالب غير موجود.' });
        return;
      }

      const deptScope = getTeacherDepartmentScope(req.user!, teacherProfilesMap);
      if (deptScope) {
        const prof = resolveStudentProfile(target, profilesMap);
        if (!doesDepartmentMatch(deptScope, [target.major, prof.specialty])) {
          res.status(403).json({ error: 'لا يمكنك حذف حساب طالب خارج قسمك.' });
          return;
        }
      }

      await supabase.from('works').delete().eq('user_id', id);
      const { error } = await supabase.from('users').delete().eq('id', id);
      if (error) {
        res.status(500).json({ error: 'تعذر حذف الطالب.' });
        return;
      }

      if (profilesMap[id]) {
        delete profilesMap[id];
        memoryProfilesMap = profilesMap;
        await writeStorageJson(STUDENT_PROFILES_META_PATH, profilesMap);
      }

      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء حذف الطالب.' });
    }
  });

  // Admin: Set/reset password for a student account (department-scoped for dept teachers)
  app.patch('/api/admin/students/:id/password', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';

      if (rawPassword.length < 6 || rawPassword.length > 128) {
        res.status(400).json({ error: 'كلمة المرور يجب أن لا تقل عن 6 أحرف.' });
        return;
      }

      const [{ data: target }, teacherProfilesMap, profilesMap] = await Promise.all([
        supabase.from('users').select('id, full_name, major, role').eq('id', id).maybeSingle(),
        getTeacherProfilesMap(),
        getStudentProfilesMap(),
      ]);

      if (!target || target.role !== 'student') {
        res.status(404).json({ error: 'الطالب غير موجود.' });
        return;
      }

      const deptScope = getTeacherDepartmentScope(req.user!, teacherProfilesMap);
      if (deptScope) {
        const prof = resolveStudentProfile(target, profilesMap);
        if (!doesDepartmentMatch(deptScope, [target.major, prof.specialty])) {
          res.status(403).json({ error: 'لا يمكنك تعديل حساب طالب خارج قسمك.' });
          return;
        }
      }

      const { error } = await supabase
        .from('users')
        .update({ password: hashPassword(rawPassword) })
        .eq('id', id);

      if (error) {
        res.status(500).json({ error: 'تعذر تحديث كلمة المرور.' });
        return;
      }

      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء تحديث كلمة المرور.' });
    }
  });

  // Admin: Change order status (department-scoped for dept teachers)
  app.patch('/api/admin/orders/:id/status', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const status = typeof req.body?.status === 'string' ? req.body.status.trim() : '';

      if (!ORDER_STATUSES.includes(status as (typeof ORDER_STATUSES)[number])) {
        res.status(400).json({ error: 'حالة الطلب غير صالحة.' });
        return;
      }

      const [teacherProfilesMap, workCategoriesMap, profilesMap] = await Promise.all([
        getTeacherProfilesMap(),
        getWorkCategoriesMap(),
        getStudentProfilesMap(),
      ]);
      const deptScope = getTeacherDepartmentScope(req.user!, teacherProfilesMap);

      if (id.startsWith('demo-order-')) {
        const demoOrders = await getDemoOrders();
        const targetIdx = demoOrders.findIndex((o) => o.id === id);
        if (targetIdx === -1) {
          res.status(404).json({ error: 'الطلب غير موجود.' });
          return;
        }
        const demoWorks = await getDemoWorks();
        const linkedWork = demoWorks.find((w) => w.id === demoOrders[targetIdx].work_id);
        if (deptScope && !doesDepartmentMatch(deptScope, [linkedWork?.category, linkedWork?.student_major])) {
          res.status(403).json({ error: 'لا يمكنك تعديل طلب خارج قسمك.' });
          return;
        }
        demoOrders[targetIdx] = { ...demoOrders[targetIdx], status };
        await saveDemoOrders(demoOrders);
        broadcastNotification({
          userIds: linkedWork?.user_id ? [linkedWork.user_id] : [],
          roles: ['owner', 'teacher'],
          type: 'order_status',
        });
        res.json({ order: demoOrders[targetIdx] });
        return;
      }

      if (deptScope) {
        const { data: orderRow } = await supabase.from('orders').select('id, work_id').eq('id', id).maybeSingle();
        if (!orderRow) {
          res.status(404).json({ error: 'الطلب غير موجود.' });
          return;
        }
        const { data: workRow } = await supabase.from('works').select('user_id, category').eq('id', orderRow.work_id).maybeSingle();
        const { data: stRow } = workRow?.user_id
          ? await supabase.from('users').select('id, full_name, major').eq('id', workRow.user_id).maybeSingle()
          : { data: null };
        const prof = stRow ? resolveStudentProfile(stRow, profilesMap) : null;
        if (!doesDepartmentMatch(deptScope, [workRow ? workCategoriesMap[orderRow.work_id] || workRow.category : '', stRow?.major, prof?.specialty])) {
          res.status(403).json({ error: 'لا يمكنك تعديل طلب خارج قسمك.' });
          return;
        }
      }

      const { data: updated, error } = await supabase
        .from('orders')
        .update({ status })
        .eq('id', id)
        .select('*')
        .single();

      if (error || !updated) {
        res.status(500).json({ error: 'تعذر تحديث حالة الطلب.' });
        return;
      }

      const { data: linkedWork } = await supabase
        .from('works')
        .select('user_id')
        .eq('id', updated.work_id)
        .maybeSingle();

      broadcastNotification({
        userIds: linkedWork?.user_id ? [linkedWork.user_id] : [],
        roles: ['owner', 'teacher'],
        type: 'order_status',
      });

      res.json({ order: normalizeOrderRow(updated) });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء تحديث حالة الطلب.' });
    }
  });

  // Owner & Lead Teacher (Amani Ai): Create a new department-scoped teacher account
  app.post('/api/admin/teachers', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const teacherProfilesMap = await getTeacherProfilesMap();
      if (req.user!.role !== 'owner' && !isLeadTeacher(req.user!, teacherProfilesMap)) {
        res.status(403).json({ error: 'إضافة الأساتذة مخصصة للمالك والأستاذة المشرفة العامة فقط.' });
        return;
      }

      const { full_name, major, specialty, phone, password } = req.body ?? {};
      const cleanName = typeof full_name === 'string' ? full_name.trim() : '';
      const cleanMajor = typeof major === 'string' ? normalizeCategoryName(major) : '';
      const cleanSpecialty = typeof specialty === 'string' ? specialty.trim().slice(0, 80) : '';
      const cleanPhone = typeof phone === 'string' ? phone.trim().slice(0, 25) : '';
      const rawPassword = typeof password === 'string' ? password : '';

      if (cleanName.length < 2 || cleanName.length > 80) {
        res.status(400).json({ error: 'يرجى إدخال اسم الأستاذ / الأستاذة الكامل بشكل صحيح.' });
        return;
      }
      if (!cleanMajor) {
        res.status(400).json({ error: 'يرجى تحديد القسم الذي يدرسه الأستاذ لربط صلاحياته به.' });
        return;
      }
      if (rawPassword.length < 6 || rawPassword.length > 128) {
        res.status(400).json({ error: 'كلمة المرور يجب أن لا تقل عن 6 أحرف.' });
        return;
      }

      const baseUsername = cleanName.replace(/\s+/g, '') || 'teacher';
      const autoUsername = `${baseUsername}${crypto.randomInt(1000, 999999)}`;
      const passwordHash = hashPassword(rawPassword);

      const { data: created, error } = await supabase
        .from('users')
        .insert({
          username: autoUsername,
          full_name: cleanName,
          phone: cleanPhone,
          major: cleanMajor,
          password: passwordHash,
          role: 'teacher',
          is_banned: false,
        })
        .select('id, username, full_name, phone, major, role, is_banned, created_at')
        .single();

      if (error || !created) {
        res.status(500).json({ error: error?.message || 'تعذر إضافة حساب الأستاذ / الأستاذة.' });
        return;
      }

      const effectiveSpecialty = cleanSpecialty || cleanMajor;
      await saveTeacherProfileExtra(created.id, {
        specialty: effectiveSpecialty,
        is_department_teacher: true,
      });

      broadcastNotification({ roles: ['owner', 'teacher'], type: 'user_registered' });
      res.status(201).json({
        teacher: {
          ...created,
          teacher_specialty: effectiveSpecialty,
          is_lead_teacher: false,
        },
      });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء إضافة الأستاذ / الأستاذة.' });
    }
  });

  // Owner & Lead Teacher: Ban / Unban a teacher
  app.patch('/api/admin/teachers/:id/ban', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const isBanned = Boolean(req.body?.is_banned);
      const teacherProfilesMap = await getTeacherProfilesMap();

      if (req.user!.role !== 'owner' && !isLeadTeacher(req.user!, teacherProfilesMap)) {
        res.status(403).json({ error: 'هذه الصلاحية مخصصة للمالك والأستاذة المشرفة العامة فقط.' });
        return;
      }

      const { data: target } = await supabase
        .from('users')
        .select('id, full_name, major, role')
        .eq('id', id)
        .maybeSingle();

      if (!target || target.role !== 'teacher') {
        res.status(404).json({ error: 'الأستاذ / الأستاذة غير موجود.' });
        return;
      }
      if (req.user!.role !== 'owner' && (target.id === req.user!.id || isLeadTeacher(target, teacherProfilesMap))) {
        res.status(403).json({ error: 'لا يمكن تعديل حالة المشرفة العامة.' });
        return;
      }

      const { data: updated, error } = await supabase
        .from('users')
        .update({ is_banned: isBanned })
        .eq('id', id)
        .select('id, username, full_name, phone, major, role, is_banned, created_at')
        .single();

      if (error || !updated) {
        res.status(500).json({ error: 'تعذر تحديث حالة الأستاذ.' });
        return;
      }

      res.json({
        teacher: {
          ...updated,
          teacher_specialty: teacherProfilesMap[updated.id]?.specialty || updated.major,
          is_lead_teacher: isLeadTeacher(updated, teacherProfilesMap),
        },
      });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء تحديث حالة الأستاذ.' });
    }
  });

  // Owner & Lead Teacher: Assign / update teacher department
  app.patch('/api/admin/teachers/:id/major', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const cleanMajor = typeof req.body?.major === 'string' ? normalizeCategoryName(req.body.major) : '';
      const teacherProfilesMap = await getTeacherProfilesMap();

      if (req.user!.role !== 'owner' && !isLeadTeacher(req.user!, teacherProfilesMap)) {
        res.status(403).json({ error: 'هذه الصلاحية مخصصة للمالك والأستاذة المشرفة العامة فقط.' });
        return;
      }
      if (!cleanMajor) {
        res.status(400).json({ error: 'القسم المحدد غير صالح.' });
        return;
      }

      const { data: target } = await supabase
        .from('users')
        .select('id, full_name, major, role')
        .eq('id', id)
        .maybeSingle();

      if (!target || target.role !== 'teacher') {
        res.status(404).json({ error: 'الأستاذ / الأستاذة غير موجود.' });
        return;
      }
      if (req.user!.role !== 'owner' && (target.id === req.user!.id || isLeadTeacher(target, teacherProfilesMap))) {
        res.status(403).json({ error: 'لا يمكن تعديل قسم المشرفة العامة.' });
        return;
      }

      const { data: updated, error } = await supabase
        .from('users')
        .update({ major: cleanMajor })
        .eq('id', id)
        .select('id, username, full_name, phone, major, role, is_banned, created_at')
        .single();

      if (error || !updated) {
        res.status(500).json({ error: 'تعذر تحديث قسم الأستاذ.' });
        return;
      }

      const existingMeta = teacherProfilesMap[id];
      await saveTeacherProfileExtra(id, {
        specialty: existingMeta?.specialty || cleanMajor,
        is_department_teacher: true,
      });

      res.json({
        teacher: {
          ...updated,
          teacher_specialty: existingMeta?.specialty || cleanMajor,
          is_lead_teacher: false,
        },
      });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء تحديث قسم الأستاذ.' });
    }
  });

  // Owner & Lead Teacher: Delete a teacher permanently
  app.delete('/api/admin/teachers/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const teacherProfilesMap = await getTeacherProfilesMap();

      if (req.user!.role !== 'owner' && !isLeadTeacher(req.user!, teacherProfilesMap)) {
        res.status(403).json({ error: 'هذه الصلاحية مخصصة للمالك والأستاذة المشرفة العامة فقط.' });
        return;
      }

      const { data: target } = await supabase
        .from('users')
        .select('id, full_name, major, role')
        .eq('id', id)
        .maybeSingle();

      if (!target || target.role !== 'teacher') {
        res.status(404).json({ error: 'الأستاذ / الأستاذة غير موجود.' });
        return;
      }
      if (req.user!.role !== 'owner' && (target.id === req.user!.id || isLeadTeacher(target, teacherProfilesMap))) {
        res.status(403).json({ error: 'لا يمكن حذف حساب المشرفة العامة.' });
        return;
      }

      const { error } = await supabase.from('users').delete().eq('id', id);
      if (error) {
        res.status(500).json({ error: 'تعذر حذف الأستاذ.' });
        return;
      }

      if (teacherProfilesMap[id]) {
        delete teacherProfilesMap[id];
        memoryTeacherProfilesMap = teacherProfilesMap;
        await writeStorageJson(TEACHER_PROFILES_META_PATH, teacherProfilesMap);
      }

      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'حدث خطأ أثناء حذف الأستاذ.' });
    }
  });

  // ==================== 10% COMMISSION & RECEIPT SYSTEM ====================

  // Student: List own 10% site commissions (strictly scoped & non-blocking for legacy accounts)
  app.get('/api/my-commissions', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      await enforceCommissionDeadlines();
      const list = await getCommissions();
      const mine = (Array.isArray(list) ? list : [])
        .filter((c) => c.student_id === req.user!.id)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      res.json({ commissions: mine });
    } catch {
      res.json({ commissions: [] });
    }
  });

  // Student: Upload transfer receipt photo for a specific commission inside the same request
  app.post('/api/my-commissions/:id/receipt', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const receiptUrl = typeof req.body?.receipt_url === 'string' ? req.body.receipt_url.trim() : '';

      if (!receiptUrl || !isSafeHttpUrl(receiptUrl)) {
        res.status(400).json({ error: 'رابط صورة التحويل غير صالح.' });
        return;
      }

      const list = await getCommissions();
      const idx = list.findIndex((c) => c.id === id && c.student_id === req.user!.id);
      if (idx === -1) {
        res.status(404).json({ error: 'سجل النسبة غير موجود.' });
        return;
      }

      if (list[idx].status === 'confirmed') {
        res.status(400).json({ error: 'تم تأكيد دفع هذه النسبة مسبقاً.' });
        return;
      }

      list[idx] = {
        ...list[idx],
        receipt_url: receiptUrl,
        receipt_uploaded_at: new Date().toISOString(),
        status: 'receipt_uploaded',
      };
      await saveCommissions(list);

      broadcastNotification({
        userIds: [req.user!.id],
        roles: ['owner', 'teacher'],
        type: 'commission_receipt_uploaded',
      });

      res.json({ commission: list[idx] });
    } catch {
      res.status(500).json({ error: 'تعذر حفظ صورة التحويل.' });
    }
  });

  // Owner & Teachers: View 10% platform commissions ("نسب الموقع") - department-scoped for dept teachers
  app.get('/api/admin/commissions', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      await enforceCommissionDeadlines();
      const [list, profilesMap, teacherProfilesMap, studentsRes] = await Promise.all([
        getCommissions(),
        getStudentProfilesMap(),
        getTeacherProfilesMap(),
        supabase.from('users').select('id, full_name, major, is_banned').eq('role', 'student'),
      ]);
      const studentMap = new Map((studentsRes.data || []).map((s) => [s.id, s]));
      const deptScope = getTeacherDepartmentScope(req.user!, teacherProfilesMap);

      const scopedList = deptScope
        ? list.filter((c) => {
            const st = studentMap.get(c.student_id);
            const prof = st ? resolveStudentProfile(st, profilesMap) : profilesMap[c.student_id];
            return doesDepartmentMatch(deptScope, [st?.major, prof?.specialty]);
          })
        : list;

      const enriched = scopedList
        .map((c) => {
          const st = studentMap.get(c.student_id);
          const prof = profilesMap[c.student_id];
          const isPaused = Boolean(st?.is_banned) || Boolean(prof?.commission_paused);
          return {
            ...c,
            student_name: st?.full_name || c.student_name,
            student_is_paused: isPaused,
          };
        })
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      res.json({ commissions: enriched });
    } catch {
      res.status(500).json({ error: 'تعذر تحميل سجل نسب الموقع.' });
    }
  });

  // Owner & Teachers: Confirm commission payment & auto-restore student account (department-scoped for dept teachers)
  app.patch('/api/admin/commissions/:id/confirm', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const [list, teacherProfilesMap, profilesMap] = await Promise.all([
        getCommissions(),
        getTeacherProfilesMap(),
        getStudentProfilesMap(),
      ]);
      const idx = list.findIndex((c) => c.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'سجل النسبة غير موجود.' });
        return;
      }

      const studentId = list[idx].student_id;
      const { data: stCheck } = await supabase
        .from('users')
        .select('id, full_name, major, is_banned')
        .eq('id', studentId)
        .maybeSingle();

      const deptScope = getTeacherDepartmentScope(req.user!, teacherProfilesMap);
      if (deptScope) {
        const prof = stCheck ? resolveStudentProfile(stCheck, profilesMap) : profilesMap[studentId];
        if (!doesDepartmentMatch(deptScope, [stCheck?.major, prof?.specialty])) {
          res.status(403).json({ error: 'لا يمكنك تأكيد نسبة طالب خارج قسمك.' });
          return;
        }
      }

      const nowIso = new Date().toISOString();
      list[idx] = {
        ...list[idx],
        status: 'confirmed',
        confirmed_at: nowIso,
        confirmed_by: req.user!.full_name,
      };
      await saveCommissions(list);

      const nowMs = Date.now();
      const hasOtherOverdue = list.some(
        (c) =>
          c.id !== id &&
          c.student_id === studentId &&
          c.status === 'pending' &&
          Number.isFinite(new Date(c.due_at).getTime()) &&
          nowMs >= new Date(c.due_at).getTime()
      );

      if (!hasOtherOverdue && stCheck) {
        const prof = resolveStudentProfile(stCheck, profilesMap);
        if (prof.commission_paused || stCheck.is_banned) {
          await supabase.from('users').update({ is_banned: false }).eq('id', studentId);
          await saveStudentProfileExtra(studentId, { ...prof, commission_paused: false });
        }
      }

      broadcastNotification({
        userIds: [studentId],
        roles: ['owner', 'teacher'],
        type: 'commission_confirmed',
      });

      res.json({ commission: { ...list[idx], student_is_paused: hasOtherOverdue } });
    } catch {
      res.status(500).json({ error: 'تعذر تأكيد الدفع.' });
    }
  });

  // Owner & Teachers: Temporarily suspend or unsuspend a student account from "نسب الموقع"
  app.patch('/api/admin/commissions/:id/suspend', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const [list, teacherProfilesMap, profilesMap] = await Promise.all([
        getCommissions(),
        getTeacherProfilesMap(),
        getStudentProfilesMap(),
      ]);
      const target = list.find((c) => c.id === id);
      if (!target) {
        res.status(404).json({ error: 'سجل النسبة غير موجود.' });
        return;
      }

      const { data: stRow } = await supabase
        .from('users')
        .select('id, full_name, major, is_banned')
        .eq('id', target.student_id)
        .maybeSingle();

      if (!stRow) {
        res.status(404).json({ error: 'حساب الطالب غير موجود.' });
        return;
      }

      const prof = resolveStudentProfile(stRow, profilesMap);
      const deptScope = getTeacherDepartmentScope(req.user!, teacherProfilesMap);
      if (deptScope && !doesDepartmentMatch(deptScope, [stRow.major, prof.specialty])) {
        res.status(403).json({ error: 'لا يمكنك إيقاف حساب طالب خارج قسمك.' });
        return;
      }

      const currentlyPaused = Boolean(stRow.is_banned) || Boolean(prof.commission_paused);
      const nextPaused = typeof req.body?.paused === 'boolean' ? req.body.paused : !currentlyPaused;

      await supabase.from('users').update({ is_banned: nextPaused }).eq('id', target.student_id);
      await saveStudentProfileExtra(target.student_id, { ...prof, commission_paused: nextPaused });

      broadcastNotification({
        userIds: [target.student_id],
        roles: ['owner', 'teacher'],
        type: 'commission_account_pause',
      });

      res.json({ ok: true, paused: nextPaused, student_id: target.student_id });
    } catch {
      res.status(500).json({ error: 'تعذر تحديث حالة إيقاف الحساب.' });
    }
  });

  return app;
}

async function startServer() {
  const app = await createApp();

  // Vite integration in dev vs static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Periodic background check for 24-hour unpaid commissions
  const deadlineTimer = setInterval(() => {
    enforceCommissionDeadlines().catch(() => {});
  }, 60 * 1000);
  if (typeof deadlineTimer.unref === 'function') {
    deadlineTimer.unref();
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GTI-Market server running on port ${PORT}`);
  });
}

const isDirectEntry =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (!process.env.VERCEL && isDirectEntry) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
