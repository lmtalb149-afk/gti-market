import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { X, CheckCircle2, Send, MessageCircle, ExternalLink } from 'lucide-react';
import type { Order } from '../types';
import { apiFetch, ApiError } from '../lib/api';
import { formatWhatsAppUrl } from '../lib/constants';
import { useAuth } from '../context/AuthContext';

interface OrderModalProps {
  workId: string;
  workTitle: string;
  studentPhone?: string;
  isOpen: boolean;
  onClose: () => void;
}

export function OrderModal({ workId, workTitle, studentPhone, isOpen, onClose }: OrderModalProps) {
  const { rememberSessionOrder } = useAuth();
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerAddress, setBuyerAddress] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const data = await apiFetch<{ order: Order }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          work_id: workId,
          buyer_name: buyerName,
          buyer_phone: buyerPhone,
          buyer_address: buyerAddress,
          message,
        }),
      });
      setCreatedOrder(data.order);
      rememberSessionOrder(workId, data.order.id);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('تعذر إرسال الطلب، يرجى المحاولة مجدداً.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetAndClose = () => {
    setBuyerName('');
    setBuyerPhone('');
    setBuyerAddress('');
    setMessage('');
    setError('');
    setCreatedOrder(null);
    onClose();
  };

  const effectivePhone = createdOrder?.student_phone || studentPhone || '';
  const whatsappUrl = effectivePhone ? formatWhatsAppUrl(effectivePhone, workTitle) : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/60 backdrop-blur-xs">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-xl border border-slate-200 overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h3 className="text-lg font-bold text-[#0F172A]">اطلب الآن</h3>
          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label="إغلاق النافذة"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {createdOrder ? (
            <div className="text-center py-4 space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h4 className="text-xl font-extrabold text-[#0F172A]">
                تم استلام طلبك بنجاح، سيتواصل معك الطالب قريباً
              </h4>
              <p className="text-sm text-slate-600 leading-relaxed">
                تم تسجيل طلبك للعمل <span className="font-bold text-[#0F172A]">{workTitle}</span> ووصل فوراً إلى لوحة الطالب ولوحة المالك.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    تواصل واتساب مع الطالب
                  </a>
                )}

                <Link
                  to={`/order/${createdOrder.id}`}
                  onClick={handleResetAndClose}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-sm font-bold transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  صفحة الطلب والمتابعة
                </Link>
              </div>

              <button
                type="button"
                onClick={handleResetAndClose}
                className="px-6 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="bg-slate-50 rounded-xl px-4 py-3 text-sm text-slate-700">
                العمل المطلوب: <span className="font-bold text-[#0F172A]">{workTitle}</span>
              </div>

              {error && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-medium">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
                  اسم الزبون
                </label>
                <input
                  type="text"
                  required
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="أدخل اسمك الكامل"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/15"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
                  رقم الواتساب
                </label>
                <input
                  type="tel"
                  required
                  dir="ltr"
                  value={buyerPhone}
                  onChange={(e) => setBuyerPhone(e.target.value)}
                  placeholder="77XXXXXXX"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm text-right focus:outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/15"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
                  عنوانه في صنعاء
                </label>
                <input
                  type="text"
                  required
                  value={buyerAddress}
                  onChange={(e) => setBuyerAddress(e.target.value)}
                  placeholder="مثال: صنعاء - شارع حدة - جولة المصباحي"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/15"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
                  ملاحظة
                </label>
                <textarea
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="اكتب أي تفاصيل أو ملاحظات إضافية..."
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/15 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className="px-4 py-2.5 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-sm font-bold transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? 'جاري التأكيد...' : 'تأكيد الطلب'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
