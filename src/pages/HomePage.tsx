import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShoppingBag,
  Users,
  Building2,
  ShieldCheck,
  Sparkles,
  ArrowLeft,
  CheckCircle2,
  Plus,
  Quote,
} from 'lucide-react';
import type { Gender, TalentCardItem, Work } from '../types';
import {
  ALL_WORK_CATEGORIES,
  doesWorkMatchCategoryFilter,
  HERO_SPLIT_IMAGE,
  INSTITUTE_LOGO_IMAGE,
  normalizeCategoryName,
} from '../lib/constants';
import { apiFetch } from '../lib/api';
import { WorkCard } from '../components/WorkCard';
import { TalentCard } from '../components/TalentCard';
import { FemaleHireModal } from '../components/FemaleHireModal';
import { MaleHireModal } from '../components/MaleHireModal';
import { RoleLoginCards } from '../components/RoleLoginCards';
import { StarRating } from '../components/StarRating';
import { useAuth } from '../context/AuthContext';

interface PublicStats {
  studentsCount: number;
  completedOrdersCount: number;
  privacyPercentage: number;
}

const CLIENT_TESTIMONIALS = [
  {
    id: 't1',
    quote: 'طلبت تصميم شعار ووصلني أسرع مما توقعت، وشغل احترافي',
    author: 'عميلة، شركة صغيرة',
  },
  {
    id: 't2',
    quote: 'البنات شغلهم مرتب والتواصل كان عبر الإدارة وكان مريح',
    author: 'صاحب شركة',
  },
  {
    id: 't3',
    quote: 'أول مرة أطلب خدمة وأنا مرتاحة، الخصوصية كانت أهم شي',
    author: 'عميلة',
  },
] as const;

