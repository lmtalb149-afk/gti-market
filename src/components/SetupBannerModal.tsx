import React, { useState } from 'react';
import { Copy, Check, Database, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function SetupBannerModal() {
  const { setupRequired, setupError, setupSql, checkHealth } = useAuth();
  const [copied, setCopied] = useState(false);
  const [checking, setChecking] = useState(false);

  if (!setupRequired) return null;

  const isMissingEnvConfig = !setupSql && Boolean(setupError);

  const handleCopy = async () => {
    if (!setupSql) return;
    await navigator.clipboard.writeText(setupSql);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleRecheck = async () => {
    setChecking(true);
    await checkHealth();
    setChecking(false);
  };

  return (
    <div className="bg-amber-50 border-b border-amber-200 px-4 py-5">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base text-[#0F172A]">
                {isMissingEnvConfig
                  ? 'تنبيه إعداد ربط supabase.com'
                  : 'خطوة مطلوبة: إنشاء جداول Supabase ومساحة التخزين gti-files'}
              </h2>
              <p className="text-sm text-slate-700 mt-1">
                {isMissingEnvConfig ? (
                  <>
                    {setupError} أضف <span className="font-semibold" dir="ltr">SUPABASE_URL</span> و{' '}
                    <span className="font-semibold" dir="ltr">SUPABASE_ANON_KEY</span> (أو{' '}
                    <span className="font-semibold" dir="ltr">VITE_SUPABASE_URL</span> و{' '}
                    <span className="font-semibold" dir="ltr">VITE_SUPABASE_ANON_KEY</span>) الخاصة بمشروعك في{' '}
                    <span className="font-semibold" dir="ltr">supabase.com</span>.
                  </>
                ) : (
                  <>
                    تم الاتصال بمشروع <span className="font-semibold" dir="ltr">supabase.com</span> بنجاح، ولكن جداول <span className="font-semibold">users, works, orders</span> غير منشأة بعد. انسخ كود SQL أدناه وشغّله مرة واحدة في <span className="font-semibold">SQL Editor</span> داخل لوحة تحكم Supabase.
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {setupSql && (
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F172A] text-white text-xs font-bold hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                {copied ? 'تم نسخ الكود' : 'نسخ كود SQL'}
              </button>
            )}
            <button
              type="button"
              onClick={handleRecheck}
              disabled={checking}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#7C3AED] text-white text-xs font-bold hover:bg-[#6D28D9] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
              تحقق الآن
            </button>
          </div>
        </div>

        {setupSql && (
          <details className="mt-4 bg-white border border-amber-200 rounded-xl overflow-hidden">
            <summary className="px-4 py-2.5 text-xs font-bold text-slate-700 cursor-pointer hover:bg-slate-50">
              عرض كود SQL الكامل لتهيئة قاعدة البيانات و gti-files
            </summary>
            <pre
              dir="ltr"
              className="p-4 text-xs font-mono text-slate-800 bg-slate-50 overflow-x-auto max-h-64 border-t border-slate-200 leading-relaxed"
            >
              {setupSql}
            </pre>
          </details>
        )}
      </div>
    </div>
  );
}
