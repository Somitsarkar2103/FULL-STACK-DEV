import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookMarked,
  BookOpen,
  CalendarClock,
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  User,
  X,
} from 'lucide-react';
import { useStudentAuth } from '../context/StudentAuthContext';

interface StudentSidebarLayoutProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

const STUDENT_NAV = [
  { to: '/student/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/student/explore', label: 'Explore Books', icon: Compass },
  { to: '/student/my-books', label: 'My Books', icon: BookMarked },
  { to: '/student/reservations', label: 'Reservations', icon: CalendarClock },
  { to: '/student/notifications', label: 'Notifications', icon: Bell },
  { to: '/student/profile', label: 'Profile', icon: User },
];

export const StudentSidebarLayout: React.FC<StudentSidebarLayoutProps> = ({
  title,
  subtitle,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useStudentAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const initials = (user?.name || 'ST')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const sidebarBody = (
    <div className="flex flex-col h-full bg-gradient-to-b from-[#091124] via-[#0f1b3d] to-[#13224d] text-white">
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-400 to-indigo-600 flex items-center justify-center shadow-lg border border-indigo-300/30">
            <BookOpen className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="font-display font-bold text-base tracking-tight">SmartLib AI</div>
            <div className="text-[11px] text-indigo-200/75 font-medium">Student Portal</div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-white/10"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        <div className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-indigo-200/50">
          Student Library Menu
        </div>
        {STUDENT_NAV.map((item) => {
          const Icon = item.icon;
          const active =
            location.pathname === item.to ||
            (item.to === '/student/explore' && location.pathname.startsWith('/student/books/'));
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                active
                  ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-md'
                  : 'text-slate-300 hover:text-white hover:bg-white/8'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-indigo-300/80'}`} />
              <span>{item.label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-rose-200/90 hover:text-white hover:bg-rose-500/20 transition cursor-pointer mt-2"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </nav>

      <div className="px-4 py-4 border-t border-white/10 flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-full bg-indigo-500/30 border border-indigo-400/40 flex items-center justify-center text-xs font-bold text-indigo-100 shrink-0">
          {initials}
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-white truncate">{user?.name || 'Student'}</div>
          <div className="text-[11px] text-indigo-200/75 truncate">
            {user?.student_id || user?.email}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <aside className="hidden lg:block w-66 shrink-0 sticky top-0 h-screen">{sidebarBody}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 h-full shadow-2xl">{sidebarBody}</div>
          <div
            className="flex-1 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 py-3.5">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900 truncate">
                  {title}
                </h1>
                <p className="text-xs text-slate-500 truncate">{subtitle}</p>
              </div>
            </div>

            <Link
              to="/student/explore"
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#1e3a8a] to-[#4f46e5] text-white text-xs font-semibold shadow-sm hover:opacity-95 transition shrink-0"
            >
              <Compass className="w-4 h-4" />
              Browse Catalog
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
};