export function HomePage() {
  const { user } = useAuth();
  const [works, setWorks] = useState<Work[]>([]);
  const [talents, setTalents] = useState<TalentCardItem[]>([]);
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [selectedHomeCategory, setSelectedHomeCategory] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const [requestTarget, setRequestTarget] = useState<{
    studentId: string;
    studentName: string;
    studentSpecialty: string;
    gender?: Gender;
    mode: 'service' | 'hire';
    defaultWorkType?: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [worksRes, talentsRes, statsRes] = await Promise.all([
          apiFetch<{ works: Work[] }>('/api/works?sort=top_rated&realOnly=1'),
          apiFetch<{ talents: TalentCardItem[] }>('/api/talents?realOnly=1'),
          apiFetch<PublicStats>('/api/public-stats'),
        ]);
        if (active) {
          const realWorks = (worksRes.works || []).filter(
            (w) => !w.is_demo && !w.id.startsWith('demo-work-')
          );
          const realTalents = (talentsRes.talents || []).filter(
            (t) => !t.is_demo && !t.id.startsWith('demo-student-') && t.works_count > 0
          );
          setWorks(realWorks);
          setTalents(realTalents.slice(0, 6));
          setStats(statsRes);
        }
      } catch {
        // Keep clean empty state if initial fetch fails
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const homeCategories = Array.from(
    new Set([
      ...ALL_WORK_CATEGORIES,
      ...works.map((w) => normalizeCategoryName(w.category)).filter(Boolean),
    ])
  );
  const filteredWorks = selectedHomeCategory
    ? works.filter((w) => doesWorkMatchCategoryFilter(w, selectedHomeCategory))
    : works;

  const buildPublishTarget = (cat?: string) => {
    const cleanCat = normalizeCategoryName(cat || '');
    if (user?.role === 'student') {
      return cleanCat ? `/add-work?category=${encodeURIComponent(cleanCat)}` : '/add-work';
    }
    const params = new URLSearchParams({ redirect: '/add-work' });
    if (cleanCat) params.set('category', cleanCat);
    return `/register-student?${params.toString()}`;
  };

  const publishTarget = buildPublishTarget(selectedHomeCategory);
  const featuredWorks = filteredWorks.slice(0, 3);
  const remainingWorks = filteredWorks.slice(3);

  const handleOpenService = (selected: Work) =>
    setRequestTarget({
      studentId: selected.user_id,
      studentName: selected.student_name,
      studentSpecialty: selected.student_specialty || selected.category,
      gender: selected.student_gender,
      mode: 'service',
      defaultWorkType: `نفس الخدمة: ${selected.title}`,
    });

  const handleOpenHire = (selected: Work) =>
    setRequestTarget({
      studentId: selected.user_id,
      studentName: selected.student_name,
      studentSpecialty: selected.student_specialty || selected.category,
      gender: selected.student_gender,
      mode: 'hire',
    });

  return (
    <div className="bg-white">
      {/* 1. Full-Width Hero Cover Image FIRST after Header */}
      <section className="w-full relative overflow-hidden bg-slate-900">
        <div className="relative w-full min-h-[370px] sm:min-h-[450px] lg:min-h-[500px] flex items-center justify-center">
          <img
            src={HERO_SPLIT_IMAGE}
            alt="مواهب معهد GTI: طلاب وطالبات يبدعون في مساحة عمل منفصلة"
            className="absolute inset-0 w-full h-full object-cover object-[center_30%] block select-none"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/60 to-slate-950/40" />

          <div className="relative z-10 w-full flex flex-col items-center justify-center text-center px-4 py-8 sm:py-10">
            <div className="max-w-3xl mx-auto space-y-2.5 sm:space-y-3.5">
              {/* Official White Institute Logo Crest */}
              <div className="flex justify-center">
                <div className="inline-flex items-center justify-center bg-white/95 backdrop-blur-sm rounded-2xl sm:rounded-3xl px-3.5 py-1.5 sm:px-5 sm:py-2 shadow-[0_14px_38px_rgba(15,23,42,0.45)] ring-2 ring-sky-300/65 border border-white">
                  <div className="w-36 h-[88px] sm:w-48 sm:h-[116px] overflow-hidden rounded-xl flex items-center justify-center">
                    <img
                      src={INSTITUTE_LOGO_IMAGE}
                      alt="شعار المعهد العام للاتصالات - General Telecommunication Institute G.T.I"
                      className="w-full h-full object-cover object-center select-none"
                    />
                  </div>
                </div>
              </div>

              <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-sky-300">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>GTI-Market · نظام إشراف آمن 100%</span>
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white leading-tight drop-shadow-md">
                أعمالك تتكلم عنك
              </h1>

              <p className="text-xs sm:text-lg lg:text-xl font-bold text-slate-100 leading-relaxed max-w-2xl mx-auto drop-shadow-xs">
                بيئة مهنية تحفظ الخصوصية وتبرز جودة أعمال الطلاب والطالبات أمام العملاء والشركات
              </p>

              <p className="text-xs sm:text-base font-extrabold text-amber-300">
                بيع خدمتك اليوم، وابنِ مستقبلك بكرا
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Single Set of 3 Core Buttons directly BELOW Hero + 3. Role Login Cards */}
      <section className="bg-gradient-to-b from-[#EFF6FF]/70 via-white to-white border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-5 pb-6 space-y-5">
          <div className="flex flex-wrap sm:grid sm:grid-cols-3 items-center justify-center gap-2 sm:gap-4 max-w-2xl mx-auto">
            <Link
              to="/services"
              className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2.5 sm:py-3 rounded-full bg-[#2563EB] hover:bg-blue-700 text-white text-xs sm:text-base font-extrabold shadow-md shadow-[#2563EB]/25 transition-all hover:scale-[1.03] active:scale-95 whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span>سوق الخدمات</span>
            </Link>

            <Link
              to="/talents"
              className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2.5 sm:py-3 rounded-full bg-[#7C3AED] hover:bg-purple-700 text-white text-xs sm:text-base font-extrabold shadow-md shadow-[#7C3AED]/25 transition-all hover:scale-[1.03] active:scale-95 whitespace-nowrap"
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>مواهب GTI</span>
            </Link>

            <Link
              to="/companies"
              className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2.5 sm:py-3 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white text-xs sm:text-base font-extrabold shadow-md transition-all hover:scale-[1.03] active:scale-95 whitespace-nowrap"
            >
              <Building2 className="w-4 h-4 shrink-0" />
              <span>للشركات</span>
            </Link>
          </div>

          <div className="max-w-5xl mx-auto">
            <RoleLoginCards />
          </div>
        </div>
      </section>

      {/* 4. Real Published Works Showcase: All-Categories Strip + Top 3 Featured Works + Remaining Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 pb-12 space-y-8">
        {/* All-Categories Quick Filter Strip */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-extrabold text-[#0F172A]">
              تصفح حسب القسم أو التخصص:
            </span>
            <Link
              to={publishTarget}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-extrabold transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{user?.role === 'student' ? 'انشر عملك الآن' : 'سجّل وانشر عملك'}</span>
            </Link>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-2">
            <button
              type="button"
              onClick={() => setSelectedHomeCategory('')}
              className={`px-4 py-2 rounded-full text-xs sm:text-sm font-extrabold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                selectedHomeCategory === ''
                  ? 'bg-[#2563EB] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              كل الفئات ({works.length})
            </button>
            {homeCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedHomeCategory(cat)}
                className={`px-3.5 py-2 rounded-full text-xs sm:text-sm font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedHomeCategory === cat
                    ? 'bg-[#7C3AED] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            <div className="h-7 w-44 bg-slate-200 rounded animate-pulse" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="rounded-2xl border border-slate-200 h-80 bg-slate-100 animate-pulse" />
              ))}
            </div>
          </div>
        ) : filteredWorks.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-10 text-center space-y-4">
            <Sparkles className="w-8 h-8 mx-auto text-[#7C3AED]" />
            <p className="text-base sm:text-lg text-[#0F172A] font-extrabold">
              {selectedHomeCategory
                ? `كن أول من ينشر عمله في فئة «${selectedHomeCategory}»`
                : 'كن أول من ينشر عمله'}
            </p>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
              المجال مفتوح لكل طالب وطالبة في معهد GTI للتسجيل ونشر خدماته وأعماله في هذا القسم مجاناً.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                to={publishTarget}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-l from-[#2563EB] to-[#7C3AED] text-white text-xs sm:text-sm font-extrabold shadow-sm hover:brightness-110 transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>{user?.role === 'student' ? 'أضف عملك الآن' : 'سجل كطالب وانشر عملك'}</span>
              </Link>
              {selectedHomeCategory && (
                <button
                  type="button"
                  onClick={() => setSelectedHomeCategory('')}
                  className="px-5 py-2.5 rounded-full border border-slate-300 bg-white hover:bg-slate-100 text-xs sm:text-sm font-bold text-[#0F172A] cursor-pointer"
                >
                  عرض كل الفئات
                </button>
              )}
            </div>
          </div>
        ) : selectedHomeCategory ? (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-slate-200/80 pb-3">
              <div>
                <div className="text-xs font-extrabold text-[#7C3AED]">تصفية حسب الفئة</div>
                <h2 className="text-xl sm:text-3xl font-extrabold text-[#0F172A] mt-0.5">
                  أعمال فئة: {selectedHomeCategory}
                </h2>
              </div>
              <Link
                to={`/services?category=${encodeURIComponent(selectedHomeCategory)}`}
                className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#2563EB] hover:text-[#7C3AED] transition-colors whitespace-nowrap"
              >
                <span>عرض في سوق الخدمات</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredWorks.map((work) => (
                <WorkCard
                  key={work.id}
                  work={work}
                  onServiceRequest={handleOpenService}
                  onHireRequest={handleOpenHire}
                />
              ))}
            </div>
          </div>
        ) : (
          <>
            {/* Top 3 Real Featured Works */}
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-amber-200/80 pb-3">
                <div>
                  <div className="text-xs font-extrabold text-amber-700">اختيارات المنصة المتقدمة</div>
                  <h2 className="text-xl sm:text-3xl font-extrabold text-[#0F172A] mt-0.5">
                    أعمال مميزة
                  </h2>
                </div>
                <Link
                  to="/services"
                  className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#7C3AED] hover:text-[#2563EB] transition-colors whitespace-nowrap"
                >
                  <span>تصفح كل سوق الخدمات</span>
                  <ArrowLeft className="w-4 h-4" />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {featuredWorks.map((work) => (
                  <WorkCard
                    key={work.id}
                    work={work}
                    featured
                    onServiceRequest={handleOpenService}
                    onHireRequest={handleOpenHire}
                  />
                ))}
              </div>
            </div>

            {/* Remaining Real Works Below */}
            {remainingWorks.length > 0 && (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-slate-200/80 pb-3">
                  <div>
                    <div className="text-xs font-extrabold text-[#2563EB]">بيع وشراء فوري</div>
                    <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] mt-0.5">
                      باقي أعمال وخدمات سوق GTI
                    </h2>
                  </div>
                  <Link
                    to="/services"
                    className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#2563EB] hover:text-[#7C3AED] transition-colors whitespace-nowrap"
                  >
                    <span>عرض جميع الأعمال</span>
                    <ArrowLeft className="w-4 h-4" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {remainingWorks.map((work) => (
                    <WorkCard
                      key={work.id}
                      work={work}
                      onServiceRequest={handleOpenService}
                      onHireRequest={handleOpenHire}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* 5. About Us Section ("من نحن؟ قصة GTI") + Live Database Numbers (Direct Display, No 0 Counter) */}
      <section className="bg-gradient-to-b from-[#EFF6FF]/60 via-slate-50/70 to-white border-t border-b border-slate-200/80 py-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <div className="text-xs font-extrabold text-[#7C3AED]">رؤيتنا ورسالتنا في معهد GTI</div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
              من نحن؟ قصة GTI
            </h2>
            <p className="text-sm sm:text-base text-slate-700 leading-relaxed font-medium">
              بدأنا من معهد GTI، طلاب وطالبات يتعلمون ويشتغلون بمهارة. والهدف أن تكون أعمالهم مصدر دخل حقيقي لهم، في بيئة مهنية تحفظ خصوصية الجميع، وخصوصاً الطالبات، بحيث تظهر أعمالهن بدون صور شخصية وبدون كشف هويتهن، وبإشراف أساتذة ومتابعة إدارة تحمي الجميع.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
            <div className="rounded-2xl bg-white border border-slate-200/90 px-5 py-6 text-center shadow-xs space-y-1.5">
              <div className="text-3xl sm:text-4xl font-black tracking-tight text-[#2563EB] tabular-nums">
                {stats ? stats.studentsCount : '—'}
              </div>
              <div className="text-xs sm:text-sm font-extrabold text-[#0F172A]">
                طالب وطالبة مسجلة
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200/90 px-5 py-6 text-center shadow-xs space-y-1.5">
              <div className="text-3xl sm:text-4xl font-black tracking-tight text-[#2563EB] tabular-nums">
                {stats ? stats.completedOrdersCount : '—'}
              </div>
              <div className="text-xs sm:text-sm font-extrabold text-[#0F172A]">
                طلب مكتمل
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200/90 px-5 py-6 text-center shadow-xs space-y-1.5">
              <div
                dir="ltr"
                className="text-3xl sm:text-4xl font-black tracking-tight text-[#2563EB] tabular-nums"
              >
                {stats ? `${stats.privacyPercentage}%` : '100%'}
              </div>
              <div className="text-xs sm:text-sm font-extrabold text-[#0F172A]">
                خصوصية محمية
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Client Testimonials Section ("آراء عملائنا") */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div className="text-center max-w-2xl mx-auto space-y-1.5">
          <div className="text-xs font-extrabold text-[#2563EB]">ثقة العملاء والشركات</div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
            آراء عملائنا
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {CLIENT_TESTIMONIALS.map((item) => (
            <article
              key={item.id}
              className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <StarRating rating={5} size="sm" />
                  <Quote className="w-5 h-5 text-[#7C3AED]/40 shrink-0" />
                </div>
                <p className="text-sm sm:text-base font-bold text-[#0F172A] leading-relaxed">
                  &ldquo;{item.quote}&rdquo;
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100 text-xs font-extrabold text-slate-600">
                {item.author}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 7. Real Published GTI Talents Preview (only when real talents exist) */}
      {talents.length > 0 && (
        <section className="bg-slate-50/70 border-t border-b border-slate-200/70 py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200/80 pb-4">
              <div>
                <div className="text-xs font-extrabold text-[#7C3AED]">مصمم · مسوق · مبرمج · محاسب · مصور</div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] mt-0.5">
                  مواهب معهد GTI
                </h2>
              </div>
              <Link
                to="/talents"
                className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#2563EB] hover:text-[#7C3AED] transition-colors whitespace-nowrap"
              >
                <span>عرض دليل المواهب الكامل</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {talents.map((talent) => (
                <TalentCard
                  key={talent.id}
                  talent={talent}
                  onServiceRequest={(t) =>
                    setRequestTarget({
                      studentId: t.id,
                      studentName: t.display_name,
                      studentSpecialty: t.specialty,
                      gender: t.gender,
                      mode: 'service',
                    })
                  }
                  onHireRequest={(t) =>
                    setRequestTarget({
                      studentId: t.id,
                      studentName: t.display_name,
                      studentSpecialty: t.specialty,
                      gender: t.gender,
                      mode: 'hire',
                    })
                  }
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 8. Corporate Hiring & 3-Step Safe Supervision Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="rounded-3xl border border-slate-200 bg-gradient-to-l from-[#EFF6FF] via-white to-[#F5F3FF] p-6 sm:p-10 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#7C3AED]">
                <ShieldCheck className="w-4 h-4" />
                <span>بوابة التوظيف للشركات والمؤسسات</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
                هل تبحث عن كوادر شابة جاهزة للعمل؟
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                في قسم للشركات تصفّح أعمال الطلاب والطالبات حسب التخصص، واطلب التوظيف مباشرة للطلاب أو عبر نظام الإشراف الآمن الثلاثي للطالبات دون أي كشف للبيانات الشخصية.
              </p>
            </div>
            <Link
              to="/companies"
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#0F172A] hover:bg-[#2563EB] text-white text-sm font-extrabold transition-colors whitespace-nowrap shrink-0 self-start lg:self-center"
            >
              <Building2 className="w-4 h-4" />
              <span>دخول بوابة الشركات</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div className="rounded-2xl bg-white border border-slate-200/80 p-5 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#2563EB]">
                <CheckCircle2 className="w-4 h-4" />
                <span>المرحلة الأولى · الطلب عبر الإدارة</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                عند طلب أي طالبة تُرسل تفاصيل الشركة والميزانية لإدارة الموقع (774907728) ولوحة الأستاذة فوراً.
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200/80 p-5 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#7C3AED]">
                <CheckCircle2 className="w-4 h-4" />
                <span>المرحلة الثانية · موافقة الأستاذة</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                تراجع الأستاذة المشرفة الطلب أولاً وتتحقق من ملاءمته قبل وصول أي إشعار لحساب الطالبة.
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200/80 p-5 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                <span>المرحلة الثالثة · قرار الطالبة</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                بعد موافقة الأستاذة تظهر التفاصيل للطالبة فتختار &laquo;أقبل&raquo; أو &laquo;أعتذر&raquo; بحرية تامة.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Join / Publish CTA */}
        <div className="rounded-3xl bg-gradient-to-l from-[#1E1B4B] via-[#0F172A] to-[#1E3A8A] p-8 sm:p-10 text-center text-white space-y-4 shadow-lg">
          <h3 className="text-2xl sm:text-3xl font-extrabold">اعرض أعمالك وابدأ استقبال العملاء والشركات</h3>
          <p className="text-sm sm:text-base text-slate-300 max-w-xl mx-auto">
            انضم الآن إلى مجتمع طلاب وطالبات معهد GTI وابدأ ببناء معرض أعمالك الاحترافي اليوم.
          </p>
          <div className="pt-2">
            <Link
              to={publishTarget}
              className="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full bg-gradient-to-l from-[#2563EB] to-[#7C3AED] hover:brightness-110 text-white font-extrabold text-base shadow-lg transition-transform hover:scale-105 active:scale-95"
            >
              <Plus className="w-5 h-5" />
              <span>{user?.role === 'student' ? 'أضف عملك الآن' : 'انضم معنا الآن'}</span>
            </Link>
          </div>
        </div>
      </section>

      {requestTarget && requestTarget.gender === 'female' && (
        <FemaleHireModal
          studentId={requestTarget.studentId}
          studentAlias={requestTarget.studentName}
          studentSpecialty={requestTarget.studentSpecialty}
          mode={requestTarget.mode}
          defaultWorkType={requestTarget.defaultWorkType || ''}
          isOpen={Boolean(requestTarget)}
          onClose={() => setRequestTarget(null)}
        />
      )}

      {requestTarget && requestTarget.gender !== 'female' && (
        <MaleHireModal
          studentId={requestTarget.studentId}
          studentName={requestTarget.studentName}
          studentSpecialty={requestTarget.studentSpecialty}
          mode={requestTarget.mode}
          defaultWorkType={requestTarget.defaultWorkType || ''}
          isOpen={Boolean(requestTarget)}
          onClose={() => setRequestTarget(null)}
        />
      )}
    </div>
  );
}
