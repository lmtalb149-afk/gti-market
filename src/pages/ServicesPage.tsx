import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, ArrowUpDown, Sparkles, Plus } from 'lucide-react';
import type { Work, WorkSortOption } from '../types';
import { ALL_WORK_CATEGORIES, normalizeCategoryName, WORK_SORT_OPTIONS } from '../lib/constants';
import { apiFetch, ApiError } from '../lib/api';
import { WorkCard } from '../components/WorkCard';
import { FemaleHireModal } from '../components/FemaleHireModal';
import { MaleHireModal } from '../components/MaleHireModal';
import { useAuth } from '../context/AuthContext';

export function ServicesPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCat = normalizeCategoryName(searchParams.get('category') || '');
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCat);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<WorkSortOption>('newest');
  const [works, setWorks] = useState<Work[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [requestTarget, setRequestTarget] = useState<{
    work: Work;
    mode: 'service' | 'hire';
  } | null>(null);

  useEffect(() => {
    const paramCat = normalizeCategoryName(searchParams.get('category') || '');
    if (paramCat !== selectedCategory) {
      setSelectedCategory(paramCat);
    }
  }, [searchParams, selectedCategory]);

  const loadWorks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (selectedCategory) params.set('category', selectedCategory);
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      if (sortBy) params.set('sort', sortBy);
      const data = await apiFetch<{ works: Work[] }>(`/api/works?${params.toString()}`);
      setWorks(data.works || []);
    } catch (err) {
      if (err instanceof ApiError && !err.setupRequired) {
        setError(err.message);
      } else if (!(err instanceof ApiError)) {
        setError('تعذر تحميل الخدمات حالياً.');
      }
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, searchQuery, sortBy]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadWorks();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadWorks]);

  const handleSelectCategory = (cat: string) => {
    setSelectedCategory(cat);
    if (cat) {
      setSearchParams({ category: cat });
    } else {
      setSearchParams({});
    }
  };

  return (
    <div className="bg-white min-h-[75vh]">
      <section className="bg-gradient-to-b from-[#EFF6FF] to-white border-b border-slate-200/80 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-extrabold text-[#2563EB]">بيع سريع وخدمات جاهزة</div>
              <h1 className="text-2xl sm:text-4xl font-extrabold text-[#0F172A] mt-1">
                سوق الخدمات
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                اطلب خدمات تصميم منشورات، كتابة أبحاث، مونتاج، برمجة مواقع وتطبيقات مباشرة من طلاب وطالبات معهد GTI.
              </p>
            </div>
            <Link
              to={user?.role === 'student' ? '/add-work' : '/register-student'}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-gradient-to-l from-[#2563EB] to-[#7C3AED] text-white text-xs sm:text-sm font-extrabold shadow-sm whitespace-nowrap shrink-0 self-start md:self-center"
            >
              <Plus className="w-4 h-4" />
              <span>أضف خدمتك للبيع</span>
            </Link>
          </div>

          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن خدمة: تصميم منشور، كتابة بحث، مونتاج، متجر..."
                className="w-full pr-11 pl-4 py-3 rounded-full border border-slate-300 bg-white text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 ml-1">
                <ArrowUpDown className="w-3.5 h-3.5 text-[#7C3AED]" />
                الترتيب:
              </span>
              {WORK_SORT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSortBy(opt.value)}
                  className={`px-3.5 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    sortBy === opt.value
                      ? 'bg-[#0F172A] text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Unified Departments & Specialties Filter */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleSelectCategory('')}
            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
              selectedCategory === ''
                ? 'bg-[#2563EB] text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            كل الخدمات
          </button>
          {ALL_WORK_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => handleSelectCategory(cat)}
              className={`px-3.5 py-2 rounded-full text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#7C3AED] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-medium">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div key={idx} className="rounded-2xl border border-slate-200 h-80 bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : works.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 py-16 px-6 text-center space-y-3">
            <Sparkles className="w-8 h-8 mx-auto text-[#7C3AED]" />
            <h2 className="text-lg font-extrabold text-[#0F172A]">لا توجد خدمات مطابقة للبحث</h2>
            <p className="text-sm text-slate-600">جرب اختيار قسم آخر أو مسح كلمة البحث.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {works.map((work) => (
              <WorkCard
                key={work.id}
                work={work}
                onServiceRequest={(selected) => setRequestTarget({ work: selected, mode: 'service' })}
                onHireRequest={(selected) => setRequestTarget({ work: selected, mode: 'hire' })}
              />
            ))}
          </div>
        )}
      </section>

      {requestTarget && requestTarget.work.student_gender === 'female' && (
        <FemaleHireModal
          studentId={requestTarget.work.user_id}
          studentAlias={requestTarget.work.student_name}
          studentSpecialty={requestTarget.work.student_specialty || requestTarget.work.category}
          mode={requestTarget.mode}
          defaultWorkType={requestTarget.mode === 'service' ? `نفس الخدمة: ${requestTarget.work.title}` : ''}
          isOpen={Boolean(requestTarget)}
          onClose={() => setRequestTarget(null)}
        />
      )}

      {requestTarget && requestTarget.work.student_gender !== 'female' && (
        <MaleHireModal
          studentId={requestTarget.work.user_id}
          studentName={requestTarget.work.student_name}
          studentSpecialty={requestTarget.work.student_specialty || requestTarget.work.category}
          mode={requestTarget.mode}
          defaultWorkType={requestTarget.mode === 'service' ? `نفس الخدمة: ${requestTarget.work.title}` : ''}
          isOpen={Boolean(requestTarget)}
          onClose={() => setRequestTarget(null)}
        />
      )}
    </div>
  );
}
