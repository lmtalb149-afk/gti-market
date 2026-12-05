import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, Users, ShieldCheck, UserPlus } from 'lucide-react';
import type { TalentCardItem, TalentSpecialty } from '../types';
import { CATEGORIES, TALENT_SPECIALTIES } from '../lib/constants';
import { apiFetch, ApiError } from '../lib/api';
import { TalentCard } from '../components/TalentCard';
import { FemaleHireModal } from '../components/FemaleHireModal';
import { MaleHireModal } from '../components/MaleHireModal';
import { useAuth } from '../context/AuthContext';

export function TalentsPage() {
  const { user } = useAuth();
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>('');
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
      setError(err instanceof ApiError ? err.message : 'تعذر تحميل مواهب GTI.');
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

  return (
    <div className="bg-white min-h-[75vh]">
      <section className="bg-gradient-to-b from-[#F5F3FF] to-white border-b border-slate-200/80 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-extrabold text-[#7C3AED]">ملفات أعمال ومهارات معتمدة</div>
              <h1 className="text-2xl sm:text-4xl font-extrabold text-[#0F172A] mt-1">
                مواهب GTI
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                تصفح بطاقات طلاب وطالبات المعهد حسب التخصص، واطلب نفس الخدمة أو توظيف دائم بأمان كامل.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-2xl bg-white border border-purple-200 px-4 py-2.5 text-xs font-bold text-[#7C3AED] shadow-xs self-start">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>حماية كاملة لخصوصية الطالبات: اسم مستعار وأيقونة محجبة بدون أي صور أو أرقام شخصية</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center max-w-4xl">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث بالاسم أو المهارة: فوتوشوب، React، محاسبة، مونتاج..."
                className="w-full pr-11 pl-4 py-3 rounded-full border border-slate-300 bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#7C3AED]"
              />
            </div>
            <select
              aria-label="تصفية حسب القسم بالمعهد"
              value={CATEGORIES.includes(selectedSpecialty as (typeof CATEGORIES)[number]) ? selectedSpecialty : ''}
              onChange={(e) => setSelectedSpecialty(e.target.value)}
              className="px-4 py-3 rounded-full border border-slate-300 bg-white text-xs sm:text-sm font-bold text-[#0F172A] focus:outline-none focus:border-[#7C3AED]"
            >
              <option value="">كل أقسام المعهد</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Specialty Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedSpecialty('')}
              className={`px-5 py-2.5 rounded-full text-xs sm:text-sm font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                selectedSpecialty === ''
                  ? 'bg-[#0F172A] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              الكل
            </button>
            {TALENT_SPECIALTIES.map((sp: TalentSpecialty) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSelectedSpecialty(sp)}
                className={`px-5 py-2.5 rounded-full text-xs sm:text-sm font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                  selectedSpecialty === sp
                    ? 'bg-gradient-to-l from-[#2563EB] to-[#7C3AED] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {sp}
              </button>
            ))}
          </div>

          {user?.role !== 'student' && (
            <Link
              to="/register-student"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-l from-[#2563EB] to-[#7C3AED] text-white text-xs font-extrabold shadow-xs whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>سجّل كموهبة جديدة</span>
            </Link>
          )}
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-medium">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="rounded-2xl border border-slate-200 h-80 bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : talents.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 py-16 px-6 text-center space-y-4">
            <Users className="w-8 h-8 mx-auto text-[#7C3AED]" />
            <h2 className="text-lg font-extrabold text-[#0F172A]">لا توجد مواهب مطابقة حالياً</h2>
            <p className="text-sm text-slate-600">
              جرب اختيار تخصص أو قسم آخر، أو سجّل حسابك لتكون ضمن دليل مواهب GTI.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                to={
                  user?.role === 'student'
                    ? '/add-work'
                    : selectedSpecialty
                    ? `/register-student?category=${encodeURIComponent(selectedSpecialty)}`
                    : '/register-student'
                }
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-gradient-to-l from-[#2563EB] to-[#7C3AED] text-white text-xs sm:text-sm font-extrabold shadow-xs"
              >
                <UserPlus className="w-4 h-4" />
                <span>{user?.role === 'student' ? 'أضف عملك الآن' : 'سجّل موهبتك الآن'}</span>
              </Link>
              {(selectedSpecialty || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedSpecialty('');
                  }}
                  className="px-5 py-2.5 rounded-full border border-slate-300 bg-white hover:bg-slate-100 text-xs sm:text-sm font-bold text-[#0F172A] cursor-pointer"
                >
                  عرض جميع المواهب
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {talents.map((talent) => (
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
