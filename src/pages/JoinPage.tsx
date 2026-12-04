import React from 'react';
import { Link } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { RoleLoginCards } from '../components/RoleLoginCards';

export function JoinPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-16 space-y-8">
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <div className="text-xs font-extrabold text-[#7C3AED]">انضم إلى منصة GTI-Market</div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0F172A]">
          اختر بوابة الدخول أو أنشئ حسابك الجديد
        </h1>
        <p className="text-sm sm:text-base text-slate-600">
          سجّل كطالب أو طالبة لبيع خدماتك وبناء ملفك المهني، أو ادخل عبر بوابتك المخصصة.
        </p>
      </div>

      <RoleLoginCards />

      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 text-center space-y-3">
        <p className="text-sm font-bold text-[#0F172A]">
          طالب أو طالبة جديدة في معهد GTI؟ أنشئ حسابك وبطاقتك المهنية الآن مجاناً
        </p>
        <Link
          to="/register-student"
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold shadow-sm transition-colors"
        >
          <UserPlus className="w-4 h-4 shrink-0" />
          <span>سجل كطالب جديد</span>
        </Link>
      </div>
    </div>
  );
}
