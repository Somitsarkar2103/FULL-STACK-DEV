import React from 'react';
import { Bell, CalendarClock, CheckCircle2, Clock } from 'lucide-react';
import { StudentSidebarLayout } from '../components/StudentSidebarLayout';

export const NotificationsPage: React.FC = () => {
  return (
    <StudentSidebarLayout
      title="Notifications"
      subtitle="Stay updated on due-date reminders, reservation confirmations, and account alerts."
    >
      <div className="space-y-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  Student Portal Connected to Live Library Catalog
                </h2>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  Active
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                Your authenticated student session is active. Real-time book search, category filtering,
                and copy availability counts are synced directly with the FastAPI + Supabase backend.
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600">
            <Bell className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-lg font-semibold text-slate-900">
            No Automated Alert Feed Yet (Stage 7B)
          </h3>
          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
            Automated due-date reminders, overdue notices, and reservation confirmation alerts will
            appear here once the backend adds <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">GET /api/notifications/my</code>{' '}
            and <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">PATCH /api/notifications/:id/read</code>.
          </p>

          <div className="mx-auto mt-6 grid max-w-2xl gap-3 text-left sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                <Clock className="h-4 w-4 text-indigo-600" />
                Due Date & Overdue Alerts
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Automated reminders before borrowed books reach their return deadline.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                <CalendarClock className="h-4 w-4 text-amber-600" />
                Reservation Pickup Updates
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Instant status alerts when reserved copies are confirmed or ready for pickup.
              </p>
            </div>
          </div>
        </section>
      </div>
    </StudentSidebarLayout>
  );
};
