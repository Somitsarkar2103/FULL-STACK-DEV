import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookCheck, Clock, Info } from 'lucide-react';
import { StudentSidebarLayout } from '../components/StudentSidebarLayout';

export const MyBooksPage: React.FC = () => {
  return (
    <StudentSidebarLayout
      title="My Books"
      subtitle="Track your active borrowed titles, issue dates, return deadlines, and borrowing history."
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Currently Borrowed
            </span>
            <p className="mt-2 text-2xl font-bold text-slate-900">0</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Due Within 3 Days
            </span>
            <p className="mt-2 text-2xl font-bold text-slate-900">0</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Returned History
            </span>
            <p className="mt-2 text-2xl font-bold text-slate-900">0</p>
          </div>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <BookCheck className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            Personal Borrowing Sync Pending (Stage 7B)
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
            No fabricated loan records are displayed here. Your live borrowed books, issue dates,
            due dates, and return history will populate automatically once the backend adds the
            student-scoped <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">GET /api/transactions/my</code> endpoint.
          </p>

          <div className="mx-auto mt-6 max-w-xl rounded-xl border border-slate-200 bg-slate-50 p-4 text-left">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <div className="text-xs text-slate-600">
                <p className="font-semibold text-slate-800">How borrowing works right now</p>
                <p className="mt-1">
                  You can inspect real-time physical copy availability in the catalog and request
                  circulation at the library desk, where administrators record issue and return
                  transactions against your Student ID.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/student/explore"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              Browse Available Books
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/student/reservations"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Clock className="h-4 w-4" />
              View Reservations
            </Link>
          </div>
        </section>
      </div>
    </StudentSidebarLayout>
  );
};
