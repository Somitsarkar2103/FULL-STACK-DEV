import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { BackendBook } from '../types/student';
import { AvailabilityBadge } from './AvailabilityBadge';
import { BookCoverImage } from './BookCoverImage';

interface BookCardProps {
  book: BackendBook;
  detailBasePath?: string;
}

export const BookCard: React.FC<BookCardProps> = ({ book, detailBasePath = '/books' }) => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md hover:border-indigo-200 transition p-4 flex flex-col justify-between">
      <div>
        <div className="flex gap-4">
          <BookCoverImage
            coverUrl={book.cover_image_url}
            title={book.title}
            author={book.author}
            publisher={book.publisher}
            category={book.category_name}
            className="w-20 h-28 rounded-xl object-cover border border-slate-200 shadow-xs shrink-0"
          />
          <div className="min-w-0 flex-1">
            <span className="inline-block px-2.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[11px] font-semibold truncate max-w-full">
              {book.category_name || 'Uncategorized'}
            </span>
            <h3 className="mt-1.5 font-display text-sm sm:text-base font-bold text-slate-900 line-clamp-2 leading-snug">
              {book.title}
            </h3>
            <p className="mt-1 text-xs text-slate-500 truncate">{book.author}</p>
            <p className="mt-1 font-mono text-[11px] text-slate-400">ISBN {book.isbn}</p>
          </div>
        </div>
      </div>

      <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
        <AvailabilityBadge
          status={book.status}
          availableCopies={book.available_copies}
          totalCopies={book.total_copies}
        />
        <Link
          to={`${detailBasePath}/${book.id}`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition shrink-0"
        >
          View Details
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
};
