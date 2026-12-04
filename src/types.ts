export type Category =
  | 'برمجة المواقع والتطبيقات'
  | 'الذكاء الاصطناعي وتحليل البيانات'
  | 'الشبكات وأمن المعلومات'
  | 'الاتصالات والألياف البصرية'
  | 'التصميم الجرافيكي والمونتاج'
  | 'التصميم الهندسي - AutoCAD و 3D'
  | 'صيانة وبرمجة الهواتف الذكية'
  | 'المحاسبة والأنظمة المصرفية'
  | 'السكرتارية وإدارة المكاتب'
  | 'مهارات الحاسوب ICDL';

export type TalentSpecialty = 'مصمم' | 'مسوق' | 'مبرمج' | 'محاسب' | 'مصور' | 'كاتب بحوث';
export type Gender = 'male' | 'female';
export type AvatarStyle = 'hijab' | 'initial';
export type WalletType = 'jaib' | 'floosak' | 'onecash' | 'kuraimi';
export type CommissionStatus = 'pending' | 'receipt_uploaded' | 'confirmed';

export type UserRole = 'student' | 'teacher' | 'owner';
export type OrderStatus = 'جديد' | 'قيد التنفيذ' | 'تم التسليم' | 'ملغي';
export type WorkSortOption = 'newest' | 'cheapest' | 'expensive' | 'top_rated';

export type FemaleRequestStatus =
  | 'pending_teacher'
  | 'teacher_approved'
  | 'teacher_rejected'
  | 'student_accepted'
  | 'student_declined';

export interface User {
  id: string;
  username: string;
  full_name: string;
  last_name?: string;
  phone: string;
  major: string;
  avatar_url?: string;
  role: UserRole;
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
  teacher_specialty?: string;
  is_lead_teacher?: boolean;
}

export interface Review {
  id: string;
  work_id: string;
  order_id: string;
  student_id: string;
  reviewer_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface Work {
  id: string;
  user_id: string;
  student_name: string;
  student_phone?: string;
  student_major?: string;
  student_avatar?: string;
  student_gender?: Gender;
  student_specialty?: TalentSpecialty;
  student_avatar_style?: AvatarStyle;
  title: string;
  description: string;
  price: number;
  category: string;
  image_url: string;
  file_url: string;
  avg_rating?: number;
  reviews_count?: number;
  completed_orders_count?: number;
  is_demo?: boolean;
  is_quick_service?: boolean;
  delivery_time?: string;
  created_at: string;
}

export interface TalentCardItem {
  id: string;
  display_name: string;
  gender: Gender;
  specialty: TalentSpecialty;
  major: string;
  skills: string[];
  bio?: string;
  phone: string; // Always '' for female students
  avatar_url: string; // Always '' for female students
  avatar_style: AvatarStyle;
  avg_rating: number;
  reviews_count: number;
  works_count: number;
  completed_orders_count: number;
  preview_works: Array<{
    id: string;
    title: string;
    image_url: string;
    price: number;
    category: string;
  }>;
  is_demo?: boolean;
}

export interface FemaleHireRequest {
  id: string;
  student_id: string;
  student_alias: string;
  student_real_name?: string; // Only visible to Teacher/Owner
  student_specialty: string;
  company_name: string;
  work_type: string;
  budget: string;
  company_phone: string; // Hidden from student until student_accepted
  status: FemaleRequestStatus;
  request_kind?: 'service' | 'hire';
  teacher_reviewed_by?: string;
  teacher_reviewed_at?: string;
  student_responded_at?: string;
  created_at: string;
}

export interface MaleHireRequest {
  id: string;
  student_id: string;
  student_name: string;
  student_phone: string;
  student_specialty: string;
  primary_wallet_type?: WalletType | '';
  primary_wallet_label?: string;
  primary_wallet_number?: string;
  company_name: string;
  work_type: string;
  budget: string;
  company_phone: string;
  request_kind?: 'service' | 'hire';
  status: 'جديد' | 'تم التواصل' | 'مقبول' | 'معتذر';
  created_at: string;
}

export interface Order {
  id: string;
  work_id: string;
  work_title: string;
  buyer_name: string;
  buyer_phone: string;
  buyer_address?: string;
  message: string;
  status: OrderStatus;
  student_id?: string;
  student_name?: string;
  student_phone?: string;
  primary_wallet_label?: string;
  primary_wallet_number?: string;
  has_review?: boolean;
  created_at: string;
}

export interface CommissionRecord {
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
  student_is_paused?: boolean;
  created_at: string;
}

export interface TopStudent {
  id: string;
  full_name: string;
  major: string;
  phone: string;
  avatar_url: string;
  gender?: Gender;
  specialty?: TalentSpecialty;
  avatar_style?: AvatarStyle;
  avg_rating: number;
  reviews_count: number;
  works_count: number;
  completed_orders_count: number;
}

export interface StorageFileItem {
  name: string;
  path: string;
  url: string;
  size: number;
  mimeType: string;
  created_at: string;
}

export type NotificationCategory = 'طلب جديد' | 'قبول' | 'رفض' | 'رسالة من الإدارة';

export interface NotificationItem {
  id: string;
  category: NotificationCategory;
  title: string;
  description: string;
  created_at: string;
  targetPath: string;
  isUnread: boolean;
}

