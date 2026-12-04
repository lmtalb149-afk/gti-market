import React from 'react';
import { Briefcase, ShieldCheck, ShoppingBag } from 'lucide-react';
import type { Gender } from '../types';

interface UnifiedRequestButtonsProps {
  gender?: Gender;
  onServiceClick: () => void;
  onHireClick: () => void;
  size?: 'card' | 'detail';
}

export function UnifiedRequestButtons({
  gender,
  onServiceClick,
  onHireClick,
  size = 'card',
}: UnifiedRequestButtonsProps) {
  const isFemale = gender === 'female';
  const btnPadding =
    size === 'detail'
      ? 'px-6 py-4 min-h-[54px] text-base sm:text-lg'
      : 'px-5 py-3.5 min-h-[48px] sm:min-h-[50px] text-sm sm:text-base';

  return (
    <div className="w-full flex flex-col gap-3">
      <button
        type="button"
        onClick={onServiceClick}
        className={`w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#2563EB] to-[#1D4ED8] hover:brightness-105 text-white font-extrabold shadow-md shadow-blue-600/20 transition-all active:scale-[0.99] cursor-pointer whitespace-nowrap ${btnPadding}`}
      >
        <ShoppingBag className="w-5 h-5 shrink-0" />
        <span>اطلب نفس الخدمة</span>
      </button>

      <div className="flex flex-col gap-1.5">
        <button
          type="button"
          onClick={onHireClick}
          className={`w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#7C3AED] to-[#6D28D9] hover:brightness-105 text-white font-extrabold shadow-md shadow-purple-600/20 transition-all active:scale-[0.99] cursor-pointer whitespace-nowrap ${btnPadding}`}
        >
          {isFemale ? (
            <ShieldCheck className="w-5 h-5 shrink-0" />
          ) : (
            <Briefcase className="w-5 h-5 shrink-0" />
          )}
          <span>{isFemale ? 'اطلبها كموظفة عبر الإدارة' : 'اطلبه كموظف'}</span>
        </button>

        <p className="text-xs font-medium text-slate-600 text-center leading-snug">
          توظيف في شركتك، وليس طلب خدمة واحدة
        </p>
      </div>
    </div>
  );
}
