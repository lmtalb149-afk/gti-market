import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Bell, BookOpen, CheckCheck, Crown, LogIn, LogOut, UserPlus, X } from 'lucide-react';
import { Logo } from './Logo';
import { StudentAvatar } from './StudentAvatar';
import { RoleLoginCards } from './RoleLoginCards';
import { useAuth } from '../context/AuthContext';
import { formatDateArabic } from '../lib/constants';
import { smoothScrollToTop } from '../lib/scroll';
import type { NotificationCategory, NotificationItem } from '../types';

const DASHBOARD_ROUTES = new Set(['/my-account', '/add-work', '/admin']);

const CATEGORY_TEXT_CLASS: Record<NotificationCategory, string> = {
  'طلب جديد': 'text-red-600',
  قبول: 'text-emerald-600',
  رفض: 'text-rose-700',
  'رسالة من الإدارة': 'text-[#7C3AED]',
};

export function Navbar() {
  const { user, logout, notifications, markNotificationRead, markAllNotificationsRead } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [bellOpen, setBellOpen] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const bellWrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setBellOpen(false);
    setLoginModalOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!loginModalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLoginModalOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [loginModalOpen]);

  useEffect(() => {
    if (!bellOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (bellWrapperRef.current && !bellWrapperRef.current.contains(event.target as Node)) {
        setBellOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setBellOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [bellOpen]);

  const handleLogout = async () => {
    setBellOpen(false);
    await logout();
    navigate('/');
  };

  const handleNotificationClick = async (item: NotificationItem) => {
    setBellOpen(false);
    await markNotificationRead(item.id);
    navigate(item.targetPath);
  };

  const isAdmin = user?.role === 'owner' || user?.role === 'teacher';
  const isWorkspaceView = Boolean(user && DASHBOARD_ROUTES.has(location.pathname));
  const isActive = (path: string) => location.pathname === path;

  const badgeCount = notifications.unreadCount;
  const studentTargetPath = badgeCount > 0 ? '/my-account?tab=requests' : '/my-account';

  // Isolated Workspace Header inside "لوحتي" / Admin Dashboard / Add Work
  if (isWorkspaceView && user) {
    const roleLabel =
      user.role === 'owner'
        ? 'لوحة المالك'
        : user.role === 'teacher'
        ? 'لوحة الأستاذة'
        : user.gender === 'female'
        ? 'لوحتي · الطالبة'
        : 'لوحتي · الطالب';

    return (
      <header className="w-full bg-white border-b border-slate-200 shadow-[0_4px_16px_rgba(15,23,42,0.07)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-2 sm:gap-4 py-2.5 sm:py-3">
            {/* User Identity Only (Strict female privacy via StudentAvatar + Name) */}
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              {user.role === 'owner' ? (
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-amber-400 via-yellow-500 to-orange-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Crown className="w-5 h-5" />
                </div>
              ) : user.role === 'teacher' ? (
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-violet-500 via-purple-600 to-indigo-700 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <BookOpen className="w-5 h-5" />
                </div>
              ) : (
                <StudentAvatar
                  name={user.gender === 'female' ? (user.alias_name || user.full_name) : user.full_name}
                  gender={user.gender}
                  avatarUrl={user.avatar_url}
                  avatarStyle={user.avatar_style}
                  size="sm"
                />
              )}

              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#7C3AED] truncate">{roleLabel}</div>
                <div className="text-sm sm:text-base font-extrabold text-[#0F172A] truncate">
                  {user.full_name}
                </div>
              </div>
            </div>

            {/* Strictly ONLY 3 Controls: رجوع | إشعارات | خروج */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="inline-flex items-center gap-1 sm:gap-1.5 px-3 sm:px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>رجوع</span>
              </button>

              <div className="relative" ref={bellWrapperRef}>
                <button
                  type="button"
                  onClick={() => setBellOpen((prev) => !prev)}
                  aria-expanded={bellOpen}
                  aria-label="الإشعارات"
                  className={`relative inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl border text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    bellOpen
                      ? 'border-[#7C3AED] bg-[#7C3AED]/10 text-[#7C3AED]'
                      : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <Bell className={`w-4 h-4 shrink-0 ${badgeCount > 0 ? 'text-red-600' : ''}`} />
                  <span>إشعارات</span>
                  {badgeCount > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-red-600 text-white text-[11px] font-extrabold tabular-nums">
                      {badgeCount}
                    </span>
                  )}
                </button>

                {bellOpen && (
                  <div
                    role="region"
                    aria-label="قائمة الإشعارات"
                    className="fixed sm:absolute left-3 right-3 sm:left-0 sm:right-auto top-16 sm:top-full sm:mt-2 sm:w-96 max-h-[75vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden z-50"
                  >
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
                      <div className="flex items-center gap-2">
                        <Bell className="w-4 h-4 text-[#7C3AED]" />
                        <span className="text-sm font-extrabold text-[#0F172A]">الإشعارات</span>
                        {badgeCount > 0 && (
                          <span className="text-xs font-extrabold text-red-600 tabular-nums">
                            ({badgeCount} جديد)
                          </span>
                        )}
                      </div>
                      {badgeCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          <span>تحديد الكل كمقروء</span>
                        </button>
                      )}
                    </div>

                    <div className="overflow-y-auto divide-y divide-slate-100">
                      {notifications.items.length === 0 ? (
                        <div className="px-4 py-10 text-center text-xs sm:text-sm text-slate-500">
                          لا توجد إشعارات جديدة حالياً.
                        </div>
                      ) : (
                        notifications.items.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleNotificationClick(item)}
                            className={`w-full text-right px-4 py-3 hover:bg-slate-50 transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                              item.isUnread ? 'bg-red-50/35' : 'bg-white'
                            }`}
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold">
                                <span className={CATEGORY_TEXT_CLASS[item.category]}>
                                  {item.category}
                                </span>
                                <span className="text-slate-300">·</span>
                                <span className="text-slate-400 font-medium tabular-nums">
                                  {formatDateArabic(item.created_at)}
                                </span>
                              </div>
                              <div className="text-xs sm:text-sm font-extrabold text-[#0F172A] leading-snug">
                                {item.title}
                              </div>
                              {item.description && (
                                <div className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                                  {item.description}
                                </div>
                              )}
                            </div>
                            {item.isUnread && (
                              <span
                                aria-label="غير مقروء"
                                className="w-2.5 h-2.5 rounded-full bg-red-600 shrink-0 mt-1.5"
                              />
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1 sm:gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-red-50 hover:bg-red-600 text-red-600 hover:text-white text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>خروج</span>
              </button>
            </div>
          </div>
        </div>
      </header>
    );
  }

  // Public Storefront Header (for Visitors & Browsing Logged-in Users)
  const navItems = [
    { path: '/', label: 'الرئيسية' },
    { path: '/services', label: 'سوق الخدمات' },
    { path: '/talents', label: 'مواهب GTI' },
    { path: '/companies', label: 'للشركات' },
  ];

  return (
    <>
      <header className="w-full bg-white border-b border-slate-200 shadow-[0_4px_16px_rgba(15,23,42,0.07)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 py-2.5 sm:py-3">
            {/* Brand Wordmark + Mobile Actions (wraps cleanly on narrow phones with zero clipping) */}
            <div className="flex flex-wrap items-center justify-between gap-2 w-full md:w-auto">
              <Link
                to="/"
                onClick={smoothScrollToTop}
                className="focus-visible:outline-2 focus-visible:outline-[#7C3AED] rounded-xl transition-transform duration-200 hover:scale-[1.02] shrink-0"
              >
                <Logo size="lg" />
              </Link>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 md:hidden max-w-full">
                {!user ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setLoginModalOpen(true)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-[#0F172A] text-xs font-extrabold whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5 shrink-0 text-[#2563EB]" />
                      <span>تسجيل الدخول</span>
                    </button>
                    <Link
                      to="/register-student"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold whitespace-nowrap shrink-0 shadow-xs"
                    >
                      <UserPlus className="w-3.5 h-3.5 shrink-0" />
                      <span>سجل كطالب</span>
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      to={isAdmin ? '/admin' : studentTargetPath}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-gradient-to-l from-[#2563EB] to-[#7C3AED] text-white text-xs font-extrabold whitespace-nowrap shrink-0 shadow-xs"
                    >
                      <span>
                        {user.role === 'owner'
                          ? 'لوحة المالك'
                          : user.role === 'teacher'
                          ? 'لوحة الأستاذة'
                          : 'لوحتي'}
                      </span>
                      {badgeCount > 0 && (
                        <span className="inline-flex items-center gap-0.5 justify-center min-w-[20px] h-[18px] px-1.5 rounded-full bg-red-600 text-white text-[10px] font-extrabold tabular-nums shadow-xs">
                          <Bell className="w-2.5 h-2.5 fill-white" />
                          {badgeCount}
                        </span>
                      )}
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="px-3 py-2 rounded-full bg-red-50 text-red-600 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      خروج
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Center Scrollable Nav Links (full items, horizontally scrollable on narrow viewports) */}
            <nav
              aria-label="التنقل الرئيسي"
              className="w-full md:w-auto overflow-x-auto no-scrollbar"
            >
              <div className="flex items-center gap-1.5 sm:gap-2 w-max mx-auto px-1 py-0.5">
                {navItems.map((item) => {
                  const active = isActive(item.path);
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={smoothScrollToTop}
                      className={`px-3 sm:px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'text-[#2563EB] bg-[#2563EB]/8'
                          : 'text-slate-700 hover:text-[#7C3AED] hover:bg-slate-100/80'
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </nav>

            {/* Desktop Action Zone */}
            <div className="hidden md:flex items-center gap-2 shrink-0">
              {!user ? (
                <>
                  <button
                    type="button"
                    onClick={() => setLoginModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-[#0F172A] text-xs sm:text-sm font-extrabold whitespace-nowrap shadow-xs transition-colors cursor-pointer"
                  >
                    <LogIn className="w-4 h-4 text-[#2563EB] shrink-0" />
                    <span>تسجيل الدخول</span>
                  </button>
                  <Link
                    to="/register-student"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold whitespace-nowrap shadow-sm transition-colors"
                  >
                    <UserPlus className="w-4 h-4 shrink-0" />
                    <span>سجل كطالب</span>
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    to={isAdmin ? '/admin' : studentTargetPath}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-l from-[#2563EB] to-[#7C3AED] hover:brightness-105 text-white text-xs font-extrabold whitespace-nowrap shadow-xs transition-all"
                  >
                    <span>
                      {user.role === 'owner'
                        ? 'لوحة المالك'
                        : user.role === 'teacher'
                        ? 'لوحة الأستاذة'
                        : 'لوحتي'}
                    </span>
                    {badgeCount > 0 && (
                      <span className="inline-flex items-center gap-1 justify-center min-w-[22px] h-5 px-1.5 rounded-full bg-red-600 text-white text-[11px] font-extrabold tabular-nums shadow-xs">
                        <Bell className="w-3 h-3 fill-white" />
                        {badgeCount}
                      </span>
                    )}
                  </Link>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="px-3.5 py-2 rounded-full bg-red-50 text-red-600 hover:bg-red-600 hover:text-white text-xs font-bold whitespace-nowrap transition-colors cursor-pointer"
                  >
                    خروج
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Role Login Cards Modal opened by Header "تسجيل الدخول" */}
      {loginModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="بوابات تسجيل الدخول"
          className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setLoginModalOpen(false)}
        >
          <div
            className="relative w-full max-w-4xl bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 sm:p-8 my-auto space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLoginModalOpen(false)}
              aria-label="إغلاق نافذة تسجيل الدخول"
              className="absolute left-4 top-4 w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <RoleLoginCards compact onSelect={() => setLoginModalOpen(false)} />

            <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-center gap-3 text-sm text-slate-600">
              <span>ليس لديك حساب طالب بعد؟</span>
              <Link
                to="/register-student"
                onClick={() => setLoginModalOpen(false)}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold transition-colors"
              >
                <UserPlus className="w-4 h-4 shrink-0" />
                <span>سجل كطالب جديد</span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

