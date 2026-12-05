import React from 'react';
import {
  ArrowUpRight,
  BookCheck,
  BookOpen,
  BookX,
  Camera,
  CheckCircle2,
  Copy,
  Layers,
  ScanLine,
  Sparkles,
} from 'lucide-react';
import { Book, CategoryItem, ScreenId } from '../types/library';

interface DashboardScreenProps {
  books: Book[];
  categories: CategoryItem[];
  onNavigate: (screen: ScreenId) => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  books,
  categories,
  onNavigate,
}) => {
  const totalBooks = books.length;
  const totalCopies = books.reduce((sum, b) => sum + b.copies.length, 0);
  const availableCopies = books.reduce(
    (sum, b) => sum + b.copies.filter((c) => c.status === 'Available').length,
    0
  );
  const unavailableCopies = totalCopies - availableCopies;
  const availabilityRate = totalCopies > 0 ? Math.round((availableCopies / totalCopies) * 100) : 0;

  const recentlyAdded = [...books]
    .sort((a, b) => b.addedAt.localeCompare(a.addedAt))
    .slice(0, 4);

  const recentlyScanned = [...books]
    .filter((b) => b.lastScannedAt)
    .sort((a, b) => (b.lastScannedAt || '').localeCompare(a.lastScannedAt || ''))
    .slice(0, 4);

  const categoryStats = categories
    .map((cat) => {
      const catBooks = books.filter((b) => b.category === cat.name);
      const copyCount = catBooks.reduce((s, b) => s + b.copies.length, 0);
      return {
        ...cat,
        bookCount: catBooks.length,
        copyCount,
      };
    })
    .sort((a, b) => b.copyCount - a.copyCount || b.bookCount - a.bookCount);

  const maxCategoryCopies = Math.max(...categoryStats.map((c) => c.copyCount), 1);

  return (
    <div className="space-y-6">
      {/* Hero Action Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0f1b3d] via-[#1b2e6b] to-[#4338ca] text-white p-6 sm:p-7 shadow-lg shadow-indigo-950/15 flex flex-col md:flex-row md:items-center md:justify-between gap-5 relative overflow-hidden">
        <div className="absolute right-0 top-0 w-72 h-72 bg-indigo-400/15 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 max-w-xl">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-indigo-100 mb-3">
            <Sparkles className="w-3.5 h-3.5 text-indigo-300" />
            AI Book Identification &amp; Classification
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
            Catalog new university holdings in seconds
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-indigo-100/85 leading-relaxed">
            Scan a book cover or upload an image to automatically extract Title, Author, Publisher, ISBN, and academic subject classification.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('scan')}
            className="inline-flex items-center gap-2.5 px-5 py-3 rounded-xl bg-white text-[#0f1b3d] hover:bg-indigo-50 font-semibold text-sm shadow-lg transition cursor-pointer"
          >
            <Camera className="w-4 h-4 text-indigo-600" />
            Scan New Book
          </button>
          <button
            type="button"
            onClick={() => onNavigate('availability')}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 text-white font-semibold text-sm transition cursor-pointer"
          >
            Manage Copies
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Books
            </span>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 font-display text-3xl font-bold text-slate-900">{totalBooks}</div>
          <p className="mt-1 text-xs text-slate-500">
            Across {categories.length} academic disciplines
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Copies
            </span>
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <Copy className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 font-display text-3xl font-bold text-slate-900">{totalCopies}</div>
          <p className="mt-1 text-xs text-slate-500">
            Registered physical &amp; reference volumes
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Available Copies
            </span>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <BookCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 font-display text-3xl font-bold text-emerald-700">
            {availableCopies}
          </div>
          <p className="mt-1 text-xs text-emerald-600 font-medium">
            {availabilityRate}% of catalog ready for circulation
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Unavailable Copies
            </span>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <BookX className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 font-display text-3xl font-bold text-slate-900">
            {unavailableCopies}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Currently issued to students &amp; faculty
          </p>
        </div>
      </div>

      {/* Category Distribution Chart + Recently Scanned Books */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Category Distribution Chart */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-indigo-600" />
                  Category Distribution
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Copy volume and unique titles per academic category
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('categories')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                Manage Categories →
              </button>
            </div>

            <div className="space-y-3.5">
              {categoryStats.map((cat) => {
                const widthPct = Math.round((cat.copyCount / maxCategoryCopies) * 100);
                return (
                  <div key={cat.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 font-medium text-slate-800">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span>{cat.name}</span>
                        <span className="text-[11px] font-normal text-slate-400">
                          ({cat.bookCount} {cat.bookCount === 1 ? 'title' : 'titles'})
                        </span>
                      </div>
                      <span className="font-semibold text-slate-700 tabular-nums">
                        {cat.copyCount} copies
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(widthPct, cat.copyCount > 0 ? 6 : 0)}%`,
                          background: `linear-gradient(90deg, ${cat.color}, #6366f1)`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>Auto-classified via SmartLib Academic Taxonomy</span>
            <span className="font-semibold text-slate-700">
              {totalCopies} Total Indexed Copies
            </span>
          </div>
        </div>

        {/* Recently Scanned Books */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
                <ScanLine className="w-4 h-4 text-indigo-600" />
                Recently Scanned Books
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Latest OCR cover recognitions &amp; confidence
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
            >
              View History →
            </button>
          </div>

          <div className="space-y-3 flex-1">
            {recentlyScanned.map((book) => (
              <div
                key={book.id}
                className="flex items-center gap-3.5 p-3 rounded-xl border border-slate-100 bg-slate-50/70 hover:bg-indigo-50/40 hover:border-indigo-100 transition"
              >
                <img
                  src={book.coverUrl}
                  alt={book.title}
                  className="w-11 h-15 rounded-lg object-cover shadow-xs shrink-0 border border-slate-200"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-900 truncate">{book.title}</div>
                  <div className="text-xs text-slate-500 truncate">{book.author}</div>
                  <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[11px] font-semibold">
                      {book.category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                      <CheckCircle2 className="w-3 h-3" />
                      {book.confidenceScore ? `${book.confidenceScore.toFixed(1)}%` : '96.0%'}
                    </span>
                  </div>
                </div>
                <div className="text-[11px] text-slate-400 text-right shrink-0 hidden sm:block">
                  {book.lastScannedAt?.split(' ')[1] || 'Verified'}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recently Added Books */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Recently Added Books
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Newest verified academic titles registered in the library database
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('collection')}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
          >
            Browse Full Collection →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {recentlyAdded.map((book) => {
            const avail = book.copies.filter((c) => c.status === 'Available').length;
            return (
              <div
                key={book.id}
                className="rounded-xl border border-slate-200/80 p-3.5 hover:border-indigo-200 hover:shadow-md transition bg-white flex gap-3.5"
              >
                <img
                  src={book.coverUrl}
                  alt={book.title}
                  className="w-14 h-20 rounded-lg object-cover shadow-xs shrink-0 border border-slate-200"
                />
                <div className="min-w-0 flex-1 flex flex-col justify-between">
                  <div>
                    <span className="inline-block text-[10px] font-semibold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">
                      {book.category}
                    </span>
                    <h4 className="mt-1.5 text-sm font-semibold text-slate-900 line-clamp-2 leading-snug">
                      {book.title}
                    </h4>
                    <p className="mt-0.5 text-xs text-slate-500 truncate">{book.author}</p>
                  </div>
                  <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">ISBN {book.isbn.slice(-6)}</span>
                    <span
                      className={`font-semibold ${
                        avail > 0 ? 'text-emerald-600' : 'text-amber-600'
                      }`}
                    >
                      {avail}/{book.copies.length} Avail.
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
