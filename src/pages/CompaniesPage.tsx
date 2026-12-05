import React, { useEffect, useState, useCallback } from 'react';
import { Building2, Search, ShieldCheck, CheckCircle2 } from 'lucide-react';
import type { TalentCardItem, TalentSpecialty } from '../types';
import { CATEGORIES, TALENT_SPECIALTIES } from '../lib/constants';
import { apiFetch, ApiError } from '../lib/api';
import { TalentCard } from '../components/TalentCard';
import { FemaleHireModal } from '../components/FemaleHireModal';
import { MaleHireModal } from '../components/MaleHireModal';

export function CompaniesPage() {
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>('');
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [talents, setTalents] = useState<TalentCardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [requestTarget, setRequestTarget] = useState<{
    talent: TalentCardItem;
    mode: 'service' | 'hire';
  } | null>(null);

  const loadTalents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (selectedSpecialty) params.set('specialty', selectedSpecialty);
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      const res = await apiFetch<{ talents: TalentCardItem[] }>(`/api/talents?${params.toString()}`);
      setTalents(res.talents || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحميل قائمة الكوادر والمواهب.');
    } finally {
      setLoading(false);
    }
  }, [selectedSpecialty, searchQuery]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadTalents();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadTalents]);

  const filteredTalents = talents.filter((t) => {
    if (genderFilter === 'male') return t.gender === 'male';
    if (genderFilter === 'female') return t.gender === 'female';
    return true;
  });

  return (
    <div className="bg-white min-h-[75vh]">
      {/* Corporate Header */}
      <section className="bg-gradient-to-l from-[#0F172A] via-[#1E1B4B] to-[#1E3A8A] text-white py-10 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-sky-300">
                <Building2 className="w-4 h-4" />
                <span>بوابة التوظيف الرسمية للشركات والمؤسسات</span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-extrabold">
                للشركات: استقطب مواهب معهد GTI المتميزة
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                ابحث حسب التخصص (مصمم، مسوق، مبرمج، محاسب، مصور)، واطّلع على نماذج الأعمال الفعلية قبل التعاقد أو التوظيف.
              </p>
            </div>

            <div className="rounded-2xl bg-white/10 border border-white/15 p-4 sm:p-5 max-w-md space-y-2 text-xs sm:text-sm">
              <div className="flex items-center gap-2 font-extrabold text-amber-300">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>ضمان الخصوصية والاحترافية</span>
              </div>
              <p className="text-slate-200 leading-relaxed">
                تُعرض للطالبات صور أعمالهن فقط بدون صور شخصية، ويتم تقديم طلباتهن عبر &laquo;اطلب نفس الخدمة&raquo; أو &laquo;اطلبها كموظفة عبر الإدارة&raquo; بإشراف الأستاذة وإدارة المنصة.
              </p>
            </div>
          </div>

          {/* Search & Quick Filter Bar */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-1">
            <div className="md:col-span-7 relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن تخصص أو مهارة مطلوبة للشركة..."
                className="w-full pr-11 pl-4 py-3 rounded-full bg-white text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none"
              />
            </div>

            <div className="md:col-span-5 flex items-center gap-2">
              {(
                [
                  { id: 'all', label: 'الكل' },
                  { id: 'male', label: 'الطلاب (بموافقة الطالب)' },
                  { id: 'female', label: 'الطالبات (عبر الإدارة)' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setGenderFilter(tab.id)}
                  className={`flex-1 py-2.5 px-3 rounded-full text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                    genderFilter === tab.id
                      ? 'bg-[#7C3AED] text-white'
                      : 'bg-white/10 text-slate-200 hover:bg-white/20'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Specialty & Department Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedSpecialty('')}
              className={`px-4 py-2 rounded-full text-xs sm:text-sm font-extrabold transition-colors cursor-pointer ${
                selectedSpecialty === ''
                  ? 'bg-[#0F172A] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              جميع التخصصات
            </button>
            {TALENT_SPECIALTIES.map((sp: TalentSpecialty) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSelectedSpecialty(sp)}
                className={`px-4 py-2 rounded-full text-xs sm:text-sm font-extrabold transition-colors cursor-pointer ${
                  selectedSpecialty === sp
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {sp}
              </button>
            ))}
            <select
              aria-label="تصفية حسب القسم التخصصي"
              value={CATEGORIES.includes(selectedSpecialty as (typeof CATEGORIES)[number]) ? selectedSpecialty : ''}
              onChange={(e) => setSelectedSpecialty(e.target.value)}
              className="px-3.5 py-2 rounded-full border border-slate-300 bg-white text-xs sm:text-sm font-bold text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
            >
              <option value="">أو اختر قسماً بالمعهد...</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
            <CheckCircle2 className="w-4 h-4" />
            <span className="tabular-nums">{filteredTalents.length} موهبة متاحة للتوظيف</span>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-medium">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="rounded-2xl border border-slate-200 h-80 bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filteredTalents.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 py-16 px-6 text-center space-y-3">
            <Building2 className="w-8 h-8 mx-auto text-[#2563EB]" />
            <h2 className="text-lg font-extrabold text-[#0F172A]">لا توجد نتائج مطابقة في هذا التخصص</h2>
            <p className="text-sm text-slate-600">جرب عرض جميع التخصصات أو تعديل الفلتر.</p>
            {(selectedSpecialty || searchQuery || genderFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSelectedSpecialty('');
                  setSearchQuery('');
                  setGenderFilter('all');
                }}
                className="px-5 py-2 rounded-full border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-[#0F172A] cursor-pointer"
              >
                عرض جميع المواهب
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredTalents.map((talent) => (
              <TalentCard
                key={talent.id}
                talent={talent}
                onServiceRequest={(t) => setRequestTarget({ talent: t, mode: 'service' })}
                onHireRequest={(t) => setRequestTarget({ talent: t, mode: 'hire' })}
              />
            ))}
          </div>
        )}
      </section>

      {requestTarget && requestTarget.talent.gender === 'female' && (
        <FemaleHireModal
          studentId={requestTarget.talent.id}
          studentAlias={requestTarget.talent.display_name}
          studentSpecialty={requestTarget.talent.specialty}
          mode={requestTarget.mode}
          isOpen={Boolean(requestTarget)}
          onClose={() => setRequestTarget(null)}
        />
      )}

      {requestTarget && requestTarget.talent.gender !== 'female' && (
        <MaleHireModal
          studentId={requestTarget.talent.id}
          studentName={requestTarget.talent.display_name}
          studentSpecialty={requestTarget.talent.specialty}
          mode={requestTarget.mode}
          isOpen={Boolean(requestTarget)}
          onClose={() => setRequestTarget(null)}
        />
      )}
    </div>
  );
}
