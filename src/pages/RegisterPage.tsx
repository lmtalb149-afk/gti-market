import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Crown, BookOpen, PenLine, UserPlus, ShieldCheck } from 'lucide-react';
import type { AvatarStyle, Gender, TalentSpecialty, UserRole } from '../types';
import {
  CUSTOM_CATEGORY_SENTINEL,
  getSafeInternalRedirect,
  inferSpecialtyFromMajor,
  normalizeCategoryName,
  STUDENT_REGISTRATION_MAJORS,
  TALENT_SPECIALTIES,
} from '../lib/constants';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';

interface RegisterPageProps {
  role: UserRole;
}

const ROLE_CONFIG: Record<
  UserRole,
  {
    title: string;
    subtitle: string;
    borderClass: string;
    iconBgClass: string;
    btnClass: string;
    focusClass: string;
    linkColorClass: string;
    loginPath: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  owner: {
    title: 'تسجيل حساب المالك',
    subtitle: 'صفحة مخصصة لمالك معهد GTI فقط للحصول على صلاحيات الإدارة الكاملة.',
    borderClass: 'border-2 border-amber-400 shadow-[0_20px_50px_rgba(245,158,11,0.18)]',
    iconBgClass: 'bg-gradient-to-br from-amber-400 via-yellow-500 to-orange-500 text-white shadow-lg shadow-amber-500/30',
    btnClass: 'bg-gradient-to-l from-amber-400 via-yellow-500 to-orange-500 hover:brightness-105 text-white shadow-lg shadow-amber-500/35',
    focusClass: 'focus:border-amber-500 focus:ring-amber-500/20',
    linkColorClass: 'text-amber-600 hover:text-amber-700',
    loginPath: '/login-owner',
    Icon: Crown,
  },
  teacher: {
    title: 'تسجيل حساب الأستاذة',
    subtitle: 'صفحة مخصصة للأستاذة فقط للانضمام إلى إدارة ومراقبة أعمال الطلاب.',
    borderClass: 'border-2 border-purple-500 shadow-[0_20px_50px_rgba(124,58,237,0.18)]',
    iconBgClass: 'bg-gradient-to-br from-violet-500 via-purple-600 to-indigo-700 text-white shadow-lg shadow-purple-500/30',
    btnClass: 'bg-gradient-to-l from-violet-500 via-purple-600 to-indigo-700 hover:brightness-105 text-white shadow-lg shadow-purple-500/35',
    focusClass: 'focus:border-purple-500 focus:ring-purple-500/20',
    linkColorClass: 'text-[#7C3AED] hover:text-[#6D28D9]',
    loginPath: '/login-teacher',
    Icon: BookOpen,
  },
  student: {
    title: 'تسجيل حساب طالب / طالبة جديد',
    subtitle: 'يتم إنشاء حسابك الخاص وبطاقتك في «مواهب GTI» تلقائياً بنفس الاسم والتخصص والمهارات لاستقبال كل الطلبات.',
    borderClass: 'border-2 border-[#2563EB]/75 shadow-[0_20px_50px_rgba(37,99,235,0.14)]',
    iconBgClass: 'bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white shadow-lg shadow-[#2563EB]/25',
    btnClass: 'bg-gradient-to-l from-[#2563EB] to-[#7C3AED] hover:brightness-105 text-white shadow-lg shadow-[#2563EB]/25',
    focusClass: 'focus:border-[#2563EB] focus:ring-[#2563EB]/20',
    linkColorClass: 'text-[#2563EB] hover:text-[#7C3AED]',
    loginPath: '/login-student',
    Icon: PenLine,
  },
};

