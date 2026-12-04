import React, { useState } from 'react';
import type { AvatarStyle, Gender } from '../types';

interface StudentAvatarProps {
  name: string;
  gender?: Gender;
  avatarUrl?: string;
  avatarStyle?: AvatarStyle;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<StudentAvatarProps['size']>, string> = {
  sm: 'w-9 h-9 rounded-xl text-xs',
  md: 'w-11 h-11 rounded-xl text-sm',
  lg: 'w-14 h-14 rounded-2xl text-base',
  xl: 'w-20 h-20 sm:w-24 sm:h-24 rounded-3xl text-2xl',
};

function HijabWomanIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Modest black/indigo hijab & abaya silhouette */}
      <path
        d="M32 8C20.954 8 13 16.5 13 28.5C13 36.2 15.5 41.8 18 44.5C12.2 47.4 9 52.3 9 58H55C55 52.3 51.8 47.4 46 44.5C48.5 41.8 51 36.2 51 28.5C51 16.5 43.046 8 32 8Z"
        fill="currentColor"
        fillOpacity="0.92"
      />
      <path
        d="M23 26.5C23 21 27 17 32 17C37 17 41 21 41 26.5C41 31.5 37 35.5 32 35.5C27 35.5 23 31.5 23 26.5Z"
        fill="#EEF2FF"
        fillOpacity="0.9"
      />
      <path
        d="M22.5 29C24.8 34.8 28.2 38 32 38C35.8 38 39.2 34.8 41.5 29C40.5 35.5 36.8 40.5 32 40.5C27.2 40.5 23.5 35.5 22.5 29Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function StudentAvatar({
  name,
  gender = 'male',
  avatarUrl,
  avatarStyle = 'hijab',
  size = 'md',
  className = '',
}: StudentAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const sizeClass = SIZE_CLASSES[size];

  const cleanInitials = (name || 'ط')
    .replace(/[.]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('');

  // Strict privacy rule: female students NEVER show a personal photo
  if (gender === 'female') {
    if (avatarStyle === 'initial') {
      const firstChar = (name || 'ط').trim().charAt(0) || 'ط';
      return (
        <div
          className={`${sizeClass} bg-gradient-to-br from-[#7C3AED] to-[#2563EB] text-white font-extrabold flex items-center justify-center shrink-0 select-none shadow-xs ${className}`}
          aria-label={`أيقونة ${name}`}
        >
          {firstChar}
        </div>
      );
    }

    return (
      <div
        className={`${sizeClass} bg-gradient-to-br from-[#1E1B4B] via-[#312E81] to-[#7C3AED] text-white flex items-center justify-center shrink-0 select-none shadow-xs p-1.5 ${className}`}
        aria-label={`أيقونة ${name}`}
      >
        <HijabWomanIcon className="w-full h-full" />
      </div>
    );
  }

  // Male students: render photo if provided, otherwise initials
  if (avatarUrl && !imgFailed) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} object-cover border border-slate-200 shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} bg-gradient-to-br from-[#2563EB] via-blue-600 to-[#7C3AED] text-white font-extrabold flex items-center justify-center shrink-0 select-none shadow-xs ${className}`}
    >
      {cleanInitials || 'ط'}
    </div>
  );
}
