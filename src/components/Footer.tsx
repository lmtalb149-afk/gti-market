import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CATEGORIES } from '../lib/constants';
import { smoothScrollToTopThen } from '../lib/scroll';

interface FooterLinkProps {
  to: string;
  className?: string;
  children: React.ReactNode;
}

function FooterLink({ to, className, children }: FooterLinkProps) {
  const navigate = useNavigate();

  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    event.preventDefault();
    smoothScrollToTopThen(() => {
      navigate(to);
    });
  };

  return (
    <Link to={to} onClick={handleClick} className={className}>
      {children}
    </Link>
  );
}

export function Footer() {
  return (
    <footer className="bg-[#0F172A] text-slate-300 border-t border-slate-800 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-3">
              <span className="w-9 h-9 rounded-xl inline-flex items-center justify-center font-extrabold text-white bg-gradient-to-br from-[#2563EB] to-[#7C3AED]">
                G
              </span>
              <span className="font-extrabold text-xl bg-gradient-to-l from-sky-400 to-purple-400 bg-clip-text text-transparent">
                GTI-Market
              </span>
            </div>
            <p className="text-sm leading-relaxed text-slate-400 max-w-sm">
              منصة طلاب وطالبات معهد GTI للبيع والتوظيف معاً — بيع خدمتك اليوم، وابنِ مستقبلك بكرا بإشراف أكاديمي آمن.
            </p>
            <div className="flex flex-wrap gap-3 text-xs font-bold">
              <FooterLink to="/services" className="text-sky-400 hover:text-white transition-colors">
                سوق الخدمات
              </FooterLink>
              <FooterLink to="/talents" className="text-purple-400 hover:text-white transition-colors">
                مواهب GTI
              </FooterLink>
              <FooterLink to="/companies" className="text-slate-300 hover:text-white transition-colors">
                للشركات
              </FooterLink>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-white mb-4">الأقسام التخصصية المعتمدة</h3>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-xs text-slate-400">
              {CATEGORIES.map((cat) => (
                <li key={cat}>
                  <FooterLink
                    to={`/services?category=${encodeURIComponent(cat)}`}
                    className="hover:text-white transition-colors"
                  >
                    {cat}
                  </FooterLink>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold text-white mb-4">بوابات الحسابات</h3>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li>
                <FooterLink to="/login-owner" className="hover:text-white transition-colors">
                  دخول المالك
                </FooterLink>
              </li>
              <li>
                <FooterLink to="/login-teacher" className="hover:text-white transition-colors">
                  دخول الأستاذة
                </FooterLink>
              </li>
              <li>
                <FooterLink to="/login-student" className="hover:text-white transition-colors">
                  دخول الطالب / الطالبة
                </FooterLink>
              </li>
              <li>
                <FooterLink to="/register-student" className="hover:text-white transition-colors">
                  انضم معنا (تسجيل جديد)
                </FooterLink>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>جميع الحقوق محفوظة &copy; {new Date().getFullYear()} GTI-Market - منصة معهد GTI للبيع والتوظيف</p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <FooterLink to="/services" className="hover:text-white transition-colors">
              تصفح الخدمات
            </FooterLink>
            <FooterLink to="/talents" className="hover:text-white transition-colors">
              مواهب GTI
            </FooterLink>
            <FooterLink to="/companies" className="hover:text-white transition-colors">
              بوابة الشركات
            </FooterLink>
            <FooterLink to="/terms" className="text-sky-300 hover:text-white font-bold transition-colors">
              شروط الاستخدام
            </FooterLink>
            <FooterLink to="/privacy-girls" className="text-purple-300 hover:text-white font-bold transition-colors">
              سياسة الخصوصية للبنات
            </FooterLink>
          </div>
        </div>
      </div>
    </footer>
  );
}
