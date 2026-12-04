import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Briefcase, CheckCircle2, GraduationCap, ShieldCheck, Wallet } from 'lucide-react';
import type { AvatarStyle, Gender, TalentSpecialty, WalletType, Work } from '../types';
import { apiFetch, ApiError } from '../lib/api';
import { ADMIN_WHATSAPP_NUMBER, formatDateArabic } from '../lib/constants';
import { StarRating } from '../components/StarRating';
import { StudentAvatar } from '../components/StudentAvatar';
import { WorkCard } from '../components/WorkCard';
import { FemaleHireModal } from '../components/FemaleHireModal';
import { MaleHireModal } from '../components/MaleHireModal';
import { UnifiedRequestButtons } from '../components/UnifiedRequestButtons';
import { FemaleDirectContactWarning } from '../components/FemaleDirectContactWarning';

interface StudentProfileData {
  id: string;
  full_name: string;
  major: string;
  phone: string;
  avatar_url: string;
  gender?: Gender;
  specialty?: TalentSpecialty;
  avatar_style?: AvatarStyle;
  skills?: string[];
  bio?: string;
  primary_wallet_type?: WalletType | '';
  primary_wallet_label?: string;
  primary_wallet_number?: string;
  created_at: string;
  avg_rating: number;
  reviews_count: number;
  works_count: number;
  orders_count: number;
  completed_orders_count: number;
}

export function StudentProfilePage() {
  const { id } = useParams<{ id: string }>();
  const [student, setStudent] = useState<StudentProfileData | null>(null);
  const [works, setWorks] = useState<Work[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [requestModal, setRequestModal] = useState<{
    mode: 'service' | 'hire';
    defaultWorkType?: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!id) return;
      setLoading(true);
      setError('');
      try {
        const res = await apiFetch<{ student: StudentProfileData; works: Work[] }>(`/api/students/${id}`);
        if (active) {
          setStudent(res.student);
          setWorks(res.works || []);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'تعذر تحميل بروفايل الموهبة.');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 text-center text-slate-600">
        جاري تحميل ملف الموهبة...
      </div>
    );
  }

  if (error || !student) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-extrabold text-[#0F172A]">{error || 'الحساب غير موجود'}</h1>
        <Link
          to="/talents"
          className="inline-block px-6 py-3 rounded-full bg-[#0F172A] text-white text-sm font-bold"
        >
          العودة إلى مواهب GTI
        </Link>
      </div>
    );
  }

  const isFemale = student.gender === 'female';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-16 space-y-8">
      {/* Talent Profile Header Card */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-right">
          <StudentAvatar
            name={student.full_name}
            gender={student.gender}
            avatarUrl={student.avatar_url}
            avatarStyle={student.avatar_style}
            size="xl"
          />

          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#7C3AED]">
              <GraduationCap className="w-4 h-4" />
              <span>{student.specialty || 'موهبة GTI'}</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-600">{student.major}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
              {student.full_name}
            </h1>

            {student.bio && (
              <p className="text-sm text-slate-600 max-w-xl leading-relaxed">{student.bio}</p>
            )}

            {student.skills && student.skills.length > 0 && (
              <div className="text-xs text-slate-600">
                <strong className="text-[#0F172A]">المهارات:</strong> {student.skills.join(' · ')}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 pt-1 text-xs sm:text-sm text-slate-600">
              <div className="inline-flex items-center gap-1.5">
                <StarRating rating={student.avg_rating} size="sm" />
                <span className="font-extrabold text-[#0F172A] tabular-nums">
                  {student.avg_rating > 0 ? student.avg_rating.toFixed(1) : '0.0'}
                </span>
                <span className="text-slate-500">({student.reviews_count} تقييم)</span>
              </div>

              <div className="inline-flex items-center gap-1.5 font-bold text-[#0F172A]">
                <Briefcase className="w-4 h-4 text-[#7C3AED]" />
                <span className="tabular-nums">{student.works_count} عمل</span>
              </div>

              <div className="inline-flex items-center gap-1.5 font-bold text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                <span className="tabular-nums">{student.completed_orders_count} مشروع منفذ</span>
              </div>
            </div>

            <div className="text-xs text-slate-400">
              عضو في GTI-Market منذ {formatDateArabic(student.created_at)}
            </div>

            {!isFemale && student.primary_wallet_label && student.primary_wallet_number ? (
              <div className="inline-flex flex-wrap items-center gap-2 rounded-2xl bg-sky-50 border border-sky-200 px-3.5 py-2 text-xs text-sky-900">
                <Wallet className="w-4 h-4 text-[#2563EB] shrink-0" />
                <span>
                  محفظة الدفع الأساسية ({student.primary_wallet_label}):{' '}
                  <strong dir="ltr" className="tabular-nums text-[#0F172A]">
                    {student.primary_wallet_number}
                  </strong>
                </span>
                <span className="text-slate-600">· الدفع الكامل مباشرة لحساب الطالب</span>
              </div>
            ) : isFemale ? (
              <div className="space-y-2.5">
                <div className="inline-flex items-center gap-2 rounded-2xl bg-purple-50 border border-purple-200 px-3.5 py-2 text-xs text-[#7C3AED] font-bold">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>الدفع والتنسيق الآمن عبر الإدارة ({ADMIN_WHATSAPP_NUMBER}) بعد موافقة الأستاذة</span>
                </div>
                <FemaleDirectContactWarning />
              </div>
            ) : null}
          </div>
        </div>

        <div className="w-full md:w-72 shrink-0">
          <UnifiedRequestButtons
            gender={student.gender}
            size="detail"
            onServiceClick={() => setRequestModal({ mode: 'service' })}
            onHireClick={() => setRequestModal({ mode: 'hire' })}
          />
        </div>
      </div>

      {/* Portfolio Works List (Only images of work — never personal photos) */}
      <div className="space-y-5">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 className="text-xl font-extrabold text-[#0F172A]">
            معرض أعمال {student.full_name} ({works.length})
          </h2>
        </div>

        {works.length === 0 ? (
          <div className="bg-slate-50 rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-600">
            لا توجد أعمال منشورة في هذا الملف بعد.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {works.map((work) => (
              <WorkCard
                key={work.id}
                work={work}
                onServiceRequest={(selected) =>
                  setRequestModal({
                    mode: 'service',
                    defaultWorkType: `نفس الخدمة: ${selected.title}`,
                  })
                }
                onHireRequest={() => setRequestModal({ mode: 'hire' })}
              />
            ))}
          </div>
        )}
      </div>

      {isFemale && requestModal && (
        <FemaleHireModal
          studentId={student.id}
          studentAlias={student.full_name}
          studentSpecialty={student.specialty || student.major}
          mode={requestModal.mode}
          defaultWorkType={requestModal.defaultWorkType || ''}
          isOpen={Boolean(requestModal)}
          onClose={() => setRequestModal(null)}
        />
      )}

      {!isFemale && requestModal && (
        <MaleHireModal
          studentId={student.id}
          studentName={student.full_name}
          studentSpecialty={student.specialty || student.major}
          mode={requestModal.mode}
          defaultWorkType={requestModal.defaultWorkType || ''}
          isOpen={Boolean(requestModal)}
          onClose={() => setRequestModal(null)}
        />
      )}
    </div>
  );
}
