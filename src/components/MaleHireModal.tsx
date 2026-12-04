import React, { useEffect, useState } from 'react';
import { X, Briefcase, CheckCircle2, MessageCircle, Send, RefreshCw, ShieldCheck, ShoppingBag } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { formatWhatsAppUrl } from '../lib/constants';
import type { MaleHireRequest } from '../types';

interface MaleHireModalProps {
  studentId: string;
  studentName: string;
  studentSpecialty: string;
  mode?: 'service' | 'hire';
  defaultWorkType?: string;
  isOpen: boolean;
  onClose: () => void;
}

export function MaleHireModal({
  studentId,
  studentName,
  studentSpecialty,
  mode = 'hire',
  defaultWorkType = '',
  isOpen,
  onClose,
}: MaleHireModalProps) {
  const isServiceMode = mode === 'service';
  const [companyName, setCompanyName] = useState('');
  const [workType, setWorkType] = useState(defaultWorkType);
  const [budget, setBudget] = useState('');
  const [companyPhone, setCompanyPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [error, setError] = useState('');
  const [createdReq, setCreatedReq] = useState<MaleHireRequest | null>(null);

  useEffect(() => {
    if (isOpen) {
      setCompanyName('');
      setWorkType(isServiceMode ? defaultWorkType : '');
      setBudget('');
      setCompanyPhone('');
      setError('');
      setCreatedReq(null);
    }
  }, [isOpen, isServiceMode, defaultWorkType, studentId]);

  if (!isOpen) return null;

  const isAccepted = createdReq?.status === 'مقبول';
  const isDeclined = createdReq?.status === 'معتذر';
  const waUrl =
    isAccepted && createdReq?.student_phone
      ? formatWhatsAppUrl(
          createdReq.student_phone,
          isServiceMode ? `طلب خدمة: ${createdReq.work_type}` : `طلب توظيف: ${createdReq.work_type}`
        )
      : '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ request: MaleHireRequest }>('/api/hire-requests', {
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
      setCreatedReq(res.request);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : isServiceMode
          ? 'تعذر إرسال طلب الخدمة.'
          : 'تعذر إرسال طلب التوظيف.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefreshStatus = async () => {
    if (!createdReq) return;
    setCheckingStatus(true);
    setError('');
    try {
      const res = await apiFetch<{ request: MaleHireRequest }>(`/api/hire-requests/${createdReq.id}`);
      setCreatedReq(res.request);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحديث حالة الطلب.');
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleClose = () => {
    setCompanyName('');
    setWorkType(defaultWorkType);
    setBudget('');
    setCompanyPhone('');
    setError('');
    setCreatedReq(null);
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
              {isServiceMode ? <ShoppingBag className="w-5 h-5" /> : <Briefcase className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-[#0F172A]">
                {isServiceMode ? 'اطلب نفس الخدمة' : 'اطلبه كموظف'}
              </h3>
              <p className="text-xs text-slate-600">
                {isServiceMode
                  ? 'طلب عمل واحد فقط بنفس المنشور المعروض (ينتهي عند التسليم، وليس توظيفاً)'
                  : 'لتوظيفه في شركتك، وليس لطلب خدمة واحدة'}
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
          {createdReq ? (
            <div className="text-center py-2 space-y-5">
              <div
                className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center ${
                  isDeclined ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'
                }`}
              >
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div className="space-y-2">
                <h4 className="text-xl font-extrabold text-[#0F172A]">
                  {isAccepted
                    ? isServiceMode
                      ? 'وافق الطالب على طلب الخدمة!'
                      : 'وافق الطالب على طلب التوظيف!'
                    : isDeclined
                    ? 'اعتذر الطالب عن هذا الطلب'
                    : isServiceMode
                    ? 'تم إرسال طلب الخدمة بنجاح'
                    : 'تم إرسال طلب التوظيف بنجاح'}
                </h4>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {isAccepted ? (
                    <>
                      قبل الطالب <strong className="text-[#2563EB]">{studentName}</strong> طلبك ويمكنك التواصل معه مباشرة الآن.
                    </>
                  ) : isDeclined ? (
                    <>
                      اعتذر <strong className="text-[#0F172A]">{studentName}</strong> عن قبول هذا الطلب حالياً. يمكنك استعراض مواهب أخرى في مواهب GTI.
                    </>
                  ) : (
                    <>
                      وصل إشعار فوري إلى قسم <strong>«طلباتي»</strong> في حساب الطالب{' '}
                      <strong className="text-[#2563EB]">{studentName}</strong>. يظهر رقمه للتواصل المباشر فور ضغطه على زر <strong>«أقبل»</strong>.
                    </>
                  )}
                </p>
              </div>

              {error && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700 font-bold">
                  {error}
                </div>
              )}

              {isAccepted && createdReq.student_phone ? (
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-3">
                  <div className="text-xs font-bold text-emerald-900">
                    رقم تواصل الطالب: <span dir="ltr">{createdReq.student_phone}</span>
                  </div>
                  {createdReq.primary_wallet_label && createdReq.primary_wallet_number && (
                    <div className="rounded-xl bg-white border border-emerald-200 px-3 py-2 text-xs text-slate-700 space-y-0.5">
                      <div className="font-extrabold text-[#0F172A]">
                        الدفع المباشر ({createdReq.primary_wallet_label}):{' '}
                        <span dir="ltr" className="tabular-nums text-[#2563EB]">
                          {createdReq.primary_wallet_number}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        ادفع سعر الطلب كاملاً لحساب الطالب مباشرة عبر هذه المحفظة فقط.
                      </div>
                    </div>
                  )}
                  {waUrl && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold shadow-md transition-colors"
                    >
                      <MessageCircle className="w-5 h-5" />
                      تواصل واتساب مع {studentName}
                    </a>
                  )}
                </div>
              ) : !isDeclined ? (
                <div className="space-y-3">
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs text-slate-600 flex items-center justify-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0" />
                    <span>الحالة الحالية: بانتظار قبول الطالب من حسابه</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleRefreshStatus}
                    disabled={checkingStatus}
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-[#2563EB]/10 hover:bg-[#2563EB]/20 text-[#2563EB] text-xs font-extrabold cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${checkingStatus ? 'animate-spin' : ''}`} />
                    {checkingStatus ? 'جاري التحقق...' : 'تحديث حالة قبول الطالب'}
                  </button>
                </div>
              ) : null}

              <div>
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-6 py-2 rounded-full text-xs font-bold text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="rounded-2xl bg-slate-50 border border-slate-200 px-4 py-3 flex items-center justify-between text-xs sm:text-sm">
                <span className="text-slate-600">الموهوب المختار:</span>
                <span className={`font-extrabold ${isServiceMode ? 'text-[#2563EB]' : 'text-[#7C3AED]'}`}>
                  {studentName} · {studentSpecialty}
                </span>
              </div>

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
                  placeholder={isServiceMode ? 'مثال: خالد العامري' : 'مثال: مؤسسة آفاق للحلول الرقمية'}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#2563EB]"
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
                      : 'مثال: مطور واجهات ويب بدوام كامل أو جزئي في الشركة...'
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#2563EB] resize-none"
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
                    placeholder={isServiceMode ? 'مثال: 5000 ريال' : 'مثال: 150000 ريال شهرياً'}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#2563EB]"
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
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm text-right focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <p className="text-xs text-slate-500 bg-sky-50/70 border border-sky-200/70 rounded-xl px-3.5 py-2.5 leading-relaxed">
                يصل طلبك مباشرة إلى حساب الطالب في «طلباتي»، ويظهر رقمه للتواصل المباشر فور موافقته على الطلب.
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
                    ? 'إرسال طلب الخدمة'
                    : 'تأكيد طلب التوظيف'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

