import React from 'react';
import { INSTITUTE_LOGO_IMAGE } from '../lib/constants';

export function Logo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const emblemSizeClass =
    size === 'lg'
      ? 'w-[62px] h-10 sm:w-[78px] sm:h-12 rounded-xl'
      : size === 'sm'
      ? 'w-12 h-8 rounded-lg'
      : 'w-14 h-9 rounded-xl';

  const textClass =
    size === 'lg'
      ? 'text-lg sm:text-2xl'
      : size === 'sm'
      ? 'text-base sm:text-lg'
      : 'text-lg sm:text-xl';

  return (
    <span className="inline-flex items-center gap-2 sm:gap-2.5 whitespace-nowrap shrink-0">
      <span
        className={`${emblemSizeClass} bg-white border border-sky-200/90 shadow-sm ring-2 ring-[#2563EB]/10 overflow-hidden inline-flex items-center justify-center shrink-0`}
      >
        <img
          src={INSTITUTE_LOGO_IMAGE}
          alt="شعار المعهد العام للاتصالات G.T.I"
          className="w-full h-full object-cover object-center select-none"
        />
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={`font-black tracking-tight ${textClass} whitespace-nowrap bg-gradient-to-l from-[#2563EB] to-[#7C3AED] bg-clip-text text-transparent`}
        >
          GTI-Market
        </span>
        <span className="hidden sm:block text-[10px] font-bold text-slate-500 mt-0.5 whitespace-nowrap">
          المعهد العام للاتصالات
        </span>
      </span>
    </span>
  );
}
