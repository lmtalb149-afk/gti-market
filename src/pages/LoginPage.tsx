import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { LogIn, ArrowRight } from 'lucide-react';
import type { UserRole } from '../types';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';
import { getSafeInternalRedirect, normalizeCategoryName } from '../lib/constants';

interface LoginPageProps {
  role: UserRole;
}

const ROLE_THEME: Record<
  UserRole,
  {
    title: string;
    subtitle: string;
    submitLabel: string;
    emoji: string;
    borderClass: string;
    iconBgClass: string;
    btnClass: string;
    focusClass: string;
    linkColorClass: string;
    registerPath?: string;
    registerLabel?: string;
  }
> = {
  owner: {
    title: 'دخول الإدارة',
    subtitle: 'للمالك والأستاذة Amani Ai فقط',
    submitLabel: 'دخول الإدارة',
    emoji: '👑',
    borderClass: 'border-2 border-amber-400 shadow-[0_20px_50px_rgba(245,158,11,0.18)]',
    iconBgClass: 'bg-gradient-to-br from-[#0F172A] via-slate-900 to-amber-900 border-2 border-amber-400 text-amber-300 shadow-lg shadow-amber-500/25',
    btnClass: 'bg-gradient-to-l from-amber-400 via-yellow-400 to-amber-500 hover:brightness-105 text-[#0F172A] shadow-lg shadow-amber-500/30',
    focusClass: 'focus:border-amber-500 focus:ring-amber-500/20',
    linkColorClass: 'text-amber-700 hover:text-amber-800',
    registerPath: '/register-owner',
    registerLabel: 'تسجيل حساب مالك',
  },
  teacher: {
    title: 'دخول الأساتذة',
    subtitle: 'أشرف على طلاب قسمي وأقبل الطلبات',
    submitLabel: 'دخول الأساتذة',
    emoji: '👩‍🏫',
    borderClass: 'border-2 border-purple-500 shadow-[0_20px_50px_rgba(124,58,237,0.18)]',
    iconBgClass: 'bg-gradient-to-br from-violet-500 via-purple-600 to-indigo-700 text-white shadow-lg shadow-purple-500/30',
    btnClass: 'bg-gradient-to-l from-violet-500 via-purple-600 to-indigo-700 hover:brightness-105 text-white shadow-lg shadow-purple-500/35',
    focusClass: 'focus:border-purple-500 focus:ring-purple-500/20',
    linkColorClass: 'text-[#7C3AED] hover:text-[#6D28D9]',
    registerPath: '/register-teacher',
    registerLabel: 'تسجيل أستاذ جديد',
  },
  student: {
    title: 'دخول الطلاب',
    subtitle: 'اعرض أعمالك وابدأ تبيع خدماتك في لوحتي',
    submitLabel: 'دخول الطلاب',
    emoji: '🎓',
    borderClass: 'border-2 border-sky-400 shadow-[0_20px_50px_rgba(14,165,233,0.18)]',
    iconBgClass: 'bg-gradient-to-br from-sky-400 via-blue-500 to-blue-600 text-white shadow-lg shadow-sky-500/30',
    btnClass: 'bg-gradient-to-l from-sky-400 via-blue-500 to-blue-600 hover:brightness-105 text-white shadow-lg shadow-sky-500/35',
    focusClass: 'focus:border-sky-500 focus:ring-sky-500/20',
    linkColorClass: 'text-emerald-700 hover:text-emerald-800',
    registerPath: '/register-student',
    registerLabel: 'سجل كطالب جديد',
  },
};

export function LoginPage({ role }: LoginPageProps) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const theme = ROLE_THEME[role];

  const redirectParam = getSafeInternalRedirect(searchParams.get('redirect'));
  const categoryParam = normalizeCategoryName(searchParams.get('category') || '');
  const registerSearch = new URLSearchParams();
  if (redirectParam) registerSearch.set('redirect', redirectParam);
  if (categoryParam) registerSearch.set('category', categoryParam);
  const registerLinkTo = theme.registerPath
    ? registerSearch.toString()
      ? `${theme.registerPath}?${registerSearch.toString()}`
      : theme.registerPath
    : '';

  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedUser = await login(name, password, role);
      if (loggedUser.role === 'owner' || loggedUser.role === 'teacher') {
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
        setError('تعذر تسجيل الدخول، يرجى المحاولة مرة أخرى.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-12rem)] flex items-center justify-center px-4 py-12 bg-slate-50/50">
      <div className={`w-full max-w-md bg-white rounded-3xl p-8 space-y-6 ${theme.borderClass}`}>
        <div className="text-center space-y-3">
          <div className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center text-3xl ${theme.iconBgClass}`}>
            <span aria-hidden="true">{theme.emoji}</span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#0F172A]">{theme.title}</h1>
          <p className="text-sm text-slate-600 font-medium">{theme.subtitle}</p>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-bold text-center"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
              الاسم
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="أدخل اسمك"
              className={`w-full px-4 py-3 rounded-2xl border border-slate-300 text-sm focus:outline-none focus:ring-2 ${theme.focusClass}`}
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
              كلمة المرور
            </label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className={`w-full px-4 py-3 rounded-2xl border border-slate-300 text-sm focus:outline-none focus:ring-2 ${theme.focusClass}`}
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={`btn-luxury-shine w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full font-extrabold text-sm transition-all duration-200 hover:scale-[1.02] active:scale-95 cursor-pointer disabled:opacity-60 ${theme.btnClass}`}
          >
            <LogIn className="w-4 h-4 shrink-0" />
            <span>{submitting ? 'جاري الدخول...' : theme.submitLabel}</span>
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100 flex flex-col gap-2.5 text-center text-sm text-slate-600">
          {registerLinkTo && theme.registerLabel && (
            <div>
              ما عندك حساب؟{' '}
              <Link to={registerLinkTo} className={`font-extrabold hover:underline ${theme.linkColorClass}`}>
                {theme.registerLabel}
              </Link>
            </div>
          )}
          <Link
            to="/join"
            className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#0F172A] transition-colors"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>اختيار بوابة دخول أخرى</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
