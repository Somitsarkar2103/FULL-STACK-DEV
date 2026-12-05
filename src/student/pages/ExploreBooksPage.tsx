import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Filter,
  Loader2,
  Search,
} from 'lucide-react';
import { PublicNavbar } from '../components/PublicNavbar';
import { StudentSidebarLayout } from '../components/StudentSidebarLayout';
import { BookCard } from '../components/BookCard';
import { fetchCategories, searchBooksApi } from '../services/studentApi';
import { BackendBook, BackendCategory } from '../types/student';

interface ExploreBooksPageProps {
  insideStudentPortal?: boolean;
}

const PAGE_SIZE = 8;

export const ExploreBooksPage: React.FC<ExploreBooksPageProps> = ({
  insideStudentPortal = false,
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchType, setSearchType] = useState<'q' | 'title' | 'author' | 'isbn'>('q');
  const [searchInput, setSearchInput] = useState(() => searchParams.get('q') || '');
  const [selectedCategory, setSelectedCategory] = useState(
    () => searchParams.get('category') || ''
  );
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'title_asc' | 'most_available'>('newest');
  const [page, setPage] = useState(1);

  const [categories, setCategories] = useState<BackendCategory[]>([]);
  const [books, setBooks] = useState<BackendBook[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchCategories()
      .then((res) => {
        if (active) setCategories(res.items);
      })
      .catch(() => {
        // handled cleanly alongside book fetch error
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const loadBooks = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await searchBooksApi({
          q: searchType === 'q' ? searchInput : undefined,
          title: searchType === 'title' ? searchInput : undefined,
          author: searchType === 'author' ? searchInput : undefined,
          isbn: searchType === 'isbn' ? searchInput : undefined,
          category_id: selectedCategory || undefined,
          available_only: availableOnly,
          page,
          page_size: PAGE_SIZE,
        });
        if (!active) return;
        setBooks(res.items);
        setTotal(res.total);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : 'Unable to fetch books from library backend.'
        );
        setBooks([]);
        setTotal(0);
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadBooks();
    return () => {
      active = false;
    };
  }, [searchInput, searchType, selectedCategory, availableOnly, page]);

  const sortedBooks = useMemo(() => {
    const copy = [...books];
    if (sortBy === 'title_asc') {
      copy.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortBy === 'most_available') {
      copy.sort((a, b) => b.available_copies - a.available_copies);
    } else {
      copy.sort((a, b) => b.created_at.localeCompare(a.created_at));
    }
    return copy;
  }, [books, sortBy]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const detailBasePath = insideStudentPortal ? '/student/books' : '/books';

  const content = (
    <div className="space-y-6">
      {/* Search & Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-3">
            <select
              value={searchType}
              onChange={(e) => {
                setSearchType(e.target.value as 'q' | 'title' | 'author' | 'isbn');
                setPage(1);
              }}
              aria-label="Search field"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              <option value="q">All Fields</option>
              <option value="title">Search by Title</option>
              <option value="author">Search by Author</option>
              <option value="isbn">Search by ISBN</option>
            </select>
          </div>

          <div className="lg:col-span-9 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => {
                const val = e.target.value;
                setSearchInput(val);
                setPage(1);
                if (val.trim()) setSearchParams({ q: val.trim() });
                else setSearchParams({});
              }}
              placeholder={
                searchType === 'title'
                  ? 'Enter book title...'
                  : searchType === 'author'
                    ? 'Enter author name...'
                    : searchType === 'isbn'
                      ? 'Enter ISBN-10 or ISBN-13...'
                      : 'Search by title, author, ISBN, or subject...'
              }
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-slate-400" />
              <select
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by category"
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              >
                <option value="">All Academic Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.category_name} ({cat.book_count})
                  </option>
                ))}
              </select>
            </div>

            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => {
                  setAvailableOnly(e.target.checked);
                  setPage(1);
                }}
                className="accent-indigo-600 rounded"
              />
              Available Only
            </label>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-medium">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'newest' | 'title_asc' | 'most_available')
              }
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
            >
              <option value="newest">Newest Added</option>
              <option value="title_asc">Title (A–Z)</option>
              <option value="most_available">Most Copies Available</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results */}
      {error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-5 text-xs sm:text-sm text-rose-800 flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-rose-900">Unable to load library catalog</div>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-14 flex items-center justify-center gap-2.5 text-sm text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
          Searching library inventory...
        </div>
      ) : sortedBooks.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-14 text-center space-y-2">
          <BookOpen className="w-9 h-9 text-slate-300 mx-auto" />
          <h3 className="font-display text-base font-bold text-slate-800">
            No matching books found
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Try clearing your search filters or checking another academic category. Only books verified in the university database are displayed.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sortedBooks.map((book) => (
              <BookCard key={book.id} book={book} detailBasePath={detailBasePath} />
            ))}
          </div>

          {/* Pagination */}
          <div className="bg-white rounded-2xl border border-slate-200/80 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <span>
              Showing <span className="font-semibold text-slate-900">{(page - 1) * PAGE_SIZE + 1}</span>
              –
              <span className="font-semibold text-slate-900">
                {Math.min(page * PAGE_SIZE, total)}
              </span>{' '}
              of <span className="font-semibold text-slate-900">{total}</span> books
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-3 font-semibold text-slate-700">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );

  if (insideStudentPortal) {
    return (
      <StudentSidebarLayout
        title="Explore Books"
        subtitle="Search university textbooks by title, author, ISBN, or category with real-time copy availability."
      >
        {content}
      </StudentSidebarLayout>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <PublicNavbar />
      <main className="max-w-7xl mx-auto w-full px-4 sm:px-8 py-8 space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Explore Library Books</h1>
          <p className="text-sm text-slate-500 mt-1">
            Browse real-time academic holdings and copy availability across all university categories.
          </p>
        </div>
        {content}
      </main>
    </div>
  );
};
