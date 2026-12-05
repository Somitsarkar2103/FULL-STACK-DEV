import React, { useState } from 'react';
import { CheckCircle2, Cpu, RotateCcw, Save, Shield, UserCheck } from 'lucide-react';
import { SystemSettings } from '../types/library';

interface SettingsScreenProps {
  settings: SystemSettings;
  onSaveSettings: (next: SystemSettings) => void;
  onResetDemoData: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  onSaveSettings,
  onResetDemoData,
}) => {
  const [form, setForm] = useState<SystemSettings>(settings);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(form);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-4xl space-y-6">
      {/* Operator & Institution Profile */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-5">
        <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Library Operator &amp; Institution
            </h3>
            <p className="text-xs text-slate-500">
              Identity displayed on audit logs and verified catalog entries.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Operator Full Name
            </label>
            <input
              type="text"
              value={form.operatorName}
              onChange={(e) => setForm({ ...form, operatorName: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Operator Institutional Email
            </label>
            <input
              type="email"
              value={form.operatorEmail}
              onChange={(e) => setForm({ ...form, operatorEmail: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            University / Library System Name
          </label>
          <input
            type="text"
            value={form.institutionName}
            onChange={(e) => setForm({ ...form, institutionName: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>
      </div>

      {/* AI OCR & Classification Settings */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-5">
        <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              AI OCR &amp; Classification Engine
            </h3>
            <p className="text-xs text-slate-500">
              Configure optical recognition accuracy and academic subject prediction behavior.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Active Vision OCR Model
            </label>
            <select
              value={form.ocrEngine}
              onChange={(e) =>
                setForm({
                  ...form,
                  ocrEngine: e.target.value as SystemSettings['ocrEngine'],
                })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              <option value="SmartLib Vision v4.2 (Academic)">
                SmartLib Vision v4.2 (Academic)
              </option>
              <option value="SmartLib FastOCR v3.8">SmartLib FastOCR v3.8</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Default Initial Copies per New Book
            </label>
            <input
              type="number"
              min={1}
              max={25}
              value={form.defaultCopyCount}
              onChange={(e) =>
                setForm({ ...form, defaultCopyCount: Math.max(1, Number(e.target.value) || 1) })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-slate-700">
              High-Confidence Verification Threshold
            </label>
            <span className="text-xs font-bold text-indigo-700">{form.autoVerifyThreshold}%</span>
          </div>
          <input
            type="range"
            min={75}
            max={99}
            value={form.autoVerifyThreshold}
            onChange={(e) => setForm({ ...form, autoVerifyThreshold: Number(e.target.value) })}
            className="w-full accent-indigo-600"
          />
          <p className="text-[11px] text-slate-400 mt-1">
            Scans below this confidence score are flagged for mandatory staff inspection.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
            <input
              type="checkbox"
              checked={form.enableIsbnLookup}
              onChange={(e) => setForm({ ...form, enableIsbnLookup: e.target.checked })}
              className="mt-0.5 rounded accent-indigo-600"
            />
            <div>
              <div className="text-xs font-semibold text-slate-900">ISBN Registry Cross-Check</div>
              <div className="text-[11px] text-slate-500">
                Validate extracted ISBN-13 digits and publisher metadata automatically.
              </div>
            </div>
          </label>

          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
            <input
              type="checkbox"
              checked={form.enableAutoClassification}
              onChange={(e) =>
                setForm({ ...form, enableAutoClassification: e.target.checked })
              }
              className="mt-0.5 rounded accent-indigo-600"
            />
            <div>
              <div className="text-xs font-semibold text-slate-900">Auto Subject Classification</div>
              <div className="text-[11px] text-slate-500">
                Assign academic category predictions from title and cover text.
              </div>
            </div>
          </label>
        </div>
      </div>

      {/* Actions & Demo Reset */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onResetDemoData}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 text-slate-500" />
          Restore Initial Sample Catalog
        </button>

        <div className="flex items-center gap-3">
          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4" />
              Settings saved
            </span>
          )}
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#1e3a8a] to-[#4f46e5] hover:from-[#172554] hover:to-[#4338ca] text-white text-sm font-semibold shadow-md shadow-indigo-600/20 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            Save Configuration
          </button>
        </div>
      </div>

      <div className="rounded-xl bg-slate-100 border border-slate-200 px-4 py-3 flex items-center gap-2.5 text-xs text-slate-600">
        <Shield className="w-4 h-4 text-indigo-600 shrink-0" />
        <span>
          SmartLib AI focuses strictly on book identification, academic classification, and copy-level availability management.
        </span>
      </div>
    </form>
  );
};
