import React from 'react';
import { Link } from 'react-router-dom';
import { FileText, ShieldAlert, Scale, Percent, CheckCircle2 } from 'lucide-react';
import { ADMIN_WHATSAPP_NUMBER, FEMALE_DIRECT_CONTACT_WARNING } from '../lib/constants';

export function TermsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-16 space-y-8">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 sm:p-10 space-y-4">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 text-[#2563EB] text-xs font-extrabold">
          <FileText className="w-4 h-4" />
          <span>الوثيقة القانونية والتنظيمية لمنصة GTI-Market</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">شروط الاستخدام</h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          باستخدامك منصة <strong>GTI-Market</strong> أو تسجيل حساب طالب أو طالبة أو طلب خدمة أو توظيف عبر المنصة، فإنك توافق التزاماً كاملاً على القواعد والضوابط التالية لضمان بيئة عمل يمنية احترافية وآمنة للجميع.
        </p>
      </div>

      <div className="space-y-4">
        <section className="bg-white rounded-2xl border border-red-200 p-6 space-y-2.5">
          <div className="flex items-center gap-2.5 text-red-700 font-extrabold text-base sm:text-lg">
            <ShieldAlert className="w-5 h-5 shrink-0" />
            <h2>1. ضوابط التواصل وحماية خصوصية الطالبات</h2>
          </div>
          <p className="text-sm text-red-800 font-bold leading-relaxed bg-red-50 border border-red-200 rounded-xl px-4 py-3">
            {FEMALE_DIRECT_CONTACT_WARNING}.
          </p>
          <p className="text-sm text-slate-600 leading-relaxed">
            تتم جميع طلبات الخدمات والتوظيف الخاصة بالطالبات حصرياً عبر إدارة المنصة ({ADMIN_WHATSAPP_NUMBER}) وإشراف الأستاذة المختصة. يُمنع منعاً باتاً طلب أو مشاركة أرقام شخصية أو حسابات تواصل خارجية مع الطالبات، ويؤدي أي تجاوز إلى الإيقاف والحظر النهائي الفوري.
          </p>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2.5">
          <div className="flex items-center gap-2.5 text-[#0F172A] font-extrabold text-base sm:text-lg">
            <Scale className="w-5 h-5 text-[#2563EB] shrink-0" />
            <h2>2. مصداقية الحسابات والأعمال المنشورة</h2>
          </div>
          <ul className="space-y-2 text-sm text-slate-700 leading-relaxed list-disc list-inside">
            <li>يجب على الطالب أو الطالبة إدخال بيانات صحيحة وقسمه الفعلي بالمعهد، ونشر أعمال من إنتاجه الحقيقي فقط.</li>
            <li>يحق لإدارة المنصة أو الأستاذ المشرف تعديل أو حذف أي عمل مخالف أو حساب وهمي أو مسيء دون إشعار مسبق.</li>
            <li>الالتزام التام بمواعيد التسليم وجودة العمل المتفق عليها عند قبول أي طلب خدمة أو عقد توظيف.</li>
          </ul>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2.5">
          <div className="flex items-center gap-2.5 text-[#0F172A] font-extrabold text-base sm:text-lg">
            <Percent className="w-5 h-5 text-[#F97316] shrink-0" />
            <h2>3. نسبة المنصة والتعاملات المالية</h2>
          </div>
          <ul className="space-y-2 text-sm text-slate-700 leading-relaxed list-disc list-inside">
            <li>تستحق المنصة نسبة <strong>10%</strong> فقط عن الطلبات المقبولة بسعر محدد، ويتم تحويلها عبر محفظة جيب إلى رقم الإدارة ({ADMIN_WHATSAPP_NUMBER}) خلال 24 ساعة مع رفع صورة إيصال التحويل في لوحة الطالب.</li>
            <li>قد يؤدي التأخر عن سداد نسبة الموقع بعد انتهاء المهلة إلى إيقاف الحساب مؤقتاً حتى تأكيد السداد من الإدارة أو الأستاذة المشرفة.</li>
          </ul>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2.5">
          <div className="flex items-center gap-2.5 text-[#0F172A] font-extrabold text-base sm:text-lg">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <h2>4. حقوق الشركات والعملاء</h2>
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">
            توفر المنصة قنوات واضحة لطلب خدمة واحدة (&laquo;اطلب نفس الخدمة&raquo;) أو طلب توظيف دائم (&laquo;اطلبه كموظف&raquo; / &laquo;اطلبها كموظفة عبر الإدارة&raquo;). يلتزم الطرفان بالوضوح في الميزانية أو الراتب ونوع الوظيفة واحترام قواعد المنصة.
          </p>
        </section>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <Link
          to="/privacy-girls"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-purple-50 text-[#7C3AED] hover:bg-purple-100 text-sm font-extrabold transition-colors"
        >
          الاطلاع على سياسة الخصوصية للبنات
        </Link>
        <Link
          to="/register-student"
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#0F172A] text-white text-sm font-extrabold hover:bg-slate-800 transition-colors"
        >
          العودة للتسجيل
        </Link>
      </div>
    </div>
  );
}