export function RegisterPage({ role }: RegisterPageProps) {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const config = ROLE_CONFIG[role];
  const RoleIcon = config.Icon;

  const redirectParam = getSafeInternalRedirect(searchParams.get('redirect'));
  const categoryParam = normalizeCategoryName(searchParams.get('category') || '');
  const initialMajorFromParam = categoryParam
    ? STUDENT_REGISTRATION_MAJORS.includes(categoryParam)
      ? categoryParam
      : CUSTOM_CATEGORY_SENTINEL
    : '';
  const initialCustomMajor =
    categoryParam && !STUDENT_REGISTRATION_MAJORS.includes(categoryParam) ? categoryParam : '';
  const initialSpecialtyFromParam: TalentSpecialty = TALENT_SPECIALTIES.includes(
    categoryParam as TalentSpecialty
  )
    ? (categoryParam as TalentSpecialty)
    : categoryParam
    ? inferSpecialtyFromMajor(categoryParam)
    : 'مصمم';

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [major, setMajor] = useState(initialMajorFromParam);
  const [customMajor, setCustomMajor] = useState(initialCustomMajor);
  const [gender, setGender] = useState<Gender>('male');
  const [aliasName, setAliasName] = useState('');
  const [specialty, setSpecialty] = useState<TalentSpecialty>(initialSpecialtyFromParam);
  const [specialtyTouched, setSpecialtyTouched] = useState(Boolean(categoryParam));
  const [skills, setSkills] = useState('');
  const [avatarStyle, setAvatarStyle] = useState<AvatarStyle>('hijab');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const effectiveMajor =
    major === CUSTOM_CATEGORY_SENTINEL ? normalizeCategoryName(customMajor) : normalizeCategoryName(major);

  const loginSearch = new URLSearchParams();
  if (redirectParam) loginSearch.set('redirect', redirectParam);
  if (categoryParam) loginSearch.set('category', categoryParam);
  const loginLinkTo = loginSearch.toString()
    ? `${config.loginPath}?${loginSearch.toString()}`
    : config.loginPath;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (role === 'student' && !effectiveMajor) {
      setError('يرجى اختيار قسمك أو كتابة تخصصك لإتمام التسجيل.');
      return;
    }

    if (password !== confirmPassword) {
      setError('كلمتا المرور غير متطابقتين.');
      return;
    }

    if (!acceptedTerms) {
      setError('يجب الموافقة على شروط الاستخدام وسياسة الخصوصية لإتمام التسجيل.');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        first_name: firstName,
        last_name: lastName,
        major: role === 'student' ? effectiveMajor : undefined,
        password,
        confirmPassword,
        role,
        ...(role === 'student'
          ? {
              gender,
              specialty,
              skills,
              ...(gender === 'female'
                ? {
                    alias_name: aliasName.trim() || `${firstName.trim()}. ${(lastName.trim()[0] || 'G').toUpperCase()}`,
                    avatar_style: avatarStyle,
                    phone: '',
                  }
                : {
                    phone: phone.trim(),
                  }),
            }
          : {}),
      });

      if (role === 'teacher' || role === 'owner') {
        navigate('/admin');
      } else if (redirectParam) {
        const nextUrl =
          categoryParam && !redirectParam.includes('category=')
            ? `${redirectParam}${redirectParam.includes('?') ? '&' : '?'}category=${encodeURIComponent(categoryParam)}`
            : redirectParam;
        navigate(nextUrl);
      } else {
        navigate('/my-account');
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('تعذر إتمام التسجيل، يرجى المحاولة مجدداً.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-12rem)] flex items-center justify-center px-4 py-10 bg-slate-50/50">
      <div className={`w-full max-w-lg bg-white rounded-3xl p-7 sm:p-8 space-y-6 ${config.borderClass}`}>
        <div className="text-center space-y-3">
          <div className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center ${config.iconBgClass}`}>
            <RoleIcon className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#0F172A]">{config.title}</h1>
          <p className="text-sm text-slate-600">{config.subtitle}</p>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {role === 'student' && (
            <div>
              <label className="block text-sm font-bold text-[#0F172A] mb-1.5">نوع الحساب</label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setGender('male')}
                  className={`py-2.5 px-4 rounded-2xl text-sm font-extrabold border transition-all cursor-pointer ${
                    gender === 'male'
                      ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  طالب
                </button>
                <button
                  type="button"
                  onClick={() => setGender('female')}
                  className={`py-2.5 px-4 rounded-2xl text-sm font-extrabold border transition-all cursor-pointer ${
                    gender === 'female'
                      ? 'bg-[#7C3AED] text-white border-[#7C3AED] shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  طالبة (خصوصية تامة)
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-[#0F172A] mb-1.5">الاسم</label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="الاسم الأول"
                className={`w-full px-4 py-2.5 rounded-2xl border border-slate-300 text-sm focus:outline-none focus:ring-2 ${config.focusClass}`}
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#0F172A] mb-1.5">اللقب</label>
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="اللقب"
                className={`w-full px-4 py-2.5 rounded-2xl border border-slate-300 text-sm focus:outline-none focus:ring-2 ${config.focusClass}`}
              />
            </div>
          </div>

          {role === 'student' && gender === 'female' && (
            <div className="rounded-2xl bg-purple-50/80 border border-purple-200 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#7C3AED]">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>حماية خصوصية الطالبات: لا يُعرض اسمكِ الكامل ولا رقمكِ ولا صورتكِ الشخصية أبداً.</span>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  الاسم المستعار للعرض العام (مثال: سارة. A)
                </label>
                <input
                  type="text"
                  value={aliasName}
                  onChange={(e) => setAliasName(e.target.value)}
                  placeholder="مثال: سارة. A (يُنشأ تلقائياً إن تُرك فارغاً)"
                  className="w-full px-3.5 py-2 rounded-xl border border-purple-200 bg-white text-sm focus:outline-none focus:border-[#7C3AED]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  شكل الأيقونة في المواهب
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAvatarStyle('hijab')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                      avatarStyle === 'hijab'
                        ? 'bg-[#7C3AED] text-white border-[#7C3AED]'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    أيقونة بنت محجبة
                  </button>
                  <button
                    type="button"
                    onClick={() => setAvatarStyle('initial')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                      avatarStyle === 'initial'
                        ? 'bg-[#7C3AED] text-white border-[#7C3AED]'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    أول حرف من الاسم
                  </button>
                </div>
              </div>
            </div>
          )}

          {role === 'student' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
                    القسم بالمعهد / المجال <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    value={major}
                    onChange={(e) => {
                      const val = e.target.value;
                      setMajor(val);
                      if (val && val !== CUSTOM_CATEGORY_SENTINEL && !specialtyTouched) {
                        setSpecialty(inferSpecialtyFromMajor(val));
                      }
                    }}
                    className={`w-full px-4 py-2.5 rounded-2xl border border-slate-300 bg-white text-sm font-medium focus:outline-none focus:ring-2 ${config.focusClass}`}
                  >
                    <option value="">— اختر قسمك أو مجالك —</option>
                    {STUDENT_REGISTRATION_MAJORS.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    <option value={CUSTOM_CATEGORY_SENTINEL}>تخصص آخر (اكتب تخصصك)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
                    التخصص في مواهب GTI <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    value={specialty}
                    onChange={(e) => {
                      setSpecialty(e.target.value as TalentSpecialty);
                      setSpecialtyTouched(true);
                    }}
                    className={`w-full px-4 py-2.5 rounded-2xl border border-slate-300 bg-white text-sm font-medium focus:outline-none focus:ring-2 ${config.focusClass}`}
                  >
                    {TALENT_SPECIALTIES.map((sp) => (
                      <option key={sp} value={sp}>
                        {sp}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {major === CUSTOM_CATEGORY_SENTINEL && (
                <div>
                  <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
                    اكتب اسم قسمك أو مجالك التخصصي <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={customMajor}
                    onChange={(e) => {
                      const next = e.target.value;
                      setCustomMajor(next);
                      if (next.trim() && !specialtyTouched) {
                        setSpecialty(inferSpecialtyFromMajor(next));
                      }
                    }}
                    placeholder="مثال: التصوير والمونتاج، الترجمة، إدارة المتاجر..."
                    className={`w-full px-4 py-2.5 rounded-2xl border border-slate-300 text-sm focus:outline-none focus:ring-2 ${config.focusClass}`}
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
                  المهارات (افصل بينها بفاصلة)
                </label>
                <input
                  type="text"
                  value={skills}
                  onChange={(e) => setSkills(e.target.value)}
                  placeholder="مثال: فوتوشوب، تصميم شعارات، هوية بصرية"
                  className={`w-full px-4 py-2.5 rounded-2xl border border-slate-300 text-sm focus:outline-none focus:ring-2 ${config.focusClass}`}
                />
              </div>

              {gender === 'male' && (
                <div>
                  <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
                    رقم الواتساب (لاستقبال طلبات الخدمات والتوظيف)
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="77XXXXXXX"
                    className={`w-full px-4 py-2.5 rounded-2xl border border-slate-300 text-sm text-right focus:outline-none focus:ring-2 ${config.focusClass}`}
                  />
                </div>
              )}
            </>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-[#0F172A] mb-1.5">كلمة المرور</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="6 أحرف على الأقل"
                className={`w-full px-4 py-2.5 rounded-2xl border border-slate-300 text-sm focus:outline-none focus:ring-2 ${config.focusClass}`}
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#0F172A] mb-1.5">تأكيد كلمة المرور</label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="أعد كتابة كلمة المرور"
                className={`w-full px-4 py-2.5 rounded-2xl border border-slate-300 text-sm focus:outline-none focus:ring-2 ${config.focusClass}`}
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs sm:text-sm text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              required
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB] cursor-pointer shrink-0"
            />
            <span className="leading-relaxed font-medium">
              أوافق على{' '}
              <Link
                to="/terms"
                target="_blank"
                rel="noopener noreferrer"
                className="font-extrabold text-[#2563EB] hover:underline"
              >
                شروط الاستخدام
              </Link>{' '}
              و
              <Link
                to="/privacy-girls"
                target="_blank"
                rel="noopener noreferrer"
                className="font-extrabold text-[#7C3AED] hover:underline"
              >
                سياسة الخصوصية
              </Link>
              .
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className={`w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full font-extrabold text-sm transition-all duration-200 hover:scale-[1.01] active:scale-95 cursor-pointer disabled:opacity-60 ${config.btnClass}`}
          >
            <UserPlus className="w-4 h-4" />
            {submitting ? 'جاري إنشاء الحساب...' : 'تسجيل الحساب'}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100 text-center text-sm text-slate-600">
          لديك حساب بالفعل؟{' '}
          <Link to={loginLinkTo} className={`font-extrabold hover:underline ${config.linkColorClass}`}>
            تسجيل الدخول من هنا
          </Link>
        </div>
      </div>
    </div>
  );
}
