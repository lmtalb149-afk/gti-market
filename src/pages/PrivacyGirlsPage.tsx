import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Lock, EyeOff, Bell, AlertOctagon } from 'lucide-react';
import { ADMIN_WHATSAPP_NUMBER, FEMALE_DIRECT_CONTACT_WARNING } from '../lib/constants';

export function PrivacyGirlsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-16 space-y-8">
      <div className="bg-gradient-to-br from-purple-50 via-white to-indigo-50 rounded-3xl border-2 border-purple-200 shadow-xs p-6 sm:p-10 space-y-4">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-purple-100 text-[#7C3AED] text-xs font-extrabold">
          <ShieldCheck className="w-4 h-4" />
          <span>حماية خصوصية الطالبات · معهد GTI</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">سياسة الخصوصية للبنات</h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          صُممت منصة <strong>GTI-Market</strong> بضوابط صارمة تضمن للطالبات إظهار مهاراتهن وأعمالهن المهنية وبناء مستقبلهن الوظيفي بأمان كامل وخصوصية مطلقة دون أي كشف للبيانات الشخصية.
        </p>
      </div>

      <div
        role="alert"
        className="rounded-2xl border-2 border-red-300 bg-red-50 p-5 flex items-start gap-3 text-red-800 shadow-xs"
      >
        <AlertOctagon className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="text-sm sm:text-base font-extrabold">{FEMALE_DIRECT_CONTACT_WARNING}</div>
          <p className="text-xs sm:text-sm font-medium text-red-700">
            أي محاولة من أي عميل أو شركة أو مستخدم للتواصل المباشر مع طالبة خارج قنوات الإدارة الرسمية ({ADMIN_WHATSAPP_NUMBER}) تعرض حسابه للحظر النهائي الدائم فوراً.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2.5">
          <div className="w-10 h-10 rounded-xl bg-purple-100 text-[#7C3AED] flex items-center justify-center">
            <EyeOff className="w-5 h-5" />
          </div>
          <h2 className="text-base font-extrabold text-[#0F172A]">1. إخفاء الهوية والرقم والصورة</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            لا يُعرض اسم الطالبة الكامل أو رقم هاتفها أو صورتها الشخصية في أي صفحة عامة أو بطاقة موهبة أو بحث أو عمل منشور. يظهر للعامة الاسم المستعار وأيقونة بنت محجبة أو الحرف الأول وصور الأعمال التقنية فقط.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2.5">
          <div className="w-10 h-10 rounded-xl bg-sky-100 text-[#2563EB] flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="text-base font-extrabold text-[#0F172A]">2. قناة إدارة وإشراف إلزامية</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            سواءً كان الطلب &laquo;اطلب نفس الخدمة&raquo; أو &laquo;اطلبها كموظفة عبر الإدارة&raquo;، تمر جميع الطلبات عبر واتساب الإدارة ({ADMIN_WHATSAPP_NUMBER}) وبمراجعة مسبقة من الأستاذة المشرفة.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <Bell className="w-5 h-5" />
          </div>
          <h2 className="text-base font-extrabold text-[#0F172A]">3. موافقة الأستاذة قبل وصول الطلب</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            لا يصل أي طلب شركة أو عميل إلى حساب الطالبة إلا بعد مراجعته والموافقة عليه من قِبل الأستاذة المشرفة، وبعدها تملك الطالبة حرية القبول (&laquo;أقبل&raquo;) أو الاعتذار (&laquo;أعتذر&raquo;) داخل حسابها الخاص.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2.5">
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h2 className="text-base font-extrabold text-[#0F172A]">4. إشراف أكاديمي مخصص لكل قسم</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            يُدار الإشراف وفق صلاحيات مقيدة حيث تتابع المشرفة العامة وأستاذ القسم المحدد فقط شؤون طلاب وطالبات القسم، مع حماية كاملة للبيانات والتسليمات المالية.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <Link
          to="/terms"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-slate-100 text-[#0F172A] hover:bg-slate-200 text-sm font-extrabold transition-colors"
        >
          الاطلاع على شروط الاستخدام
        </Link>
        <Link
          to="/register-student"
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#7C3AED] text-white text-sm font-extrabold hover:bg-[#6D28D9] transition-colors"
        >
          العودة للتسجيل
        </Link>
      </div>
    </div>
  );
}
