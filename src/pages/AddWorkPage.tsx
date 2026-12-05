import React, { useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { Upload, FileArchive, Image as ImageIcon, CheckCircle2, Sparkles } from 'lucide-react';
import type { Work } from '../types';
import { apiFetch, uploadFileToStorage, ApiError } from '../lib/api';
import {
  ALL_WORK_CATEGORIES,
  CATEGORIES,
  CUSTOM_CATEGORY_SENTINEL,
  normalizeCategoryName,
} from '../lib/constants';
import { useAuth } from '../context/AuthContext';

export function AddWorkPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialCategoryParam = normalizeCategoryName(searchParams.get('category') || '');

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(initialCategoryParam);
  const [customCategory, setCustomCategory] = useState('');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');

  const [imageUrl, setImageUrl] = useState('');
  const [imageName, setImageName] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);

  const [fileUrl, setFileUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center text-slate-600">
        جاري التحقق من الحساب...
      </div>
    );
  }

  if (!user || user.role !== 'student') {
    const authParams = new URLSearchParams({ redirect: '/add-work' });
    if (initialCategoryParam) {
      authParams.set('category', initialCategoryParam);
    }
    const authSuffix = `?${authParams.toString()}`;

    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-extrabold text-[#0F172A]">سجّل أو ادخل كطالب لنشر عملك</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          أنشئ حسابك الجديد أو سجل دخولك في ثوانٍ، وسيتم توجيهك مباشرةً إلى هذه الصفحة لنشر عملك وعرضه في سوق الخدمات.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to={`/register-student${authSuffix}`}
            className="px-6 py-3 rounded-full bg-gradient-to-l from-[#2563EB] to-[#7C3AED] text-white text-sm font-extrabold shadow-md"
          >
            سجل كطالب جديد وانشر عملك
          </Link>
          <Link
            to={`/login-student${authSuffix}`}
            className="px-6 py-3 rounded-full border border-slate-300 bg-white text-[#0F172A] text-sm font-bold hover:bg-slate-50"
          >
            دخول الطالب
          </Link>
        </div>
      </div>
    );
  }

  const studentMajor = normalizeCategoryName(user.major || user.specialty || CATEGORIES[0]);
  const selectedCategorySelect =
    category === CUSTOM_CATEGORY_SENTINEL
      ? CUSTOM_CATEGORY_SENTINEL
      : normalizeCategoryName(category) || studentMajor;
  const effectiveCategory =
    selectedCategorySelect === CUSTOM_CATEGORY_SENTINEL
      ? normalizeCategoryName(customCategory)
      : selectedCategorySelect;
  const categoryOptions = Array.from(
    new Set(
      [initialCategoryParam, studentMajor, ...ALL_WORK_CATEGORIES]
        .map(normalizeCategoryName)
        .filter(Boolean)
    )
  );

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingImage(true);
    try {
      const uploaded = await uploadFileToStorage(file);
      setImageUrl(uploaded.url);
      setImageName(uploaded.name);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر رفع صورة العمل.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleProjectFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingFile(true);
    try {
      const uploaded = await uploadFileToStorage(file);
      setFileUrl(uploaded.url);
      setFileName(uploaded.name);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر رفع ملف المشروع.');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!effectiveCategory) {
      setError('يرجى اختيار القسم أو كتابة اسم الفئة قبل نشر العمل.');
      return;
    }
    setSubmitting(true);

    try {
      const data = await apiFetch<{ work: Work }>('/api/works', {
        method: 'POST',
        body: JSON.stringify({
          title,
          category: effectiveCategory,
          price: Number(price),
          description,
          image_url: imageUrl,
          file_url: fileUrl,
        }),
      });
      navigate(`/work/${data.work.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر نشر العمل.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Explanatory Box */}
      <div className="rounded-3xl bg-gradient-to-l from-amber-50 via-white to-sky-50 border-2 border-amber-300/80 p-6 sm:p-8 shadow-sm space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shrink-0 shadow-md">
            <Sparkles className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
              انشر عملك من حسابك واعرضه للجميع
            </h1>
            <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
              أنت الآن داخل حسابك كطالب في قسم{' '}
              <span className="font-extrabold text-[#7C3AED]">{studentMajor}</span>، أي عمل تضيفه هنا يتحفظ في حسابك ويظهر بقسمه في سوق الخدمات والصفحة الرئيسية فوراً.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="rounded-2xl bg-white border border-slate-200/80 px-4 py-3 text-xs sm:text-sm font-bold text-[#0F172A]">
            1- املأ بيانات عملك
          </div>
          <div className="rounded-2xl bg-white border border-slate-200/80 px-4 py-3 text-xs sm:text-sm font-bold text-[#0F172A]">
            2- اضغط نشر
          </div>
          <div className="rounded-2xl bg-white border border-slate-200/80 px-4 py-3 text-xs sm:text-sm font-bold text-[#0F172A]">
            3- عملك يظهر في الرئيسية باسمك وقسمك
          </div>
        </div>
      </div>

      {/* Add Work Form */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Unified Category Selector */}
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
                القسم / الفئة{' '}
                <span className="text-[#7C3AED]">({effectiveCategory || 'فئة مخصصة'})</span>
              </label>
              <select
                required
                value={selectedCategorySelect}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl border border-slate-300 bg-white text-sm font-bold text-[#0F172A] focus:outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/15"
              >
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value={CUSTOM_CATEGORY_SENTINEL}>فئة أخرى (اكتب الفئة)</option>
              </select>
            </div>

            {selectedCategorySelect === CUSTOM_CATEGORY_SENTINEL && (
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  اسم الفئة المخصصة <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="مثال: ترجمة، إدخال بيانات، تصميم سيرة ذاتية..."
                  className="w-full px-4 py-2.5 rounded-2xl border border-slate-300 text-sm focus:outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/15"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
                اسم العمل
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: نظام إدارة مبيعات ومخازن متكامل"
                className="w-full px-4 py-3 rounded-2xl border border-slate-300 text-sm focus:outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/15"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
                السعر بالريال اليمني
              </label>
              <input
                type="number"
                required
                min={0}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="مثال: 15000"
                className="w-full px-4 py-3 rounded-2xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/15"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
              وصف العمل
            </label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="اشرح فكرة العمل، الأدوات المستخدمة، وما سيحصل عليه المشتري..."
              className="w-full px-4 py-3 rounded-2xl border border-slate-300 text-sm focus:outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/15 resize-none"
            />
          </div>

          {/* Image & Project File Uploads */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div className="rounded-2xl border border-dashed border-slate-300 p-4 bg-slate-50/70 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                <ImageIcon className="w-4 h-4 text-[#7C3AED]" />
                صورة العمل
              </div>
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-slate-300 text-xs font-bold text-[#0F172A] hover:bg-slate-100 transition-colors cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploadingImage ? 'جاري الرفع...' : 'اختر صورة العمل'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  disabled={uploadingImage}
                  className="sr-only"
                />
              </label>
              {imageUrl && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{imageName || 'تم رفع الصورة'}</span>
                  </div>
                  <img
                    src={imageUrl}
                    alt="معاينة الصورة"
                    className="w-full h-24 object-cover rounded-xl border border-slate-200"
                  />
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-dashed border-slate-300 p-4 bg-slate-50/70 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                <FileArchive className="w-4 h-4 text-[#F97316]" />
                ملفات العمل (اختياري: PDF, ZIP, فيديو)
              </div>
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-slate-300 text-xs font-bold text-[#0F172A] hover:bg-slate-100 transition-colors cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploadingFile ? 'جاري الرفع...' : 'رفع ملف المشروع'}
                <input
                  type="file"
                  accept=".pdf,.zip,.rar,.7z,.mp4,.webm,.mov,.doc,.docx,.xls,.xlsx,.ppt,.pptx,image/*"
                  onChange={handleProjectFileUpload}
                  disabled={uploadingFile}
                  className="sr-only"
                />
              </label>
              {fileUrl && (
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{fileName || 'تم رفع الملف في gti-files'}</span>
                </div>
              )}
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting || uploadingImage || uploadingFile}
              className="btn-add-work-shimmer w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-full bg-gradient-to-l from-amber-400 via-yellow-500 to-orange-500 hover:brightness-105 text-white font-extrabold text-base shadow-lg shadow-amber-500/35 transition-all cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'جاري النشر...' : 'نشر العمل'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
