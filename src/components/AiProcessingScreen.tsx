import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Cpu,
  Database,
  FileSearch,
  Image as ImageIcon,
  Layers,
  Loader2,
  Lock,
  RefreshCw,
  ScanText,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { DatabaseMatchedBook, ExtractedBookCandidate } from '../types/library';

interface AiProcessingScreenProps {
  phase: 'processing' | 'completed' | 'error';
  imageUrl: string;
  imageName: string;
  candidate: ExtractedBookCandidate | null;
  errorMessage: string | null;
  errorStatus: number | null;
  onCompleteToVerification: () => void;
  onCancelScan: () => void;
  onRetryScan: () => void;
  onBackendSignIn: (email: string, password: string) => Promise<string | null>;
  onConfirmDatabaseMatch: (book: DatabaseMatchedBook) => void;
}

interface PipelineStage {
  id: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PIPELINE_STAGES: PipelineStage[] = [
  {
    id: 'preprocess',
    title: 'Image preprocessing',
    description: 'OpenCV resizing, EXIF orientation, denoising, CLAHE contrast enhancement, and quality check.',
    icon: ImageIcon,
  },
  {
    id: 'regions',
    title: 'Text region detection',
    description: 'Detecting horizontal text blocks and layout geometry on the captured cover image.',
    icon: FileSearch,
  },
  {
    id: 'ocr',
    title: 'OCR text extraction',
    description: 'Extracting real text lines and bounding boxes using EasyOCR.',
    icon: ScanText,
  },
  {
    id: 'identification',
    title: 'Book information identification',
    description: 'Parsing ISBN/title/author/publisher and verifying against Google Books & Open Library APIs.',
    icon: BookOpenCheck,
  },
  {
    id: 'classification',
    title: 'Subject classification',
    description: 'Predicting academic discipline using the trained Scikit-learn TF-IDF classifier.',
    icon: Layers,
  },
  {
    id: 'catalog',
    title: 'Post-OCR database lookup & availability',
    description: 'Matching recognized ISBN/title against library records and calculating Available vs. Issued copies.',
    icon: Database,
  },
];

export const AiProcessingScreen: React.FC<AiProcessingScreenProps> = ({
  phase,
  imageUrl,
  imageName,
  candidate,
  errorMessage,
  errorStatus,
  onCompleteToVerification,
  onCancelScan,
  onRetryScan,
  onBackendSignIn,
  onConfirmDatabaseMatch,
}) => {
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const isProcessing = phase === 'processing';
  const isError = phase === 'error';
  const isNoText = candidate?.processingStatus === 'no_text_detected';
  const needsManual = Boolean(candidate?.requiresManualVerification);
  const dbMatch = candidate?.databaseMatch || null;

  const handleQuickBackendLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    const err = await onBackendSignIn(authEmail, authPassword);
    setAuthLoading(false);
    if (err) {
      setAuthError(err);
    } else {
      onRetryScan();
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Status Banner */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-12 h-12 rounded-2xl text-white flex items-center justify-center shadow-md ${
                isError
                  ? 'bg-rose-600'
                  : isNoText
                    ? 'bg-amber-600'
                    : 'bg-gradient-to-br from-[#1e3a8a] to-[#4f46e5] shadow-indigo-600/20'
              }`}
            >
              {isProcessing ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : isError ? (
                <XCircle className="w-6 h-6" />
              ) : (
                <Cpu className="w-6 h-6" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {isProcessing
                    ? 'Processing Cover Image via FastAPI EasyOCR...'
                    : isError
                      ? 'Book Recognition Request Failed'
                      : isNoText
                        ? 'No Readable Text Detected on Image'
                        : dbMatch?.match_status === 'multiple_matches'
                          ? 'Multiple Similar Titles Found — Confirm Match'
                          : needsManual
                            ? 'Recognition Complete — Manual Verification Advised'
                            : 'Physical Book Identified Successfully'}
                </h2>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                    isProcessing
                      ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                      : isError
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : isNoText || needsManual || dbMatch?.match_status === 'multiple_matches'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  }`}
                >
                  {isProcessing
                    ? 'Running Real OCR & ML Pipeline'
                    : isError
                      ? errorStatus === 0
                        ? 'Backend Unavailable'
                        : `HTTP ${errorStatus || 'Error'}`
                      : candidate?.processingStatus || 'Completed'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Uploaded image: <span className="font-medium text-slate-700">{imageName}</span>
                {candidate ? ` • ${candidate.processingTimeMs} ms` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onCancelScan}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              {candidate?.qualityMetrics?.is_acceptable_quality === false || isNoText
                ? 'Retake Capture'
                : 'Back to Scanner'}
            </button>
            {isError && (
              <button
                type="button"
                onClick={onRetryScan}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retry Scan
              </button>
            )}
            {!isProcessing && !isError && candidate && (
              <button
                type="button"
                onClick={onCompleteToVerification}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#1e3a8a] to-[#4f46e5] hover:from-[#172554] hover:to-[#4338ca] text-white text-xs sm:text-sm font-semibold shadow-md shadow-indigo-600/20 transition cursor-pointer"
              >
                {isNoText ? 'Enter Metadata Manually' : 'Review & Verify Book'}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Error / Backend Unavailable / Auth Prompt */}
        {isError && errorMessage && (
          <div className="mt-5 rounded-xl bg-rose-50 border border-rose-200 p-4 text-xs text-rose-800 space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-rose-900">
                  {errorStatus === 0
                    ? 'Backend Unavailable'
                    : errorStatus === 400 || errorStatus === 413
                      ? 'Image Upload Failed'
                      : 'Backend Processing Error'}
                </div>
                <p className="mt-0.5">{errorMessage}</p>
              </div>
            </div>

            {errorStatus === 401 && (
              <form
                onSubmit={handleQuickBackendLogin}
                className="mt-3 pt-3 border-t border-rose-200/80 grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end"
              >
                <div>
                  <label className="block text-[11px] font-semibold text-rose-900 mb-1">
                    Admin Email (Backend JWT)
                  </label>
                  <input
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="admin@university.edu"
                    className="w-full px-3 py-2 rounded-lg border border-rose-300 bg-white text-slate-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-rose-900 mb-1">
                    Admin Password
                  </label>
                  <input
                    type="password"
                    required
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="Password"
                    className="w-full px-3 py-2 rounded-lg border border-rose-300 bg-white text-slate-900 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  {authLoading ? 'Signing in...' : 'Authenticate & Retry'}
                </button>
                {authError && (
                  <div className="sm:col-span-3 text-[11px] font-semibold text-rose-900">
                    {authError}
                  </div>
                )}
              </form>
            )}
          </div>
        )}

        {/* Pipeline Warnings */}
        {!isProcessing && candidate?.warnings && candidate.warnings.length > 0 && (
          <div className="mt-5 rounded-xl bg-amber-50 border border-amber-200 p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              Pipeline Notices
            </div>
            <ul className="list-disc list-inside text-xs text-amber-800 space-y-1">
              {candidate.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Main Split: Real Pipeline Stages + Real Extracted Metadata & Availability */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: 6-Stage Pipeline Status */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
          <h3 className="font-display text-base font-bold text-slate-900 mb-5 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            Real-Time AI Recognition Pipeline
          </h3>

          <div className="space-y-3">
            {PIPELINE_STAGES.map((stage, idx) => {
              const Icon = stage.icon;
              let stageState: 'running' | 'done' | 'warning' | 'failed' = 'running';

              if (isError) {
                stageState = 'failed';
              } else if (!isProcessing && candidate) {
                if (isNoText && idx >= 2) {
                  stageState = idx === 2 ? 'warning' : 'failed';
                } else if (stage.id === 'classification' && !candidate.classifierTrained) {
                  stageState = 'warning';
                } else if (
                  stage.id === 'catalog' &&
                  (dbMatch?.match_status === 'multiple_matches' ||
                    dbMatch?.match_status === 'database_unavailable')
                ) {
                  stageState = 'warning';
                } else {
                  stageState = 'done';
                }
              }

              let detailLine = stage.description;
              if (!isProcessing && candidate) {
                if (stage.id === 'preprocess' && candidate.qualityMetrics) {
                  detailLine = `Blur: ${candidate.qualityMetrics.blur_score ?? 'N/A'} • Brightness: ${candidate.qualityMetrics.brightness ?? 'N/A'} • Contrast: ${candidate.qualityMetrics.contrast ?? 'N/A'}${candidate.qualityMetrics.cover_crop_applied ? ' • Cover cropped' : ''}`;
                } else if (stage.id === 'regions') {
                  detailLine = `Detected ${candidate.detectedTextRegionsCount ?? 0} candidate text region(s).`;
                } else if (stage.id === 'ocr') {
                  detailLine =
                    candidate.rawOcrLines.length > 0
                      ? `Extracted ${candidate.rawOcrLines.length} text line(s)${candidate.qualityMetrics?.applied_rotation_deg ? ` (auto-rotated ${candidate.qualityMetrics.applied_rotation_deg}°)` : ''}.`
                      : 'EasyOCR found 0 readable text lines in this image.';
                } else if (stage.id === 'identification') {
                  detailLine = `Source: ${candidate.identificationSource || 'ocr_only'} • Match certainty: ${candidate.matchCertainty || 'unmatched'}`;
                } else if (stage.id === 'classification') {
                  detailLine = candidate.classifierTrained
                    ? `Predicted: ${candidate.predictedCategory || 'Unknown'} (${candidate.fieldConfidence.classification.toFixed(1)}%)`
                    : 'Subject classification model is not trained on backend.';
                } else if (stage.id === 'catalog') {
                  if (dbMatch?.match_status === 'matched' && dbMatch.matched_book) {
                    detailLine = `Matched "${dbMatch.matched_book.title}" — ${dbMatch.matched_book.available_copies} available, ${dbMatch.matched_book.issued_copies} issued (${dbMatch.matched_book.status}).`;
                  } else if (dbMatch?.match_status === 'multiple_matches') {
                    detailLine = dbMatch.message;
                  } else if (dbMatch?.match_status === 'database_unavailable') {
                    detailLine = dbMatch.message;
                  } else {
                    detailLine = 'Book not found in library database (checked strictly after OCR).';
                  }
                }
              }

              return (
                <div
                  key={stage.id}
                  className={`rounded-xl border p-4 transition flex items-start gap-3.5 ${
                    stageState === 'done'
                      ? 'border-emerald-200/80 bg-emerald-50/40'
                      : stageState === 'running'
                        ? 'border-indigo-300 bg-indigo-50/60'
                        : stageState === 'warning'
                          ? 'border-amber-200 bg-amber-50/50'
                          : 'border-rose-200 bg-rose-50/40'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      stageState === 'done'
                        ? 'bg-emerald-100 text-emerald-700'
                        : stageState === 'running'
                          ? 'bg-indigo-600 text-white'
                          : stageState === 'warning'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {stageState === 'done' ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : stageState === 'running' ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : stageState === 'warning' ? (
                      <AlertTriangle className="w-5 h-5" />
                    ) : (
                      <Icon className="w-5 h-5" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {idx + 1}. {stage.title}
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                          stageState === 'done'
                            ? 'bg-emerald-100 text-emerald-700'
                            : stageState === 'running'
                              ? 'bg-indigo-100 text-indigo-700'
                              : stageState === 'warning'
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {stageState === 'done'
                          ? 'Completed'
                          : stageState === 'running'
                            ? 'Executing...'
                            : stageState === 'warning'
                              ? 'Attention'
                              : 'Stopped'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">{detailLine}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Uploaded Image + Real EasyOCR Output + Identified Physical Book + Availability */}
        <div className="lg:col-span-5 space-y-5">
          {/* Cover + Real OCR Lines */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <div className="flex items-center gap-4">
              <div className="relative w-24 h-32 rounded-xl overflow-hidden border border-slate-200 shadow-sm shrink-0 bg-slate-900">
                <img src={imageUrl} alt="Captured book cover" className="w-full h-full object-cover" />
                {isProcessing && (
                  <div className="absolute inset-x-0 h-0.5 bg-indigo-400 shadow-[0_0_8px_#818cf8] animate-scan-beam" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                  EasyOCR Extracted Text
                </div>
                <div className="mt-2 rounded-xl bg-slate-900 text-indigo-100 p-3 font-mono text-[11px] space-y-1 max-h-32 overflow-y-auto">
                  {isProcessing ? (
                    <div className="text-slate-400">Running EasyOCR on uploaded image...</div>
                  ) : isError ? (
                    <div className="text-rose-300">OCR request failed. See error message above.</div>
                  ) : candidate && candidate.rawOcrLines.length > 0 ? (
                    candidate.rawOcrLines.map((line, i) => (
                      <div key={i} className="break-words">
                        &gt; {line}
                      </div>
                    ))
                  ) : (
                    <div className="text-amber-300">No text detected in image.</div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Identified Physical Textbook */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                Identified Physical Textbook
              </h3>
              {candidate && (
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold">
                  {candidate.confidenceScore.toFixed(1)}% Match Confidence
                </span>
              )}
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  OCR / Identified Title
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-900">
                  {isProcessing
                    ? 'Extracting...'
                    : candidate?.title || 'Not detected (enter manually on verification)'}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Author(s)
                  </div>
                  <div className="mt-1 font-semibold text-slate-800 break-words">
                    {isProcessing ? 'Extracting...' : candidate?.author || 'Not detected'}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Publisher
                  </div>
                  <div className="mt-1 font-semibold text-slate-800 break-words">
                    {isProcessing ? 'Extracting...' : candidate?.publisher || 'Not detected'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    ISBN
                  </div>
                  <div className="mt-1 font-mono font-semibold text-slate-800">
                    {isProcessing ? 'Scanning...' : candidate?.isbn || 'Not detected'}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-100">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-500">
                    Predicted Category
                  </div>
                  <div className="mt-1 font-semibold text-indigo-900">
                    {isProcessing
                      ? 'Classifying...'
                      : candidate?.predictedCategory || 'Not classified'}
                  </div>
                </div>
              </div>
            </div>

            {/* Post-OCR Supabase Database Match & Availability Display */}
            {!isProcessing && candidate && (
              <div className="space-y-3">
                {dbMatch?.match_status === 'matched' && dbMatch.matched_book ? (
                  <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-emerald-900 flex items-center gap-1.5">
                        <Database className="w-4 h-4 text-emerald-700" />
                        Database Record Matched ({Math.round(dbMatch.matched_book.match_score * 100)}%)
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          dbMatch.matched_book.status === 'Available'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-rose-600 text-white'
                        }`}
                      >
                        {dbMatch.matched_book.status}
                      </span>
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900">{dbMatch.matched_book.title}</div>
                      <div className="text-slate-600">
                        {dbMatch.matched_book.author} • ISBN {dbMatch.matched_book.isbn}
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                      <div className="rounded-lg bg-white border border-emerald-200 p-2">
                        <div className="text-[10px] text-slate-500 uppercase font-semibold">Total</div>
                        <div className="text-sm font-bold text-slate-900">
                          {dbMatch.matched_book.total_copies}
                        </div>
                      </div>
                      <div className="rounded-lg bg-white border border-emerald-200 p-2">
                        <div className="text-[10px] text-emerald-700 uppercase font-semibold">Available</div>
                        <div className="text-sm font-bold text-emerald-700">
                          {dbMatch.matched_book.available_copies}
                        </div>
                      </div>
                      <div className="rounded-lg bg-white border border-emerald-200 p-2">
                        <div className="text-[10px] text-amber-700 uppercase font-semibold">Issued</div>
                        <div className="text-sm font-bold text-amber-700">
                          {dbMatch.matched_book.issued_copies}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : dbMatch?.match_status === 'multiple_matches' &&
                  dbMatch.candidate_matches.length > 0 ? (
                  <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200 space-y-3 text-xs">
                    <div className="font-bold text-amber-900 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                      Multiple Possible Matches — Confirm Book
                    </div>
                    <div className="space-y-2">
                      {dbMatch.candidate_matches.map((match) => (
                        <div
                          key={match.book_id}
                          className="rounded-lg bg-white border border-amber-200 p-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">{match.title}</div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {match.author} • {Math.round(match.match_score * 100)}% match •{' '}
                              <span
                                className={
                                  match.available_copies > 0
                                    ? 'text-emerald-700 font-semibold'
                                    : 'text-rose-700 font-semibold'
                                }
                              >
                                {match.available_copies}/{match.total_copies} Available ({match.status})
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onConfirmDatabaseMatch(match)}
                            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                          >
                            Confirm
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                    <div className="font-semibold">
                      {dbMatch?.match_status === 'database_unavailable'
                        ? 'Database Unavailable for Availability Lookup'
                        : 'Book Not Found in Library Database'}
                    </div>
                    <p className="mt-1 text-slate-500">
                      {dbMatch?.message ||
                        'Recognized physical book was not found in Supabase. Proceed to Verification to register it.'}
                    </p>
                  </div>
                )}
              </div>
            )}

            {!isProcessing && !isError && candidate && (
              <button
                type="button"
                onClick={onCompleteToVerification}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Proceed to Book Verification
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
