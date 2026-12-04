import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import type { TalentCardItem } from '../types';
import { formatPriceYER, getCategoryFallbackImage } from '../lib/constants';
import { StudentAvatar } from './StudentAvatar';
import { StarRating } from './StarRating';
import { UnifiedRequestButtons } from './UnifiedRequestButtons';
import { FemaleDirectContactWarning } from './FemaleDirectContactWarning';

interface TalentCardProps {
  talent: TalentCardItem;
  onServiceRequest: (talent: TalentCardItem) => void;
  onHireRequest: (talent: TalentCardItem) => void;
}

export function TalentCard({ talent, onServiceRequest, onHireRequest }: TalentCardProps) {
  return (
    <article className="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 flex flex-col overflow-hidden">
      <div className="p-5 flex-1 flex flex-col gap-4">
        {/* Header: Avatar (hijab icon/initial for females), Name/Alias, Specialty */}
        <div className="flex items-start gap-3.5">
          <Link to={`/student/${talent.id}`} className="shrink-0">
            <StudentAvatar
              name={talent.display_name}
              gender={talent.gender}
              avatarUrl={talent.avatar_url}
              avatarStyle={talent.avatar_style}
              size="lg"
            />
          </Link>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <Link
                to={`/student/${talent.id}`}
                className="text-base font-extrabold text-[#0F172A] hover:text-[#2563EB] truncate transition-colors"
              >
                {talent.display_name}
              </Link>
              <span className="text-xs font-extrabold text-[#7C3AED] shrink-0">
                {talent.specialty}
              </span>
            </div>

            <div className="text-xs text-slate-500 truncate">{talent.major}</div>

            <div className="flex items-center gap-2 text-xs text-slate-600 pt-0.5">
              <StarRating rating={talent.avg_rating} size="xs" />
              <span className="font-extrabold text-[#0F172A] tabular-nums">
                {talent.avg_rating > 0 ? talent.avg_rating.toFixed(1) : '5.0'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                {talent.completed_orders_count} مشروع
              </span>
            </div>
          </div>
        </div>

        {/* Skills row */}
        {talent.skills && talent.skills.length > 0 && (
          <div className="text-xs text-slate-600 leading-relaxed">
            <span className="font-bold text-[#0F172A]">المهارات: </span>
            {talent.skills.slice(0, 4).join(' · ')}
          </div>
        )}

        {/* Portfolio preview works (only images of student work — never personal photos) */}
        {talent.preview_works && talent.preview_works.length > 0 ? (
          <div className="grid grid-cols-2 gap-2.5">
            {talent.preview_works.slice(0, 2).map((w) => (
              <Link
                key={w.id}
                to={`/work/${w.id}`}
                className="group/work rounded-xl border border-slate-200/80 overflow-hidden bg-slate-50 hover:border-[#7C3AED]/50 transition-colors"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                  <img
                    src={w.image_url || getCategoryFallbackImage(w.category)}
                    alt={w.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover/work:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-2 space-y-0.5">
                  <div className="text-[11px] font-bold text-[#0F172A] line-clamp-1">{w.title}</div>
                  <div className="text-[11px] font-extrabold text-[#2563EB] tabular-nums">
                    {formatPriceYER(w.price)}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-4 text-center text-xs text-slate-500">
            ملف موهبة معتمد في قسم {talent.major}
          </div>
        )}
      </div>

      {/* Unified 2-Button Stack with strict privacy routing */}
      <div className="px-5 py-3.5 bg-slate-50/80 border-t border-slate-100 space-y-2.5">
        {talent.gender === 'female' && <FemaleDirectContactWarning compact />}
        <UnifiedRequestButtons
          gender={talent.gender}
          onServiceClick={() => onServiceRequest(talent)}
          onHireClick={() => onHireRequest(talent)}
        />
      </div>
    </article>
  );
}

