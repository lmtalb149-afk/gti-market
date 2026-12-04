import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

interface RoleLoginCardsProps {
  onSelect?: () => void;
  compact?: boolean;
}

const ROLE_CARDS = [
  {
    key: 'student',
    to: '/login-student',
    icon: '🎓',
    title: 'أنا طالب / طالبة',
    description: 'اعرض أعمالك وابدأ تبيع خدماتك',
    buttonLabel: 'دخول الطلاب',
    cardClass:
      'bg-gradient-to-br from-[#1D4ED8] via-[#2563EB] to-[#0284C7] text-white border border-blue-400/40 shadow-md shadow-blue-600/20 hover:shadow-xl hover:shadow-blue-600/35 focus-visible:outline-blue-600',
    iconBoxClass: 'bg-white/15 border border-white/25',
    titleClass: 'text-white',
    descClass: 'text-blue-50',
    btnClass: 'bg-white text-[#1D4ED8] group-hover:bg-sky-50 shadow-xs',
  },
  {
    key: 'teacher',
    to: '/login-teacher',
    icon: '👩‍🏫',
    title: 'أنا أستاذ / أستاذة',
    description: 'أشرف على طلاب قسمي وأقبل الطلبات',
    buttonLabel: 'دخول الأساتذة',
    cardClass:
      'bg-gradient-to-br from-[#6D28D9] via-[#7C3AED] to-[#4338CA] text-white border border-purple-400/40 shadow-md shadow-purple-600/20 hover:shadow-xl hover:shadow-purple-600/35 focus-visible:outline-purple-600',
    iconBoxClass: 'bg-white/15 border border-white/25',
    titleClass: 'text-white',
    descClass: 'text-purple-50',
    btnClass: 'bg-white text-[#6D28D9] group-hover:bg-purple-50 shadow-xs',
  },
  {
    key: 'owner',
    to: '/login-owner',
    icon: '👑',
    title: 'إدارة الموقع',
    description: 'للمالك والأستاذة Amani Ai فقط',
    buttonLabel: 'دخول الإدارة',
    cardClass:
      'bg-gradient-to-br from-[#0F172A] via-[#18181B] to-[#2B2108] text-white border-2 border-amber-400/80 shadow-md shadow-amber-500/15 hover:shadow-xl hover:shadow-amber-500/35 focus-visible:outline-amber-500',
    iconBoxClass: 'bg-amber-400/15 border border-amber-400/40',
    titleClass: 'text-amber-300',
    descClass: 'text-slate-200',
    btnClass: 'bg-gradient-to-l from-amber-400 via-yellow-400 to-amber-500 text-[#0F172A] group-hover:brightness-105 shadow-xs',
  },
];

export function RoleLoginCards({ onSelect, compact = false }: RoleLoginCardsProps) {
  return (
    <div className="space-y-2">
      <div className="text-center">
        <h2 className={`${compact ? 'text-sm sm:text-base' : 'text-sm sm:text-lg'} font-extrabold text-[#0F172A]`}>
          من أنت؟ ادخل من هنا
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-3">
        {ROLE_CARDS.map((card) => (
          <Link
            key={card.key}
            to={card.to}
            onClick={onSelect}
            className={`group relative flex flex-col items-stretch justify-between gap-2.5 rounded-xl px-4 py-3 text-right transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.02] hover:-translate-y-0.5 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 ${card.cardClass}`}
          >
            <div className="flex items-start gap-2.5">
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center text-base shrink-0 ${card.iconBoxClass}`}
                aria-hidden="true"
              >
                <span>{card.icon}</span>
              </div>

              <div className="min-w-0 flex-1 space-y-0.5">
                <h3 className={`text-sm font-extrabold leading-snug ${card.titleClass}`}>
                  {card.title}
                </h3>
                <p className={`text-xs leading-relaxed font-medium ${card.descClass}`}>
                  {card.description}
                </p>
              </div>
            </div>

            <span
              className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-extrabold transition-all whitespace-nowrap ${card.btnClass}`}
            >
              <span>{card.buttonLabel}</span>
              <ArrowLeft className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
