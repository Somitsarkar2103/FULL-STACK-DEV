import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookCheck,
  BookOpen,
  Compass,
  Copy,
  Layers,
  Loader2,
  Search,
  Sparkles,
} from 'lucide-react';
import { PublicNavbar } from '../components/PublicNavbar';
import { BookCard } from '../components/BookCard';
import { fetchLibraryStats, searchBooksApi } from '../services/studentApi';
import { BackendBook, BackendDashboardStats } from '../types/student';

export const LandingPage: React.FC = () => {
  const [heroQuery, setHeroQuery] = useState('');
  const [stats, setStats] = useState<BackendDashboardStats | null>(null);
  const [featuredBooks, setFeaturedBooks] = useState<BackendBook[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setLoadError('');
      try {
        const [statsRes, booksRes] = await Promise.all([
          fetchLibraryStats(),
          searchBooksApi({ page: 1, page_size: 4 }),
        ]);
        if (!active) return;
        setStats(statsRes);
        setFeaturedBooks(booksRes.items);
      } catch (err) {
        if (!active) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Unable to load live library statistics from backend.'
        );
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = heroQuery.trim();
    navigate(q ? `/explore?q=${encodeURIComponent(q)}` : '/explore');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <PublicNavbar />

      {/* Hero Section */}
      <section className="bg-gradient-to-br from-[#091124] via-[#0f1b3d] to-[#312e81] text-white relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-80 h-80 bg-blue-500/15 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-16 sm:py-22 relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/25 border border-indigo-400/30 text-xs font-semibold text-indigo-100">
              <Sparkles className="w-3.5 h-3.5 text-indigo-300" />
              AI-Powered University Library Catalog
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Your Smart Library, One Click Away.
            </h1>

            <p className="text-sm sm:text-base text-indigo-100/85 max-w-2xl leading-relaxed">
              SmartLib AI uses computer vision, optical character recognition, and automated subject classification to keep our university catalog accurate and surface real-time copy availability for every student.
            </p>

            {/* Quick Search Bar */}
            <form onSubmit={handleHeroSearch} className="flex flex-col sm:flex-row gap-3 max-w-xl">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={heroQuery}
                  onChange={(e) => setHeroQuery(e.target.value)}
                  placeholder="Search by title, author, ISBN, or subject..."
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-white text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-semibold shadow-lg transition cursor-pointer shrink-0"
              >
                <Search className="w-4 h-4" />
                Search Books
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/explore"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-[#0f1b3d] hover:bg-indigo-50 text-sm font-semibold shadow-sm transition"
              >
                <Compass className="w-4 h-4 text-indigo-600" />
                Explore Books
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-sm font-semibold transition"
              >
                Create Student Account
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Right Live Stats Summary Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-white/8 border border-white/15 backdrop-blur-md p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-indigo-200">
                  Live Library Snapshot
                </span>
                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 font-semibold">
                  Real-Time DB
                </span>
              </div>

              {loading ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs text-indigo-200">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Loading live inventory statistics...
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-white/10 border border-white/10 p-4">
                    <div className="flex items-center justify-between text-indigo-200 text-xs">
                      <span>Total Books</span>
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <div className="mt-2 font-display text-2xl font-bold">
                      {stats ? stats.total_books : '—'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/10 border border-white/10 p-4">
                    <div className="flex items-center justify-between text-indigo-200 text-xs">
                      <span>Total Copies</span>
                      <Copy className="w-4 h-4" />
                    </div>
                    <div className="mt-2 font-display text-2xl font-bold">
                      {stats ? stats.total_copies : '—'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/10 border border-white/10 p-4">
                    <div className="flex items-center justify-between text-emerald-200 text-xs">
                      <span>Available Now</span>
                      <BookCheck className="w-4 h-4" />
                    </div>
                    <div className="mt-2 font-display text-2xl font-bold text-emerald-300">
                      {stats ? stats.available_copies : '—'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/10 border border-white/10 p-4">
                    <div className="flex items-center justify-between text-indigo-200 text-xs">
                      <span>Categories</span>
                      <Layers className="w-4 h-4" />
                    </div>
                    <div className="mt-2 font-display text-2xl font-bold">
                      {stats ? stats.category_distribution.length : '—'}
                    </div>
                  </div>
                </div>
              )}

              {loadError && (
                <p className="text-[11px] text-amber-200 bg-amber-500/15 border border-amber-400/25 rounded-lg px-3 py-2">
                  {loadError}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Featured Books Section */}
      <section className="max-w-7xl mx-auto w-full px-4 sm:px-8 py-14 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Featured Library Catalog
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Live academic titles synced directly with the central Supabase inventory.
            </p>
          </div>
          <Link
            to="/explore"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-800"
          >
            View All Books
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
            Fetching featured books...
          </div>
        ) : featuredBooks.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
            <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">
              {loadError ? 'Library backend is currently unreachable' : 'No books registered in catalog yet'}
            </p>
            <p className="text-xs text-slate-500">
              {loadError
                ? loadError
                : 'Once library operators scan and register textbooks, they will appear here automatically.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {featuredBooks.map((book) => (
              <BookCard key={book.id} book={book} detailBasePath="/books" />
            ))}
          </div>
        )}
      </section>

      {/* About Library Section */}
      <section id="about-library" className="bg-white border-y border-slate-200/80 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-6">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
              <Sparkles className="w-5 h-5" />
            </div>
            <h3 className="font-display text-base font-bold text-slate-900">
              AI-Indexed Catalog
            </h3>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
              Every book added by library operators is verified with optical character recognition and academic subject classification.
            </p>
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-6">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
              <BookCheck className="w-5 h-5" />
            </div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Real-Time Copy Availability
            </h3>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
              See exact total, available, and issued copy counts before visiting the university library desk.
            </p>
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-6">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mb-3">
              <Search className="w-5 h-5" />
            </div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Fast Academic Discovery
            </h3>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
              Filter holdings across Computer Science, Mathematics, Physics, Chemistry, Engineering, and Data Science &amp; AI.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#091124] text-slate-300 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-indigo-400" />
            <span className="font-display font-bold text-white">SmartLib AI</span>
            <span className="text-slate-500">• University Smart Library Portal</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link to="/explore" className="hover:text-white transition">
              Explore Books
            </Link>
            <Link to="/login" className="hover:text-white transition">
              Student Login
            </Link>
            <Link to="/register" className="hover:text-white transition">
              Student Register
            </Link>
            <Link to="/admin" className="text-indigo-300 hover:text-white transition">
              Operator Admin Console
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
