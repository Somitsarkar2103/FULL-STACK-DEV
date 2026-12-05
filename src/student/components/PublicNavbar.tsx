import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BookOpen, LogIn, Menu, Shield, UserPlus, X } from 'lucide-react';
import { useStudentAuth } from '../context/StudentAuthContext';

export const PublicNavbar: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isAuthenticated, user } = useStudentAuth();
  const location = useLocation();

  const navLinkClass = (path: string) =>
    `text-sm font-semibold transition ${
      location.pathname === path
        ? 'text-indigo-700'
        : 'text-slate-600 hover:text-slate-900'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0f1b3d] to-[#4f46e5] flex items-center justify-center shadow-sm">
            <BookOpen className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="font-display font-bold text-lg text-slate-900 tracking-tight">
              SmartLib AI
            </span>
            <span className="ml-2 hidden sm:inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
              Student Portal
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-7">
          <Link to="/" className={navLinkClass('/')}>
            Home
          </Link>
          <Link to="/explore" className={navLinkClass('/explore')}>
            Explore Books
          </Link>
          <a href="/#about-library" className="text-sm font-semibold text-slate-600 hover:text-slate-900 transition">
            About Library
          </a>
          <Link to="/admin" className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-700 transition">
            <Shield className="w-3.5 h-3.5" />
            Admin Portal
          </Link>
        </nav>

        {/* Auth Actions */}
        <div className="hidden md:flex items-center gap-2.5">
          {isAuthenticated && user ? (
            <Link
              to="/student/dashboard"
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0f1b3d] to-[#4f46e5] text-white text-xs sm:text-sm font-semibold shadow-sm hover:opacity-95 transition"
            >
              Go to Dashboard ({user.name.split(' ')[0]})
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-semibold transition"
              >
                <LogIn className="w-4 h-4" />
                Login
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#1e3a8a] to-[#4f46e5] hover:from-[#172554] hover:to-[#4338ca] text-white text-xs sm:text-sm font-semibold shadow-sm transition"
              >
                <UserPlus className="w-4 h-4" />
                Register
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="md:hidden p-2 rounded-xl border border-slate-200 text-slate-700"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3">
          <div className="flex flex-col gap-2.5">
            <Link to="/" onClick={() => setMobileOpen(false)} className={navLinkClass('/')}>
              Home
            </Link>
            <Link to="/explore" onClick={() => setMobileOpen(false)} className={navLinkClass('/explore')}>
              Explore Books
            </Link>
            <a
              href="/#about-library"
              onClick={() => setMobileOpen(false)}
              className="text-sm font-semibold text-slate-600"
            >
              About Library
            </a>
            <Link to="/admin" onClick={() => setMobileOpen(false)} className="text-xs font-semibold text-slate-500">
              Admin Portal
            </Link>
          </div>
          <div className="pt-3 border-t border-slate-100 flex gap-2.5">
            {isAuthenticated ? (
              <Link
                to="/student/dashboard"
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
              >
                Student Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
