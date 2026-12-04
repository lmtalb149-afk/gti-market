import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowRight,
  Download,
  FolderOpen,
  CheckCircle2,
  Star,
  Send,
} from 'lucide-react';
import type { Order, Review, Work } from '../types';
import { apiFetch, ApiError } from '../lib/api';
import {
  formatDateArabic,
  formatPriceYER,
  getCategoryFallbackImage,
} from '../lib/constants';
import { FemaleHireModal } from '../components/FemaleHireModal';
import { MaleHireModal } from '../components/MaleHireModal';
import { UnifiedRequestButtons } from '../components/UnifiedRequestButtons';
import { StudentAvatar } from '../components/StudentAvatar';
import { StarRating } from '../components/StarRating';
import { useAuth } from '../context/AuthContext';
import { FemaleDirectContactWarning } from '../components/FemaleDirectContactWarning';

export function WorkDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { sessionOrderIds } = useAuth();
  const [work, setWork] = useState<Work | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [imgError, setImgError] = useState(false);
  const [requestMode, setRequestMode] = useState<'service' | 'hire' | null>(null);

  const [deliveredOrder, setDeliveredOrder] = useState<Order | null>(null);
  const [verifyPhone, setVerifyPhone] = useState('');
  const [verifyingPhone, setVerifyingPhone] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [showVerifyBox, setShowVerifyBox] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [ratingVal, setRatingVal] = useState(5);
  const [commentVal, setCommentVal] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');

  const loadWork = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch<{ work: Work; reviews: Review[] }>(`/api/works/${id}`);
      setWork(data.work);
      setReviews(data.reviews || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحميل تفاصيل العمل.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadWork();
  }, [loadWork]);

  useEffect(() => {
    const sessionOrderId = id ? sessionOrderIds[id] : undefined;
    if (!sessionOrderId) return;
    let active = true;
    (async () => {
      try {
        const res = await apiFetch<{ order: Order }>(`/api/orders/${sessionOrderId}`);
        if (
          active &&
          (res.order.status === 'تم التسليم' || (res.order.status as string) === 'مكتمل') &&
          !res.order.has_review
        ) {
          setDeliveredOrder(res.order);
        }
      } catch {
        // Ignore if order lookup unavailable
      }
    })();
    return () => {
      active = false;
    };
  }, [id, sessionOrderIds]);

  const handleVerifyPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!work) return;
    setVerifyError('');
    setVerifyingPhone(true);
    try {
      const res = await apiFetch<{ order: Order }>(
        `/api/orders/lookup-delivered?work_id=${encodeURIComponent(work.id)}&phone=${encodeURIComponent(verifyPhone)}`
      );
      setDeliveredOrder(res.order);
      setShowVerifyBox(false);
      setShowReviewForm(true);
    } catch (err) {
      setVerifyError(err instanceof ApiError ? err.message : 'تعذر التحقق من الطلب.');
    } finally {
      setVerifyingPhone(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!work || !deliveredOrder) return;
    setReviewError('');
    setSubmittingReview(true);
    try {
      const res = await apiFetch<{ review: Review }>('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({
          order_id: deliveredOrder.id,
          work_id: work.id,
          rating: ratingVal,
          comment: commentVal,
        }),
      });
      setReviews((prev) => [res.review, ...prev]);
      setDeliveredOrder(null);
      setShowReviewForm(false);
      setCommentVal('');
      await loadWork();
    } catch (err) {
      setReviewError(err instanceof ApiError ? err.message : 'تعذر إرسال التقييم.');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 animate-pulse">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 aspect-[4/3] bg-slate-200 rounded-2xl" />
          <div className="lg:col-span-5 space-y-4">
            <div className="h-4 w-28 bg-slate-200 rounded" />
            <div className="h-8 w-3/4 bg-slate-200 rounded" />
            <div className="h-10 w-36 bg-slate-200 rounded" />
            <div className="h-24 w-full bg-slate-100 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !work) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-extrabold text-[#0F172A]">{error || 'العمل غير موجود'}</h1>
        <Link
          to="/services"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F172A] text-white text-sm font-bold"
        >
          <ArrowRight className="w-4 h-4" />
          العودة إلى سوق الخدمات
        </Link>
      </div>
    );
  }

  const isFemale = work.student_gender === 'female';
  const coverSrc = !imgError ? (work.image_url || getCategoryFallbackImage(work.category)) : '';
  const isVideoFile = /\.(mp4|webm|mov)(\?|$)/i.test(work.file_url || '');
  const avgRating = Number(work.avg_rating) || 0;
  const reviewsCount = Number(work.reviews_count) || 0;
  const completedCount = Number(work.completed_orders_count) || 0;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-16 space-y-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 shadow-sm aspect-[4/3]">
            {coverSrc ? (
              <img
                src={coverSrc}
                alt={work.title}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-slate-500 p-8">
                <FolderOpen className="w-12 h-12 mb-3 text-[#7C3AED]" />
                <span className="font-bold text-slate-700">{work.title}</span>
              </div>
            )}
          </div>

          {isVideoFile && work.file_url && (
            <div className="rounded-2xl overflow-hidden border border-slate-200 bg-black">
              <video controls className="w-full max-h-[420px]" src={work.file_url} />
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-4">
            <h2 className="text-xl font-extrabold text-[#0F172A]">وصف العمل والمواصفات</h2>
            <p className="text-slate-700 leading-relaxed whitespace-pre-line text-base">
              {work.description}
            </p>
          </div>
        </div>

        <div className="lg:col-span-5 lg:sticky lg:top-28 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
              <span className="text-[#7C3AED]">{work.category}</span>
              <span aria-hidden="true">·</span>
              <span>{formatDateArabic(work.created_at)}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] leading-snug">
              {work.title}
            </h1>

            <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm pt-1">
              <div className="inline-flex items-center gap-1.5">
                <StarRating rating={avgRating} size="sm" />
                <span className="font-extrabold text-[#0F172A] tabular-nums">
                  {avgRating > 0 ? avgRating.toFixed(1) : '0.0'}
                </span>
                <span className="text-slate-500">({reviewsCount} تقييم)</span>
              </div>
              <div className="inline-flex items-center gap-1 font-bold text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                <span className="tabular-nums">{completedCount} طلب منفذ</span>
              </div>
            </div>

            <div className="text-3xl font-extrabold text-[#2563EB] tabular-nums pt-1">
              {formatPriceYER(work.price)}
            </div>
          </div>

          <div className="border-t border-b border-slate-100 py-4">
            <Link
              to={`/student/${work.user_id}`}
              className="flex items-center gap-3 group rounded-xl p-1 -m-1 hover:bg-slate-50 transition-colors"
            >
              <StudentAvatar
                name={work.student_name}
                gender={work.student_gender}
                avatarUrl={work.student_avatar}
                avatarStyle={work.student_avatar_style}
                size="md"
              />
              <div>
                <div className="text-sm font-extrabold text-[#0F172A] group-hover:text-[#7C3AED] transition-colors">
                  {work.student_name}
                </div>
                <div className="text-xs text-slate-500">
                  {work.student_specialty || work.student_major || work.category} · عرض ملف الموهبة
                </div>
              </div>
            </Link>
          </div>

          <div className="space-y-3">
            {isFemale && <FemaleDirectContactWarning compact />}

            <UnifiedRequestButtons
              gender={work.student_gender}
              size="detail"
              onServiceClick={() => setRequestMode('service')}
              onHireClick={() => setRequestMode('hire')}
            />

            {work.file_url && (
              <a
                href={work.file_url}
                target="_blank"
                rel="noopener noreferrer"
                download
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl border border-[#7C3AED] text-[#7C3AED] hover:bg-[#7C3AED]/5 font-bold text-sm transition-colors"
              >
                <Download className="w-4 h-4" />
                تحميل ملفات العمل
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-xl font-extrabold text-[#0F172A]">
              تقييمات وتعليقات الزبائن ({reviewsCount})
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              آراء الزبائن الذين استلموا هذا العمل فعلياً
            </p>
          </div>

          {!isFemale &&
            (deliveredOrder ? (
              <button
                type="button"
                onClick={() => setShowReviewForm((prev) => !prev)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-l from-amber-400 via-yellow-500 to-orange-500 text-white text-sm font-extrabold shadow-sm cursor-pointer"
              >
                <Star className="w-4 h-4 fill-white" />
                قيّم هذا العمل
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowVerifyBox((prev) => !prev)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-slate-300 hover:bg-slate-50 text-xs sm:text-sm font-bold text-[#0F172A] cursor-pointer"
              >
                <Star className="w-4 h-4 text-amber-500" />
                تم تسليم طلبك؟ قيّم هذا العمل
              </button>
            ))}
        </div>

        {showVerifyBox && !deliveredOrder && (
          <form onSubmit={handleVerifyPhone} className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
            <div className="text-sm font-bold text-[#0F172A]">
              أدخل رقم الواتساب الذي طلبت به (بعد تحول حالة الطلب إلى &laquo;تم التسليم&raquo;):
            </div>
            {verifyError && <div className="text-xs font-bold text-red-600">{verifyError}</div>}
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="tel"
                required
                dir="ltr"
                value={verifyPhone}
                onChange={(e) => setVerifyPhone(e.target.value)}
                placeholder="77XXXXXXX"
                className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-right focus:outline-none focus:border-[#7C3AED]"
              />
              <button
                type="submit"
                disabled={verifyingPhone}
                className="px-5 py-2.5 rounded-xl bg-[#0F172A] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                {verifyingPhone ? 'جاري التحقق...' : 'تحقق وتقييم'}
              </button>
            </div>
          </form>
        )}

        {deliveredOrder && showReviewForm && (
          <form onSubmit={handleSubmitReview} className="rounded-2xl bg-amber-50/70 border border-amber-200 p-5 space-y-4">
            <div className="text-sm font-extrabold text-[#0F172A]">
              أهلاً {deliveredOrder.buyer_name} — شاركنا تقييمك للعمل
            </div>
            {reviewError && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-bold">
                {reviewError}
              </div>
            )}
            <div>
              <label className="block text-sm font-bold text-[#0F172A] mb-1.5">التقييم بالنجوم</label>
              <StarRating rating={ratingVal} size="lg" interactive onChange={setRatingVal} />
            </div>
            <div>
              <label className="block text-sm font-bold text-[#0F172A] mb-1.5">تعليقك</label>
              <textarea
                rows={3}
                required
                value={commentVal}
                onChange={(e) => setCommentVal(e.target.value)}
                placeholder="اكتب تعليقك عن جودة العمل وسرعة التسليم..."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:border-amber-500 resize-none"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={submittingReview}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#0F172A] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                {submittingReview ? 'جاري النشر...' : 'نشر التقييم'}
              </button>
              <button
                type="button"
                onClick={() => setShowReviewForm(false)}
                className="px-4 py-2.5 rounded-full text-sm font-bold text-slate-600 hover:bg-white cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </form>
        )}

        {reviews.length === 0 ? (
          <div className="text-center py-8 text-sm text-slate-500 bg-slate-50 rounded-2xl border border-slate-200/70">
            لا توجد تقييمات لهذا العمل بعد.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-[#0F172A]">{rev.reviewer_name}</span>
                  <StarRating rating={rev.rating} size="xs" />
                </div>
                {rev.comment && <p className="text-sm text-slate-700 leading-relaxed">{rev.comment}</p>}
                <div className="text-[11px] text-slate-400">{formatDateArabic(rev.created_at)}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {!isFemale && requestMode && (
        <MaleHireModal
          studentId={work.user_id}
          studentName={work.student_name}
          studentSpecialty={work.student_specialty || work.category}
          mode={requestMode}
          defaultWorkType={requestMode === 'service' ? `نفس الخدمة: ${work.title}` : ''}
          isOpen={Boolean(requestMode)}
          onClose={() => setRequestMode(null)}
        />
      )}

      {isFemale && requestMode && (
        <FemaleHireModal
          studentId={work.user_id}
          studentAlias={work.student_name}
          studentSpecialty={work.student_specialty || work.category}
          mode={requestMode}
          defaultWorkType={requestMode === 'service' ? `نفس الخدمة: ${work.title}` : ''}
          isOpen={Boolean(requestMode)}
          onClose={() => setRequestMode(null)}
        />
      )}
    </div>
  );
}
