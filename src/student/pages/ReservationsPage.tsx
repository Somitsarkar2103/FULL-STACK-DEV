import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarClock, Info } from 'lucide-react';
import { StudentSidebarLayout } from '../components/StudentSidebarLayout';

export const ReservationsPage: React.FC = () => {
  return (
    <StudentSidebarLayout
      title="Book Reservations"
      subtitle="Monitor pending reservations, pickup windows, and hold cancellations."
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Active Holds
            </span>
            <p className="mt-2 text-2xl font-bold text-slate-900">0</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Ready for Pickup
            </span>
            <p className="mt-2 text-2xl font-bold text-slate-900">0</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Cancelled / Expired
            </span>
            <p className="mt-2 text-2xl font-bold text-slate-900">0</p>
          </div>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <CalendarClock className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            Online Reservations Pending Backend Endpoint (Stage 7B)
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
            The current database schema tracks <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">Available</code> and{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">Issued</code> physical copies without a reservation
            table yet. Once Stage 7B adds <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">POST /api/reservations</code>,{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">GET /api/reservations/my</code>, and{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">DELETE /api/reservations/:id</code>, you will be able to
            reserve titles directly from Book Details and cancel holds here.
          </p>

          <div className="mx-auto mt-6 max-w-xl rounded-xl border border-slate-200 bg-slate-50 p-4 text-left">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div className="text-xs text-slate-600">
                <p className="font-semibold text-slate-800">Real-time availability is live now</p>
                <p className="mt-1">
                  You can already inspect exact available copy counts across every title before visiting the library desk.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 flex justify-center">
            <Link
              to="/student/explore"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              Check Live Book Availability
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </div>
    </StudentSidebarLayout>
  );
};
