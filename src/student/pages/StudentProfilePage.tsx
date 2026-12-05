import React from 'react';
import { BadgeCheck, IdCard, Info, Mail, ShieldCheck, User } from 'lucide-react';
import { StudentSidebarLayout } from '../components/StudentSidebarLayout';
import { useStudentAuth } from '../context/StudentAuthContext';

export const StudentProfilePage: React.FC = () => {
  const { user } = useStudentAuth();

  return (
    <StudentSidebarLayout
      title="Student Profile"
      subtitle="View your registered SmartLib AI academic credentials and account status."
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="flex items-center gap-4 border-b border-slate-100 pb-5">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <User className="h-7 w-7" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">{user?.name || 'Student Member'}</h2>
              <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                <BadgeCheck className="h-3.5 w-3.5" />
                Active Student Account
              </div>
            </div>
          </div>

          <dl className="mt-6 grid gap-5 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <User className="h-3.5 w-3.5 text-indigo-600" />
                Full Name
              </dt>
              <dd className="mt-2 text-sm font-semibold text-slate-900">
                {user?.name || 'Not specified'}
              </dd>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <IdCard className="h-3.5 w-3.5 text-indigo-600" />
                Student ID
              </dt>
              <dd className="mt-2 text-sm font-semibold text-slate-900">
                {user?.student_id || 'Assigned on registration'}
              </dd>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <Mail className="h-3.5 w-3.5 text-indigo-600" />
                Academic Email
              </dt>
              <dd className="mt-2 text-sm font-semibold text-slate-900">
                {user?.email || 'Not specified'}
              </dd>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
                Access Role
              </dt>
              <dd className="mt-2 text-sm font-semibold capitalize text-slate-900">
                {user?.role || 'student'}
              </dd>
            </div>
          </dl>
        </section>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <div className="text-xs leading-relaxed text-slate-600">
                <p className="font-semibold text-slate-900">Profile Editing & Phone Support</p>
                <p className="mt-1.5">
                  The current backend <code className="rounded bg-slate-100 px-1 py-0.5">students</code> table stores your
                  name, Student ID, email, and encrypted password hash. Profile editing (<code className="rounded bg-slate-100 px-1 py-0.5">PATCH /api/student/profile</code>),
                  optional phone numbers, and self-service password updates are planned for Stage 7B.
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </StudentSidebarLayout>
  );
};
