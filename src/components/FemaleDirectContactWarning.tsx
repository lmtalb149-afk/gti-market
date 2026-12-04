import React from 'react';
import { AlertOctagon } from 'lucide-react';
import { FEMALE_DIRECT_CONTACT_WARNING } from '../lib/constants';

interface FemaleDirectContactWarningProps {
  compact?: boolean;
  className?: string;
}

export function FemaleDirectContactWarning({
  compact = false,
  className = '',
}: FemaleDirectContactWarningProps) {
  return (
    <div
      role="alert"
      className={`rounded-xl border border-red-300 bg-red-50 text-red-800 flex items-start gap-2 ${
        compact ? 'px-3 py-2 text-[11px] leading-snug' : 'px-4 py-3 text-xs sm:text-sm leading-relaxed'
      } font-extrabold ${className}`}
    >
      <AlertOctagon className={`${compact ? 'w-4 h-4 mt-0.5' : 'w-5 h-5 mt-0.5'} text-red-600 shrink-0`} />
      <span>{FEMALE_DIRECT_CONTACT_WARNING}</span>
    </div>
  );
}
