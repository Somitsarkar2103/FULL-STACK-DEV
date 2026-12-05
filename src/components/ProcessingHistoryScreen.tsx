import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Edit3, History, Search, Sparkles } from 'lucide-react';
import { ProcessingRecord } from '../types/library';

interface ProcessingHistoryScreenProps {
  records: ProcessingRecord[];
}

export const ProcessingHistoryScreen: React.FC<ProcessingHistoryScreenProps> = ({ records }) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Verified' | 'Corrected & Saved'>('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((rec) => {
      const matchesSearch =
        !q ||
        rec.detectedTitle.toLowerCase().includes(q) ||
        rec.isbn.toLowerCase().includes(q) ||
        rec.predictedCategory.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'ALL' || rec.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [records, search, statusFilter]);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search processed titles, ISBN, or category..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'ALL' | 'Verified' | 'Corrected & Saved')
          }
          className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
        >
          <option value="ALL">All Verification Outcomes</option>
          <option value="Verified">Verified (Auto Match)</option>
          <option value="Corrected & Saved">Corrected &amp; Saved</option>
        </select>
      </div>

      {/* History List */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
            <History className="w-4 h-4 text-indigo-600" />
            AI Identification &amp; OCR Log ({filtered.length})
          </h3>
          <span className="text-xs text-slate-400">Sorted by most recent scan</span>
        </div>

        <div className="divide-y divide-slate-100">
          {filtered.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              No processing records match your search.
            </div>
          ) : (
            filtered.map((rec) => (
              <div
                key={rec.id}
                className="p-5 hover:bg-slate-50/70 transition flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-4 min-w-0">
                  <img
                    src={rec.coverUrl}
                    alt={rec.detectedTitle}
                    className="w-12 h-16 rounded-lg object-cover border border-slate-200 shrink-0 shadow-2xs"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-semibold text-sm text-slate-900">{rec.detectedTitle}</h4>
                      <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[11px] font-semibold">
                        {rec.predictedCategory}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 font-mono truncate">
                      ISBN {rec.isbn} • {rec.ocrSummary}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {rec.timestamp}
                      </span>
                      <span>Operator: {rec.operatorName}</span>
                      <span>Pipeline: {(rec.durationMs / 1000).toFixed(2)}s</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <div className="text-[11px] text-slate-400 flex items-center gap-1 justify-end">
                      <Sparkles className="w-3 h-3 text-indigo-500" />
                      Confidence
                    </div>
                    <div className="font-display font-bold text-sm text-slate-900">
                      {rec.confidenceScore.toFixed(1)}%
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold ${
                      rec.status === 'Verified'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}
                  >
                    {rec.status === 'Verified' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <Edit3 className="w-3.5 h-3.5" />
                    )}
                    {rec.status}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
