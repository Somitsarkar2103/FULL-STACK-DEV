import React, { useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Lock, Mail, ShieldCheck, Sparkles, X } from 'lucide-react';

interface LoginScreenProps {
  onLogin: (email: string, password: string) => Promise<string | null>;
  defaultEmail: string;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin, defaultEmail }) => {
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [resetEmail, setResetEmail] = useState(defaultEmail);
  const [resetSent, setResetSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid institutional email address.');
      return;
    }
    if (!password.trim()) {
      setError('Please enter your operator password.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const loginError = await onLogin(email.trim(), password);
      if (loginError) {
        setError(loginError);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) return;
    setResetSent(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Left Brand & Academic Illustration Panel */}
      <div className="lg:w-[52%] bg-gradient-to-br from-[#091124] via-[#132352] to-[#312e81] text-white p-8 sm:p-12 lg:p-16 flex flex-col justify-between relative overflow-hidden">
        {/* Subtle grid & glow */}
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(165,180,252,0.5) 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }}
        />
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-blue-500/20 blur-3xl pointer-events-none" />

        {/* Branding Header */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-400 to-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-950/50 border border-indigo-300/30">
            <BookOpen className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-xl font-bold tracking-tight">SmartLib AI</span>
              <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/25 text-indigo-200 border border-indigo-400/30">
                Operator Suite
              </span>
            </div>
            <p className="text-xs text-indigo-200/80">Intelligent Academic Catalog &amp; Circulation</p>
          </div>
        </div>

        {/* Center Academic + AI Library Illustration */}
        <div className="relative z-10 my-10 lg:my-0 flex flex-col items-center">
          <div className="w-full max-w-md rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md p-6 shadow-2xl">
            <svg
              viewBox="0 0 420 265"
              className="w-full h-auto"
              role="img"
              aria-label="AI-powered academic book scanning and classification illustration"
            >
              <defs>
                <linearGradient id="cardGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#1e293b" stopOpacity="0.9" />
                  <stop offset="100%" stopColor="#0f172a" stopOpacity="0.95" />
                </linearGradient>
                <linearGradient id="bookCoverGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#4f46e5" />
                  <stop offset="100%" stopColor="#1e3a8a" />
                </linearGradient>
                <linearGradient id="beamGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#818cf8" stopOpacity="0" />
                  <stop offset="50%" stopColor="#a5b4fc" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#818cf8" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Background scholarly cards */}
              <rect x="18" y="18" width="384" height="228" rx="16" fill="url(#cardGrad)" stroke="#475569" strokeOpacity="0.4" />

              {/* Left: Academic Book under AI Optical Scanner */}
              <rect x="44" y="42" width="132" height="176" rx="10" fill="url(#bookCoverGrad)" stroke="#818cf8" strokeOpacity="0.5" strokeWidth="1.5" />
              <rect x="44" y="42" width="12" height="176" rx="4" fill="#091124" fillOpacity="0.35" />
              {/* OCR Bounding boxes on cover */}
              <rect x="66" y="64" width="96" height="16" rx="3" fill="#ffffff" fillOpacity="0.16" stroke="#a5b4fc" strokeDasharray="3 2" />
              <rect x="66" y="88" width="80" height="11" rx="3" fill="#ffffff" fillOpacity="0.12" />
              <rect x="66" y="114" width="64" height="8" rx="3" fill="#c7d2fe" fillOpacity="0.5" />
              {/* ISBN barcode graphic */}
              <rect x="66" y="172" width="90" height="28" rx="4" fill="#0f172a" fillOpacity="0.55" />
              <g fill="#e2e8f0" fillOpacity="0.85">
                <rect x="74" y="178" width="2" height="16" />
                <rect x="79" y="178" width="4" height="16" />
                <rect x="86" y="178" width="2" height="16" />
                <rect x="91" y="178" width="5" height="16" />
                <rect x="99" y="178" width="2" height="16" />
                <rect x="104" y="178" width="3" height="16" />
                <rect x="110" y="178" width="5" height="16" />
                <rect x="118" y="178" width="2" height="16" />
                <rect x="123" y="178" width="4" height="16" />
                <rect x="130" y="178" width="2" height="16" />
                <rect x="135" y="178" width="5" height="16" />
                <rect x="143" y="178" width="3" height="16" />
              </g>
              {/* Laser scan line */}
              <rect x="38" y="128" width="144" height="3" rx="1.5" fill="url(#beamGrad)" />

              {/* Neural Connection Arrows */}
              <path d="M 184 96 C 204 96, 204 78, 224 78" stroke="#818cf8" strokeWidth="2" fill="none" strokeDasharray="4 3" />
              <path d="M 184 130 L 224 130" stroke="#a5b4fc" strokeWidth="2" fill="none" />
              <path d="M 184 164 C 204 164, 204 182, 224 182" stroke="#818cf8" strokeWidth="2" fill="none" strokeDasharray="4 3" />
              <circle cx="204" cy="130" r="4" fill="#6366f1" stroke="#e0e7ff" strokeWidth="1.5" />

              {/* Right: Extracted Structured Metadata Cards */}
              {/* Card 1: OCR Metadata */}
              <rect x="228" y="44" width="152" height="52" rx="8" fill="#1e293b" stroke="#6366f1" strokeOpacity="0.45" />
              <circle cx="246" cy="62" r="7" fill="#4f46e5" />
              <path d="M243 62 L245 64 L249 59" stroke="#fff" strokeWidth="1.5" fill="none" strokeLinecap="round" />
              <text x="260" y="65" fill="#f8fafc" fontFamily="Inter, sans-serif" fontSize="10" fontWeight="600">OCR Metadata Match</text>
              <text x="240" y="83" fill="#94a3b8" fontFamily="Inter, sans-serif" fontSize="9">ISBN 978-0-262-04630-5</text>

              {/* Card 2: Subject Classification */}
              <rect x="228" y="106" width="152" height="52" rx="8" fill="#1e293b" stroke="#6366f1" strokeOpacity="0.45" />
              <rect x="240" y="118" width="90" height="16" rx="4" fill="#4f46e5" fillOpacity="0.35" />
              <text x="247" y="129" fill="#c7d2fe" fontFamily="Inter, sans-serif" fontSize="8.5" fontWeight="600">COMPUTER SCIENCE</text>
              <text x="240" y="148" fill="#cbd5e1" fontFamily="Inter, sans-serif" fontSize="9">Confidence: 98.4%</text>

              {/* Card 3: Availability Sync */}
              <rect x="228" y="168" width="152" height="50" rx="8" fill="#1e293b" stroke="#10b981" strokeOpacity="0.45" />
              <circle cx="244" cy="186" r="4" fill="#10b981" />
              <text x="255" y="189" fill="#ecfdf5" fontFamily="Inter, sans-serif" fontSize="9.5" fontWeight="600">Availability Synced</text>
              <text x="240" y="205" fill="#94a3b8" fontFamily="Inter, sans-serif" fontSize="9">6 Copies • 4 Available</text>
            </svg>

            <div className="mt-5 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-white/5 border border-white/10 p-2.5">
                <div className="text-lg font-display font-bold text-white">98.2%</div>
                <div className="text-[11px] text-indigo-200/80">OCR Accuracy</div>
              </div>
              <div className="rounded-xl bg-white/5 border border-white/10 p-2.5">
                <div className="text-lg font-display font-bold text-white">&lt; 1.6s</div>
                <div className="text-[11px] text-indigo-200/80">Auto-Classify</div>
              </div>
              <div className="rounded-xl bg-white/5 border border-white/10 p-2.5">
                <div className="text-lg font-display font-bold text-white">Real-time</div>
                <div className="text-[11px] text-indigo-200/80">Copy Tracking</div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Value Statement */}
        <div className="relative z-10 max-w-lg">
          <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight text-white">
            Automated book identification &amp; academic catalog intelligence.
          </h2>
          <p className="mt-2.5 text-sm text-indigo-100/80 leading-relaxed">
            Built for university library operators to scan covers, extract bibliographic metadata via AI OCR, classify academic subjects, and manage copy-level availability effortlessly.
          </p>
        </div>
      </div>

      {/* Right Sign-in Form Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl shadow-slate-200/70 border border-slate-200/80 p-8 sm:p-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            Admin &amp; Library Operator Portal
          </div>

          <h1 className="font-display text-2xl font-bold text-slate-900">Sign in to SmartLib AI</h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Access your university library catalog, AI scanner, and availability console.
          </p>

          {error && (
            <div className="mt-5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label htmlFor="login-email" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-2">
                Institutional Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@university.edu"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600 transition"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="login-password" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setResetSent(false);
                    setResetEmail(email);
                    setShowForgotModal(true);
                  }}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 transition"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600 transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#1e3a8a] to-[#4f46e5] hover:from-[#172554] hover:to-[#4338ca] disabled:opacity-60 text-white font-semibold text-sm shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2 transition cursor-pointer"
            >
              {submitting ? 'Signing In...' : 'Sign In to Operator Dashboard'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-slate-100 flex items-center gap-2.5 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>Authenticated against live FastAPI &amp; Supabase operator directory.</span>
          </div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-slate-900">Reset Operator Password</h3>
              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {resetSent ? (
              <div className="py-4 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-slate-900">Recovery instructions sent</p>
                <p className="text-xs text-slate-500">
                  If an operator account exists for <span className="font-medium text-slate-700">{resetEmail}</span>, a password reset link has been dispatched via your university identity provider.
                </p>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(false)}
                  className="mt-2 w-full py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition cursor-pointer"
                >
                  Return to Sign In
                </button>
              </div>
            ) : (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <p className="text-xs text-slate-500 leading-relaxed">
                  Enter your institutional library operator email address and we will send a verification link to reset your password.
                </p>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Institutional Email</label>
                  <input
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                  />
                </div>
                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer"
                  >
                    Send Reset Link
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
