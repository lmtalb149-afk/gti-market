import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderOpen, CheckCircle2 } from 'lucide-react';
import type { Work } from '../types';
import {
  formatDateArabic,
  formatPriceYER,
  getCategoryFallbackImage,
} from '../lib/constants';
import { StarRating } from './StarRating';
import { StudentAvatar } from './StudentAvatar';
import { UnifiedRequestButtons } from './UnifiedRequestButtons';
import { FemaleDirectContactWarning } from './FemaleDirectContactWarning';

interface WorkCardProps {
  work: Work;
  onServiceRequest: (work: Work) => void;
  onHireRequest: (work: Work) => void;
  featured?: boolean;
}

export function WorkCard({ work, onServiceRequest, onHireRequest, featured = false }: WorkCardProps) {
  const [imgError, setImgError] = useState(false);
  const coverSrc = !imgError ? (work.image_url || getCategoryFallbackImage(work.category)) : '';
  const avgRating = Number(work.avg_rating) || 0;
  const reviewsCount = Number(work.reviews_count) || 0;
  const completedCount = Number(work.completed_orders_count) || 0;

  return (
    <div
      className={`group bg-white rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 flex flex-col ${
        featured
          ? 'border-2 border-amber-300/90 shadow-[0_8px_24px_rgba(245,158,11,0.12)] hover:shadow-[0_12px_28px_rgba(245,158,11,0.18)]'
          : 'shadow-xs hover:shadow-md border border-slate-200/80'
      }`}
    >
      <Link to={`/work/${work.id}`} className="aspect-[4/3] w-full bg-slate-100 overflow-hidden relative block">
        {coverSrc ? (
          <img
            src={coverSrc}
            alt={work.title}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-500 p-6 text-center">
            <FolderOpen className="w-9 h-9 mb-2 text-[#7C3AED]" />
            <span className="text-xs font-bold text-slate-700 line-clamp-1">{work.title}</span>
          </div>
        )}
      </Link>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
            {featured && (
              <>
                <span className="text-amber-700 font-extrabold">عمل مميز</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span className="text-[#7C3AED] font-bold">{work.category}</span>
            <span aria-hidden="true">·</span>
            <span>{formatDateArabic(work.created_at)}</span>
            {work.delivery_time && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#2563EB] font-bold">{work.delivery_time}</span>
              </>
            )}
          </div>

          <Link to={`/work/${work.id}`} className="block">
            <h3 className="text-lg font-bold text-[#0F172A] leading-snug line-clamp-1 group-hover:text-[#2563EB] transition-colors">
              {work.title}
            </h3>
          </Link>

          <Link
            to={`/student/${work.user_id}`}
            className="flex items-center gap-2.5 pt-0.5 group/author"
          >
            <StudentAvatar
              name={work.student_name}
              gender={work.student_gender}
              avatarUrl={work.student_avatar}
              avatarStyle={work.student_avatar_style}
              size="sm"
            />
            <div className="min-w-0 text-xs">
              <div className="font-extrabold text-[#0F172A] group-hover/author:text-[#7C3AED] truncate transition-colors">
                {work.student_name}
              </div>
              <div className="text-slate-500 truncate">
                {work.student_specialty || work.student_major || work.category}
              </div>
            </div>
          </Link>

          <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">
            {work.description}
          </p>

          <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <div className="inline-flex items-center gap-1.5">
              <StarRating rating={avgRating} size="xs" />
              <span className="font-bold text-[#0F172A] tabular-nums">
                {avgRating > 0 ? avgRating.toFixed(1) : '0.0'}
              </span>
              <span className="text-slate-500">({reviewsCount})</span>
            </div>

            <div className="inline-flex items-center gap-1 text-emerald-700 font-bold">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span className="tabular-nums">{completedCount} طلب منفذ</span>
            </div>
          </div>
        </div>

        <div className="pt-3.5 border-t border-slate-100 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-500">سعر الخدمة المرجعي</span>
            <span className="text-base font-extrabold text-[#2563EB] tabular-nums whitespace-nowrap">
              {formatPriceYER(work.price)}
            </span>
          </div>

          {work.student_gender === 'female' && <FemaleDirectContactWarning compact />}

          <UnifiedRequestButtons
            gender={work.student_gender}
            onServiceClick={() => onServiceRequest(work)}
            onHireClick={() => onHireRequest(work)}
          />
        </div>
      </div>
    </div>
  );
}

