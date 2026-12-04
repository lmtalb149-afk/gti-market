import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  MessageCircle,
  CheckCircle2,
  MapPin,
  Phone,
  User as UserIcon,
  Star,
  Clock,
  Send,
  ExternalLink,
  Wallet,
} from 'lucide-react';
import type { Order, Review } from '../types';
import { apiFetch, ApiError } from '../lib/api';
import { formatDateArabic, formatPriceYER, formatWhatsAppUrl } from '../lib/constants';
import { StarRating } from '../components/StarRating';

interface OrderDetailResponse {
  order: Order;
  work: {
    id: string;
    user_id: string;
    student_name: string;
    title: string;
    price: number;
    category: string;
  } | null;
  review: Review | null;
}

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<OrderDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Review state when delivered
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');

  const loadOrder = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<OrderDetailResponse>(`/api/orders/${id}`);
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحميل تفاصيل الطلب.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.order) return;
    setReviewError('');
    setSubmittingReview(true);
    try {
      const res = await apiFetch<{ review: Review }>('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({
          order_id: data.order.id,
          work_id: data.order.work_id,
          rating,
          comment,
        }),
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              order: { ...prev.order, has_review: true },
              review: res.review,
            }
          : prev
      );
      setShowReviewForm(false);
    } catch (err) {
      setReviewError(err instanceof ApiError ? err.message : 'تعذر إرسال التقييم.');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center text-slate-600">
        جاري تحميل تفاصيل الطلب...
      </div>
    );
  }

  if (error || !data?.order) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-extrabold text-[#0F172A]">{error || 'الطلب غير موجود'}</h1>
        <Link
          to="/"
          className="inline-block px-6 py-3 rounded-full bg-[#0F172A] text-white text-sm font-bold"
        >
          العودة للرئيسية
        </Link>
      </div>
    );
  }

  const { order, work, review } = data;
  const isDelivered = order.status === 'تم التسليم' || (order.status as string) === 'مكتمل';
  const whatsappUrl = order.student_phone
    ? formatWhatsAppUrl(order.student_phone, order.work_title)
    : '';

  const statusBadgeClass =
    isDelivered
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : order.status === 'قيد التنفيذ'
      ? 'bg-sky-50 text-sky-700 border-sky-200'
      : order.status === 'ملغي'
      ? 'bg-red-50 text-red-700 border-red-200'
      : 'bg-amber-50 text-amber-800 border-amber-200';

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 pb-16 space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <div className="text-xs font-bold text-[#7C3AED]">تفاصيل ومتابعة الطلب</div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] mt-1">
              {order.work_title}
            </h1>
            {work && (
              <div className="text-sm font-extrabold text-[#F97316] mt-1 tabular-nums">
                {formatPriceYER(work.price)}
              </div>
            )}
          </div>

          <span className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs sm:text-sm font-extrabold self-start ${statusBadgeClass}`}>
            {isDelivered ? <CheckCircle2 className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
            حالة الطلب: {order.status}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-1">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <UserIcon className="w-3.5 h-3.5 text-[#7C3AED]" />
              <span>اسم الزبون</span>
            </div>
            <div className="font-bold text-[#0F172A]">{order.buyer_name}</div>
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-1">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-[#7C3AED]" />
              <span>رقم الواتساب</span>
            </div>
            <div className="font-bold text-[#0F172A] tabular-nums" dir="ltr">
              {order.buyer_phone}
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-1 sm:col-span-2">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#7C3AED]" />
              <span>العنوان في صنعاء</span>
            </div>
            <div className="font-bold text-[#0F172A]">{order.buyer_address || 'صنعاء'}</div>
          </div>

          {order.message && (
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-1 sm:col-span-2">
              <div className="text-xs text-slate-500">ملاحظة الزبون</div>
              <div className="text-slate-700 leading-relaxed">{order.message}</div>
            </div>
          )}
          {order.primary_wallet_label && order.primary_wallet_number && (
            <div className="rounded-2xl bg-sky-50 border border-sky-200 p-4 space-y-1 sm:col-span-2">
              <div className="text-xs font-bold text-[#2563EB] flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5" />
                <span>الدفع المباشر للطالب عبر {order.primary_wallet_label}</span>
              </div>
              <div className="font-extrabold text-[#0F172A] tabular-nums" dir="ltr">
                {order.primary_wallet_number}
              </div>
              <div className="text-xs text-slate-600">
                يدفع الزبون سعر الطلب كاملاً لحساب الطالب مباشرة على هذه المحفظة المختارة فقط.
              </div>
            </div>
          )}
        </div>

        <div className="text-xs text-slate-500">
          تاريخ الطلب: {formatDateArabic(order.created_at)}
        </div>

        {/* Direct WhatsApp with Student & View Work */}
        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3">
          {whatsappUrl ? (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold shadow-sm transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              تواصل واتساب مباشرة مع الطالب ({order.student_name})
            </a>
          ) : (
            order.student_id && (
              <Link
                to={`/student/${order.student_id}`}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white text-sm font-bold"
              >
                <UserIcon className="w-4 h-4" />
                صفحة الطالب: {order.student_name}
              </Link>
            )
          )}

          <Link
            to={`/work/${order.work_id}`}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-slate-300 hover:bg-slate-50 text-sm font-bold text-[#0F172A]"
          >
            <ExternalLink className="w-4 h-4" />
            عرض صفحة العمل
          </Link>
        </div>

        {/* Rating CTA when delivered */}
        {isDelivered && !review && (
          <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-[#0F172A]">تم تسليم هذا الطلب!</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  شارك تجربتك لمساعدة الزبائن الآخرين ودعم الطالب.
                </p>
              </div>
              {!showReviewForm && (
                <button
                  type="button"
                  onClick={() => setShowReviewForm(true)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-l from-amber-400 via-yellow-500 to-orange-500 text-white text-sm font-extrabold shadow-sm cursor-pointer"
                >
                  <Star className="w-4 h-4 fill-white" />
                  قيّم هذا العمل
                </button>
              )}
            </div>

            {showReviewForm && (
              <form onSubmit={handleSubmitReview} className="space-y-4 pt-2 border-t border-amber-200/80">
                {reviewError && (
                  <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700 font-bold">
                    {reviewError}
                  </div>
                )}

                <div>
                  <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
                    اختر التقييم (من 1 إلى 5 نجوم)
                  </label>
                  <StarRating rating={rating} size="lg" interactive onChange={setRating} />
                </div>

                <div>
                  <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
                    تعليقك على العمل والتعامل
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="اكتب رأيك بكل صراحة..."
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:border-amber-500 resize-none"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white text-sm font-bold cursor-pointer disabled:opacity-60"
                  >
                    <Send className="w-4 h-4" />
                    {submittingReview ? 'جاري النشر...' : 'إرسال التقييم'}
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
          </div>
        )}

        {review && (
          <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-emerald-800">تقييمك المنشور</span>
              <StarRating rating={review.rating} size="sm" />
            </div>
            {review.comment && <p className="text-sm text-slate-700">{review.comment}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
