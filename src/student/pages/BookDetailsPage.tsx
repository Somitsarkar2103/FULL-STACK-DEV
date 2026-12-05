import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Building2,
  CalendarClock,
  Hash,
  Info,
  Loader2,
  User,
} from 'lucide-react';
import { PublicNavbar } from '../components/PublicNavbar';
import { StudentSidebarLayout } from '../components/StudentSidebarLayout';
import { AvailabilityBadge } from '../components/AvailabilityBadge';
import { BookCoverImage } from '../components/BookCoverImage';
import { fetchBookById } from '../services/studentApi';
import { BackendBook } from '../types/student';

interface BookDetailsPageProps {
  insideStudentPortal?: boolean;
}

export const BookDetailsPage: React.FC<BookDetailsPageProps> = ({
  insideStudentPortal = false,
}) => {
  const { bookId } = useParams<{ bookId: string }>();
  const navigate = useNavigate();
  const [book, setBook] = useState<BackendBook | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!bookId) return;
      setLoading(true);
      setError('');
      try {
        const res = await fetchBookById(bookId);
        if (active) setBook(res);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load book details.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [bookId]);

  const backTarget = insideStudentPortal ? '/student/explore' : '/explore';

  const body = (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => navigate(backTarget)}
        className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-600 hover:text-indigo-700 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Explore Books
      </button>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-14 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
          Loading book record...
        </div>
      ) : error || !book ? (
        <div className="bg-rose-50 rounded-2xl border border-rose-200 p-8 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
          <h2 className="font-display text-lg font-bold text-rose-900">Book Not Found</h2>
          <p className="text-xs sm:text-sm text-rose-700">
            {error || 'The requested book record could not be retrieved.'}
          </p>
          <Link
            to={backTarget}
            className="inline-block px-4 py-2 rounded-xl bg-rose-700 text-white text-xs font-semibold"
          >
            Return to Catalog
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Cover Column */}
          <div className="lg:col-span-4 flex flex-col items-center">
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-6 w-full flex justify-center">
              <BookCoverImage
                coverUrl={book.cover_image_url}
                title={book.title}
                author={book.author}
                publisher={book.publisher}
                category={book.category_name}
                className="w-56 h-80 rounded-xl object-cover shadow-lg border border-slate-200"
              />
            </div>
          </div>

          {/* Details & Live Availability Column */}
          <div className="lg:col-span-8 space-y-6">
            <div>
              <div className="flex flex-wrap items-center gap-2.5 mb-3">
                <span className="px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold">
                  {book.category_name || 'Uncategorized'}
                </span>
                <AvailabilityBadge status={book.status} />
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 leading-tight">
                {book.title}
              </h1>

              <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <User className="w-4 h-4 text-slate-400" />
                  <span className="font-medium text-slate-800">{book.author}</span>
                </span>
                {book.publisher && (
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-slate-400" />
                    <span>{book.publisher}</span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 font-mono text-xs sm:text-sm">
                  <Hash className="w-4 h-4 text-slate-400" />
                  ISBN {book.isbn}
                </span>
              </div>
            </div>

            {/* Description */}
            <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-4 space-y-1.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                Description &amp; Subject Notes
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                {book.description || 'No abstract or catalog description provided for this title.'}
              </p>
            </div>

            {/* Real-Time Copy Availability Counters */}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Real-Time Copy Availability
              </h3>
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-slate-200 p-4 text-center">
                  <div className="text-xs font-semibold text-slate-500">Total Copies</div>
                  <div className="mt-1 font-display text-2xl font-bold text-slate-900">
                    {book.total_copies}
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 text-center">
                  <div className="text-xs font-semibold text-emerald-700">Available Copies</div>
                  <div className="mt-1 font-display text-2xl font-bold text-emerald-700">
                    {book.available_copies}
                  </div>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 text-center">
                  <div className="text-xs font-semibold text-amber-700">Issued Copies</div>
                  <div className="mt-1 font-display text-2xl font-bold text-amber-700">
                    {book.unavailable_copies}
                  </div>
                </div>
              </div>
            </div>

            {/* Reservation Support Notice (Honest Backend Capability Check) */}
            <div className="rounded-xl bg-indigo-50/60 border border-indigo-100 p-4 flex items-start gap-3 text-xs text-indigo-950">
              {book.available_copies > 0 ? (
                <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
              ) : (
                <CalendarClock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-semibold">
                  {book.available_copies > 0
                    ? 'Copies Available at Library Circulation Desk'
                    : 'Currently Unavailable — All Copies Issued'}
                </div>
                <p className="mt-0.5 text-indigo-900/80 leading-relaxed">
                  Online self-service reservations are not enabled on the backend yet (scheduled for Stage 7B). Present your Student ID at the university library circulation desk to borrow available copies.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (insideStudentPortal) {
    return (
      <StudentSidebarLayout
        title="Book Details"
        subtitle="Bibliographic details and live physical copy availability."
      >
        {body}
      </StudentSidebarLayout>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <PublicNavbar />
      <main className="max-w-7xl mx-auto w-full px-4 sm:px-8 py-8">{body}</main>
    </div>
  );
};
