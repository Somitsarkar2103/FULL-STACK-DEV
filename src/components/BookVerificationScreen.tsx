import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Database,
  Edit3,
  Save,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { CategoryItem, ExtractedBookCandidate } from '../types/library';

export interface VerifiedBookPayload {
  title: string;
  author: string;
  publisher: string;
  isbn: string;
  subject: string;
  category: string;
  coverUrl: string;
  copyCount: number;
  confidenceScore: number;
  wasCorrected: boolean;
  originalPredictedCategory: string;
  ocrLines: string[];
}

interface BookVerificationScreenProps {
  candidate: ExtractedBookCandidate;
  categories: CategoryItem[];
  defaultCopyCount: number;
  onSaveBook: (payload: VerifiedBookPayload) => void;
  onBackToScan: () => void;
}

export const BookVerificationScreen: React.FC<BookVerificationScreenProps> = ({
  candidate,
  categories,
  defaultCopyCount,
  onSaveBook,
  onBackToScan,
}) => {
  const [title, setTitle] = useState(candidate.title);
  const [author, setAuthor] = useState(candidate.author);
  const [publisher, setPublisher] = useState(candidate.publisher);
  const [isbn, setIsbn] = useState(candidate.isbn);
  const [subject, setSubject] = useState(candidate.predictedSubject);
  const [category, setCategory] = useState(
    categories.some((c) => c.name === candidate.predictedCategory)
      ? candidate.predictedCategory
      : categories[0]?.name || 'Computer Science'
  );
  const [copyCount, setCopyCount] = useState(defaultCopyCount);
  const [error, setError] = useState('');

  const wasCorrected =
    title !== candidate.title ||
    author !== candidate.author ||
    publisher !== candidate.publisher ||
    isbn !== candidate.isbn ||
    subject !== candidate.predictedSubject ||
    category !== candidate.predictedCategory;

  const score = candidate.confidenceScore;
  const confidenceLevel =
    score >= 85
      ? 'High Confidence'
      : score >= 60
        ? 'Moderate Confidence'
        : 'Manual Review Required';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !author.trim() || !isbn.trim()) {
      setError('Title, Author, and ISBN are required before saving to the library catalog.');
      return;
    }
    setError('');
    onSaveBook({
      title: title.trim(),
      author: author.trim(),
      publisher: publisher.trim() || 'Academic Press',
      isbn: isbn.trim(),
      subject: subject.trim() || category,
      category,
      coverUrl: candidate.imageUrl,
      copyCount: Math.max(1, Math.min(50, copyCount)),
      confidenceScore: score,
      wasCorrected,
      originalPredictedCategory: candidate.predictedCategory,
      ocrLines: candidate.rawOcrLines,
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Uploaded Cover + Real Confidence Score Card + Catalog Check */}
      <div className="lg:col-span-4 space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Captured Book Cover
            </h3>
            <span className="text-[11px] font-medium text-slate-400 truncate max-w-[140px]">
              {candidate.imageName}
            </span>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-4 flex justify-center">
            <img
              src={candidate.imageUrl}
              alt={title || 'Captured cover'}
              className="h-64 w-auto rounded-lg shadow-md border border-slate-200 object-contain"
            />
          </div>
        </div>

        {/* Confidence Score Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              AI Confidence Score
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                score >= 85
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-700'
              }`}
            >
              {confidenceLevel}
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="font-display text-4xl font-bold text-slate-900">
              {score.toFixed(1)}%
            </span>
            <span className="text-xs text-slate-500">
              {candidate.identificationSource ? `via ${candidate.identificationSource}` : 'OCR + ML score'}
            </span>
          </div>

          <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full rounded-full ${
                score >= 85 ? 'bg-emerald-500' : score >= 60 ? 'bg-amber-500' : 'bg-rose-500'
              }`}
              style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
            />
          </div>

          <div className="pt-2 space-y-2 text-xs">
            {[
              { label: 'Title OCR', val: candidate.fieldConfidence.title },
              { label: 'Author Extraction', val: candidate.fieldConfidence.author },
              { label: 'Publisher Imprint', val: candidate.fieldConfidence.publisher },
              { label: 'ISBN Validation', val: candidate.fieldConfidence.isbn },
              { label: 'Subject Classification', val: candidate.fieldConfidence.classification },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between">
                <span className="text-slate-500">{item.label}</span>
                <span className="font-semibold text-slate-800 tabular-nums">
                  {item.val.toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Post-Identification Catalog Match Card */}
        {candidate.existingCatalogMatch && (
          <div className="bg-emerald-50/70 rounded-2xl border border-emerald-200 p-5 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
              <Database className="w-4 h-4 text-emerald-700" />
              Existing Catalog Match
            </div>
            <p className="text-xs text-emerald-800 leading-relaxed">
              <span className="font-semibold">{candidate.existingCatalogMatch.title}</span> (ISBN{' '}
              {candidate.existingCatalogMatch.isbn}) is already registered with{' '}
              <span className="font-bold">
                {candidate.existingCatalogMatch.available_copies} of{' '}
                {candidate.existingCatalogMatch.total_copies} copies available
              </span>
              .
            </p>
          </div>
        )}
      </div>

      {/* Right: Editable Verification Form */}
      <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-slate-100">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              Operator Verification &amp; Correction
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Confirm Bibliographic Metadata
            </h2>
          </div>

          {wasCorrected ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
              <Edit3 className="w-3.5 h-3.5" />
              Operator Edits Applied
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              Matches AI Extraction
            </span>
          )}
        </div>

        {(candidate.requiresManualVerification || candidate.processingStatus === 'no_text_detected') && (
          <div className="mt-5 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">Manual verification advised</div>
              <p className="mt-0.5 text-amber-800">
                {candidate.processingStatus === 'no_text_detected'
                  ? 'EasyOCR could not read text from the captured image. Enter the textbook details manually or rescan with clearer lighting.'
                  : 'Verify or correct any missing/uncertain OCR fields below before saving.'}
              </p>
            </div>
          </div>
        )}

        {error && (
          <div className="mt-5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Book Title
            </label>
            <input
              type="text"
              value={title}
              placeholder="Enter textbook title"
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Author(s)
              </label>
              <input
                type="text"
                value={author}
                placeholder="Enter author name(s)"
                onChange={(e) => setAuthor(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Publisher
              </label>
              <input
                type="text"
                value={publisher}
                placeholder="Enter publisher"
                onChange={(e) => setPublisher(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                ISBN-13 / ISBN-10
              </label>
              <input
                type="text"
                value={isbn}
                placeholder="e.g., 9780262046305"
                onChange={(e) => setIsbn(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 font-mono text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Initial Copies to Register
              </label>
              <input
                type="number"
                min={1}
                max={50}
                value={copyCount}
                onChange={(e) => setCopyCount(Number(e.target.value) || 1)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
              />
            </div>
          </div>

          {/* Predicted Subject & Category Box */}
          <div className="rounded-2xl bg-indigo-50/50 border border-indigo-100 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                AI Automatic Classification
              </span>
              <span className="text-[11px] font-semibold text-indigo-600">
                Corrections improve future training
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Predicted Academic Subject
                </label>
                <input
                  type="text"
                  value={subject}
                  placeholder="Enter academic subject"
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-indigo-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Predicted Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-indigo-200 bg-white text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                      {cat.name === candidate.predictedCategory ? ' (AI Predicted)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onBackToScan}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Rescan Cover
            </button>

            <button
              type="submit"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#1e3a8a] to-[#4f46e5] hover:from-[#172554] hover:to-[#4338ca] text-white text-sm font-semibold shadow-lg shadow-indigo-600/20 transition cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Save Book to Catalog
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
