import React, { useEffect, useState } from 'react';
import { X, ShieldCheck, MessageCircle, CheckCircle2, Send, ShoppingBag } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { ADMIN_WHATSAPP_NUMBER, formatAdminFemaleRequestWhatsAppUrl } from '../lib/constants';
import { FemaleDirectContactWarning } from './FemaleDirectContactWarning';

interface FemaleHireModalProps {
  studentId: string;
  studentAlias: string;
  studentSpecialty: string;
  mode?: 'service' | 'hire';
  defaultWorkType?: string;
  isOpen: boolean;
  onClose: () => void;
}

export function FemaleHireModal({
  studentId,
  studentAlias,
  studentSpecialty,
  mode = 'hire',
  defaultWorkType = '',
  isOpen,
  onClose,
}: FemaleHireModalProps) {
  const isServiceMode = mode === 'service';
  const [companyName, setCompanyName] = useState('');
  const [workType, setWorkType] = useState(defaultWorkType);
  const [budget, setBudget] = useState('');
  const [companyPhone, setCompanyPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [adminWhatsappUrl, setAdminWhatsappUrl] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCompanyName('');
      setWorkType(isServiceMode ? defaultWorkType : '');
      setBudget('');
      setCompanyPhone('');
      setError('');
      setAdminWhatsappUrl('');
      setSubmitted(false);
    }
  }, [isOpen, isServiceMode, defaultWorkType, studentId]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ adminWhatsappUrl?: string }>('/api/female-requests', {
        method: 'POST',
        body: JSON.stringify({
          student_id: studentId,
          company_name: companyName,
          work_type: workType,
          budget,
          company_phone: companyPhone,
          request_kind: mode,
        }),
      });
      const fallbackUrl = formatAdminFemaleRequestWhatsAppUrl({
        companyName,
        studentAlias,
        studentSpecialty,
        workType,
        budget,
        companyPhone,
        requestKind: mode,
      });
      setAdminWhatsappUrl(res.adminWhatsappUrl || fallbackUrl);
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر إرسال الطلب عبر الإدارة.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setCompanyName('');
    setWorkType(defaultWorkType);
    setBudget('');
    setCompanyPhone('');
    setError('');
    setAdminWhatsappUrl('');
    setSubmitted(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] overflow-y-auto">
        <div
          className={`flex items-center justify-between px-6 py-4 border-b border-slate-100 ${
            isServiceMode
              ? 'bg-gradient-to-l from-[#2563EB]/10 to-sky-50'
              : 'bg-gradient-to-l from-[#7C3AED]/10 to-purple-50'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl text-white flex items-center justify-center ${
                isServiceMode ? 'bg-[#2563EB]' : 'bg-[#7C3AED]'
              }`}
            >
              {isServiceMode ? <ShoppingBag className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-[#0F172A]">
                {isServiceMode ? 'اطلب نفس الخدمة' : 'اطلبها كموظفة عبر الإدارة'}
              </h3>
              <p className="text-xs text-slate-600">
                {isServiceMode
                  ? 'طلب عمل واحد فقط بنفس المنشور المعروض (ينتهي عند التسليم، عبر الإدارة)'
                  : 'لتوظيفها في شركتك، وليس لطلب خدمة واحدة'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="إغلاق"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {submitted ? (
            <div className="text-center py-2 space-y-5">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div className="space-y-2">
                <h4 className="text-xl font-extrabold text-[#0F172A]">
                  {isServiceMode
                    ? 'تم تسجيل طلب الخدمة وإرساله للأستاذة وإدارة المنصة'
                    : 'تم تسجيل طلب التوظيف وإرساله للأستاذة وإدارة المنصة'}
                </h4>
                <p className="text-sm text-slate-600 leading-relaxed">
                  سيتم مراجعة الطلب أولاً من قِبل الأستاذة المشرفة، وبعد موافقتها يظهر الإشعار لدى الموهوبة{' '}
                  <strong className="text-[#7C3AED]">{studentAlias}</strong> لتأكيد القبول أو الاعتذار.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-right text-xs text-slate-600 space-y-1.5">
                <div className="font-bold text-[#0F172A]">مراحل إتمام الطلب الآمن:</div>
                <div>1. تم تسجيل طلبك وتجهيز رسالة الواتساب الفورية لمدير الموقع ({ADMIN_WHATSAPP_NUMBER}).</div>
                <div>2. يصل الطلب فوراً إلى قسم &laquo;طلبات البنات - للإشراف&raquo; في حساب الأستاذة للموافقة أو الرفض.</div>
                <div>3. بعد موافقة الأستاذة فقط، تقرر الطالبة القبول أو الاعتذار دون كشف رقمها أو اسمها الحقيقي.</div>
              </div>

              {adminWhatsappUrl && (
                <a
                  href={adminWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold shadow-md transition-colors"
                >
                  <MessageCircle className="w-5 h-5" />
                  فتح واتساب الإدارة ({ADMIN_WHATSAPP_NUMBER}) لإرسال التفاصيل
                </a>
              )}

              <button
                type="button"
                onClick={handleClose}
                className="px-6 py-2 rounded-full text-xs font-bold text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                إغلاق النافذة
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="rounded-2xl bg-slate-50 border border-slate-200 px-4 py-3 flex items-center justify-between text-xs sm:text-sm">
                <span className="text-slate-600">الموهوبة المطلوبة:</span>
                <span className="font-extrabold text-[#7C3AED]">
                  {studentAlias} · {studentSpecialty}
                </span>
              </div>

              <FemaleDirectContactWarning compact />

              {error && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-medium">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
                  {isServiceMode ? 'اسمك' : 'اسم الشركة'} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder={isServiceMode ? 'مثال: محمد علي' : 'مثال: شركة النخبة للتسويق والتقنية'}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/15"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
                  {isServiceMode ? 'ماذا تريد؟' : 'نوع الوظيفة'} <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={workType}
                  onChange={(e) => setWorkType(e.target.value)}
                  placeholder={
                    isServiceMode
                      ? 'اكتب تفاصيل العمل الواحد المطلوب تنفيذه...'
                      : 'مثال: مصممة جرافيك بدوام كامل أو جزئي عن بُعد...'
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/15 resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
                    {isServiceMode ? 'الميزانية' : 'الراتب'} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    placeholder={isServiceMode ? 'مثال: 25,000 ريال' : 'مثال: 150,000 ريال شهرياً'}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/15"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
                    {isServiceMode ? 'رقمك' : 'رقم الشركة'} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    value={companyPhone}
                    onChange={(e) => setCompanyPhone(e.target.value)}
                    placeholder="77XXXXXXX"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm text-right focus:outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/15"
                  />
                </div>
              </div>

              <p className="text-xs text-slate-500 bg-purple-50/70 border border-purple-200/70 rounded-xl px-3.5 py-2.5 leading-relaxed">
                للحفاظ على خصوصية الطالبات، لا يُعرض رقم الطالبة أو اسمها الحقيقي أبداً. يتم إرسال طلبك فوراً لإشراف الأستاذة وإدارة الموقع ({ADMIN_WHATSAPP_NUMBER}).
              </p>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2.5 rounded-full text-sm font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-white text-sm font-extrabold shadow-md cursor-pointer disabled:opacity-60 transition-colors ${
                    isServiceMode ? 'bg-[#2563EB] hover:bg-blue-700' : 'bg-[#7C3AED] hover:bg-purple-700'
                  }`}
                >
                  <Send className="w-4 h-4" />
                  {submitting
                    ? 'جاري الإرسال...'
                    : isServiceMode
                    ? 'إرسال طلب الخدمة عبر الإدارة'
                    : 'إرسال طلب التوظيف عبر الإدارة'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

