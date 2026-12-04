import React from 'react';

export function Logo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const boxClass =
    size === 'lg'
      ? 'w-10 h-10 sm:w-12 sm:h-12 rounded-xl text-xs sm:text-sm'
      : size === 'sm'
      ? 'w-9 h-9 rounded-lg text-xs'
      : 'w-10 h-10 rounded-xl text-xs';

  const textClass =
    size === 'lg'
      ? 'text-lg sm:text-2xl'
      : size === 'sm'
      ? 'text-base sm:text-lg'
      : 'text-lg sm:text-xl';

  return (
    <span className="inline-flex items-center gap-2 sm:gap-3 whitespace-nowrap shrink-0">
      <span
        className={`${boxClass} inline-flex items-center justify-center font-black tracking-wider text-white bg-gradient-to-br from-[#2563EB] via-[#4F46E5] to-[#7C3AED] shadow-md shadow-[#2563EB]/25 ring-2 ring-[#2563EB]/15 select-none`}
        aria-hidden="true"
      >
        GTI
      </span>
      <span
        className={`font-black tracking-tight ${textClass} whitespace-nowrap bg-gradient-to-l from-[#2563EB] to-[#7C3AED] bg-clip-text text-transparent`}
      >
        GTI-Market
      </span>
    </span>
  );
}
