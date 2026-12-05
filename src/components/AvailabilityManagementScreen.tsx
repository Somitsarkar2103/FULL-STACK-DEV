import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Filter,
  Plus,
  Search,
} from 'lucide-react';
import { Book, CategoryItem, CopyStatus } from '../types/library';

interface AvailabilityManagementScreenProps {
  books: Book[];
  categories: CategoryItem[];
  onToggleCopyStatus: (bookId: string, copyId: string, nextStatus: CopyStatus) => void;
  onAddCopy: (bookId: string) => void;
}

export const AvailabilityManagementScreen: React.FC<AvailabilityManagementScreenProps> = ({
  books,
  categories,
  onToggleCopyStatus,
  onAddCopy,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [availabilityFilter, setAvailabilityFilter] = useState<'ALL' | 'HAS_AVAILABLE' | 'ALL_ISSUED'>('ALL');

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books.filter((book) => {
      const matchesSearch =
        !q ||
        book.title.toLowerCase().includes(q) ||
        book.author.toLowerCase().includes(q) ||
        book.isbn.toLowerCase().includes(q) ||
        book.copies.some((c) => c.accessionNumber.toLowerCase().includes(q));
      const matchesCategory = categoryFilter === 'ALL' || book.category === categoryFilter;
      const availableCount = book.copies.filter((c) => c.status === 'Available').length;
      const matchesAvail =
        availabilityFilter === 'ALL' ||
        (availabilityFilter === 'HAS_AVAILABLE' && availableCount > 0) ||
        (availabilityFilter === 'ALL_ISSUED' && availableCount === 0);
      return matchesSearch && matchesCategory && matchesAvail;
    });
  }, [books, searchQuery, categoryFilter, availabilityFilter]);

  const summary = useMemo(() => {
    const totalCopies = books.reduce((s, b) => s + b.copies.length, 0);
    const availableCopies = books.reduce(
      (s, b) => s + b.copies.filter((c) => c.status === 'Available').length,
      0
    );
    return {
      totalCopies,
      availableCopies,
      issuedCopies: totalCopies - availableCopies,
    };
  }, [books]);

  return (
    <div className="space-y-5">
      {/* Top Copy Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Registered Copies
            </div>
            <div className="font-display text-2xl font-bold text-slate-900 mt-1">
              {summary.totalCopies}
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
            {books.length} Titles
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-200/80 p-4 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
              Available for Issue
            </div>
            <div className="font-display text-2xl font-bold text-emerald-700 mt-1">
              {summary.availableCopies}
            </div>
          </div>
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Ready
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-amber-200/80 p-4 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-amber-700 uppercase tracking-wider">
              Currently Issued
            </div>
            <div className="font-display text-2xl font-bold text-amber-700 mt-1">
              {summary.issuedCopies}
            </div>
          </div>
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold">
            <Clock className="w-3.5 h-3.5" />
            Checked Out
          </span>
        </div>
      </div>

      {/* Search & Filtering Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs flex flex-col lg:flex-row lg:items-center gap-3.5 justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, ISBN, or copy accession ID..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600 transition"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              <option value="ALL">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <select
            value={availabilityFilter}
            onChange={(e) =>
              setAvailabilityFilter(e.target.value as 'ALL' | 'HAS_AVAILABLE' | 'ALL_ISSUED')
            }
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          >
            <option value="ALL">All Availability States</option>
            <option value="HAS_AVAILABLE">Has Available Copies</option>
            <option value="ALL_ISSUED">All Copies Issued</option>
          </select>
        </div>
      </div>

      {/* Book & Individual Copy Roster */}
      <div className="space-y-4">
        {filteredBooks.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center text-sm text-slate-500">
            No registered books match your filter criteria.
          </div>
        ) : (
          filteredBooks.map((book) => {
            const total = book.copies.length;
            const available = book.copies.filter((c) => c.status === 'Available').length;
            const issued = total - available;

            return (
              <div
                key={book.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:border-indigo-200/80 transition"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-4 min-w-0">
                    <img
                      src={book.coverUrl}
                      alt={book.title}
                      className="w-12 h-16 rounded-lg object-cover border border-slate-200 shrink-0 shadow-2xs"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-display text-base font-bold text-slate-900 truncate">
                          {book.title}
                        </h3>
                        <span className="px-2.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[11px] font-semibold">
                          {book.category}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {book.author} • <span className="font-mono">ISBN {book.isbn}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <div className="px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700">
                      Total Copies: <span className="text-slate-900">{total}</span>
                    </div>
                    <div
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                        available > 0
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                          : 'bg-rose-50 text-rose-700 border border-rose-200/80'
                      }`}
                    >
                      Available: {available} • Issued: {issued}
                    </div>
                    <button
                      type="button"
                      onClick={() => onAddCopy(book.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Copy
                    </button>
                  </div>
                </div>

                {/* Individual Copy Controls */}
                <div className="mt-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
                    Individual Copy Status (Click to toggle Available / Issued)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
                    {book.copies.map((copy, idx) => {
                      const isAvailable = copy.status === 'Available';
                      return (
                        <div
                          key={copy.id}
                          className={`rounded-xl border p-3 flex items-center justify-between gap-2 transition ${
                            isAvailable
                              ? 'border-emerald-200/80 bg-emerald-50/40'
                              : 'border-amber-200/80 bg-amber-50/40'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  isAvailable ? 'bg-emerald-500' : 'bg-amber-500'
                                }`}
                              />
                              <span className="text-xs font-bold text-slate-900">
                                Copy #{idx + 1}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 mt-0.5 truncate">
                              {copy.accessionNumber}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              onToggleCopyStatus(
                                book.id,
                                copy.id,
                                isAvailable ? 'Issued' : 'Available'
                              )
                            }
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition cursor-pointer shrink-0 ${
                              isAvailable
                                ? 'bg-emerald-600 hover:bg-amber-600 text-white'
                                : 'bg-amber-600 hover:bg-emerald-600 text-white'
                            }`}
                            title={
                              isAvailable
                                ? 'Click to mark copy as Issued'
                                : 'Click to mark copy as Available'
                            }
                          >
                            {isAvailable ? 'Available' : 'Issued'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
