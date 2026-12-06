import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookCheck,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  Compass,
  Layers,
  Loader2,
} from 'lucide-react';
import { StudentSidebarLayout } from '../components/StudentSidebarLayout';
import { BookCard } from '../components/BookCard';
import { useStudentAuth } from '../context/StudentAuthContext';
import { fetchCategories, fetchLibraryStats, searchBooksApi } from '../services/studentApi';
import { BackendBook, BackendCategory, BackendDashboardStats } from '../types/student';

export const StudentDashboardPage: React.FC = () => {
  const { user } = useStudentAuth();
  const [stats, setStats] = useState<BackendDashboardStats | null>(null);
  const [recommendedBooks, setRecommendedBooks] = useState<BackendBook[]>([]);
  const [categories, setCategories] = useState<BackendCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadDashboard = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const [statsRes, booksRes, catsRes] = await Promise.all([
          fetchLibraryStats(),
          searchBooksApi({ page: 1, page_size: 4 }),
          fetchCategories(),
        ]);
        if (!active) return;
        setStats(statsRes);
        setRecommendedBooks(booksRes.items);
        setCategories(catsRes.items.slice(0, 6));
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load library overview.');
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  return (
    <StudentSidebarLayout
      title={`Welcome back, ${user?.name || 'Student'}`}
      subtitle="Monitor live catalog availability and manage your student library workspace."
    >
      <div className="space-y-6">
        {/* Student Identity Banner */}
        <section className="rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 p-6 text-white shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur-sm">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verified Student Account
              </div>
              <h2 className="mt-3 text-xl font-bold tracking-tight sm:text-2xl">
                {user?.name || 'Student Member'}
              </h2>
              <p className="mt-1 text-sm text-indigo-100">
                Student ID: <span className="font-semibold text-white">{user?.student_id || 'Assigned'}</span> · {user?.email}
              </p>
            </div>
            <Link
              to="/student/explore"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 shadow-sm transition hover:bg-indigo-50"
            >
              <Compass className="h-4 w-4" />
              Explore Catalog
            </Link>
          </div>
        </section>

        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Summary Metrics Grid */}
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Borrowed Books
              </span>
              <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
                <BookCheck className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-900">0</p>
            <p className="mt-1 text-xs text-slate-500">
              Pending Stage 7B student loan sync API
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Active Reservations
              </span>
              <div className="rounded-lg bg-amber-50 p-2 text-amber-600">
                <CalendarClock className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-900">0</p>
            <p className="mt-1 text-xs text-slate-500">
              Pending Stage 7B reservation queue API
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Due Soon
              </span>
              <div className="rounded-lg bg-slate-100 p-2 text-slate-600">
                <Clock className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-900">0</p>
            <p className="mt-1 text-xs text-slate-500">
              No upcoming return deadlines
            </p>
          </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Live Catalog Inventory
                </span>
                <div className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
                  <BookOpen className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900">
                {isLoading ? '—' : stats?.available_copies ?? 0}
                <span className="ml-1.5 text-xs font-medium text-slate-500">available</span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {isLoading
                  ? 'Loading...'
                  : `${stats?.total_books ?? 0} titles · ${stats?.total_copies ?? 0} copies (${stats?.unavailable_copies ?? 0} issued)`}
              </p>
            </div>
        </section>

        {/* Live Library Catalog Overview (Single Source of Truth with Admin) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Live Library Inventory</h3>
              <p className="text-xs text-slate-500">
                Synchronized directly with Supabase catalog and copy availability
              </p>
            </div>
            <Link
              to="/student/explore"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Browse Catalog →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-slate-50 px-4 py-3 border border-slate-100">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Total Titles
              </p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {isLoading ? '—' : stats?.total_books ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 px-4 py-3 border border-slate-100">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Total Copies
              </p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {isLoading ? '—' : stats?.total_copies ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-emerald-50/70 px-4 py-3 border border-emerald-100">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                Available Copies
              </p>
              <p className="mt-1 text-xl font-bold text-emerald-800">
                {isLoading ? '—' : stats?.available_copies ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-amber-50/70 px-4 py-3 border border-amber-100">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
                Unavailable / Issued
              </p>
              <p className="mt-1 text-xl font-bold text-amber-800">
                {isLoading ? '—' : stats?.unavailable_copies ?? 0}
              </p>
            </div>
          </div>
        </section>

        {/* Live Categories & Student Workspace Notice */}
        <div className="grid gap-6 lg:grid-cols-3">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Recent Library Catalog</h3>
                <p className="text-xs text-slate-500">
                  Live Supabase inventory records synced directly with the Admin catalog
                </p>
              </div>
              <Link
                to="/student/explore"
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {isLoading ? (
              <div className="flex items-center justify-center py-12 text-sm text-slate-500">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600" />
                Loading live library catalog...
              </div>
            ) : recommendedBooks.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
                <p className="text-sm font-medium text-slate-700">
                  No books registered in the catalog yet.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Books added or scanned by the library administrator in Supabase will appear here automatically.
                </p>
              </div>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {recommendedBooks.map((book) => (
                  <BookCard key={book.id} book={book} detailBasePath="/student/books" />
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-indigo-600" />
                <h3 className="text-base font-semibold text-slate-900">Browse by Category</h3>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Jump directly into filtered catalog sections
              </p>

              {isLoading ? (
                <div className="py-6 text-xs text-slate-500">Loading categories...</div>
              ) : categories.length === 0 ? (
                <p className="mt-4 text-xs text-slate-500">No categories configured yet.</p>
              ) : (
                <div className="mt-4 space-y-2">
                  {categories.map((cat) => (
                    <Link
                      key={cat.id}
                      to={`/student/explore?category=${encodeURIComponent(cat.id)}`}
                      className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-sm transition hover:border-indigo-200 hover:bg-indigo-50/50"
                    >
                      <span className="font-medium text-slate-800">{cat.category_name}</span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
                        {cat.available_copies}/{cat.total_copies} avail
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-5">
              <h4 className="text-sm font-semibold text-amber-900">
                Borrowing & Reservation Sync (Stage 7B)
              </h4>
              <p className="mt-1.5 text-xs leading-relaxed text-amber-800">
                Live catalog search, real-time copy availability, and student authentication are active.
                Personal borrowing history, return due dates, and online reservations require Stage 7B
                student transaction endpoints (`GET /api/transactions/my` and `/api/reservations`).
              </p>
            </div>
          </section>
        </div>
      </div>
    </StudentSidebarLayout>
  );
};
