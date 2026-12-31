import { useState, useEffect, useRef, useMemo } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  Users,
  CalendarDays,
  Stethoscope,
  FileText,
  Wallet,
  BarChart3,
  ShieldCheck,
  Settings,
  Search,
  Moon,
  Sun,
  LogOut,
  Menu,
  X,
  Crown,
  Calendar,
  Wifi,
  WifiOff,
  Receipt,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useClinicData } from '../contexts/ClinicDataContext';
import { formatArabicDateFull } from '../utils/formatters';

const NAV_GROUPS = [
  {
    title: 'الأساسيات',
    items: [
      { to: '/', label: 'الرئيسية', icon: Home, exact: true },
      { to: '/patients', label: 'المرضى', icon: Users },
      { to: '/appointments', label: 'الحجوزات والمواعيد', icon: CalendarDays },
    ],
  },
  {
    title: 'المتابعة الطبية',
    items: [
      { to: '/medical-records', label: 'السجلات الطبية', icon: Stethoscope, requiresMedical: true },
      { to: '/prescriptions', label: 'الروشتات الطبية', icon: FileText, requiresMedical: true },
    ],
  },
  {
    title: 'المالية والإدارة',
    items: [
      { to: '/finance', label: 'الحسابات والمدفوعات', icon: Wallet, requiresFinance: true },
      { to: '/expenses', label: 'المصروفات اليومية', icon: Receipt, requiresFinance: true },
      { to: '/reports', label: 'التقارير والإحصائيات', icon: BarChart3 },
      { to: '/users', label: 'المستخدمون والصلاحيات', icon: ShieldCheck, requiresAdmin: true },
      { to: '/settings', label: 'إعدادات العيادة', icon: Settings },
    ],
  },
];

const ROUTE_TITLES = {
  '/': 'الرئيسية',
  '/patients': 'إدارة المرضى',
  '/appointments': 'الحجوزات والمواعيد',
  '/medical-records': 'السجلات الطبية',
  '/prescriptions': 'الروشتات الطبية',
  '/finance': 'الحسابات والمدفوعات',
  '/expenses': 'المصروفات اليومية',
  '/reports': 'التقارير والتصدير',
  '/users': 'المستخدمون والصلاحيات',
  '/settings': 'إعدادات العيادة',
};

export function Layout() {
  const { profile, permissions, logout } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const { settings, patients, isOnline, syncError } = useClinicData();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef(null);
  const searchInputRef = useRef(null);

  const pageTitle = ROUTE_TITLES[location.pathname] || 'نظام العيادة';

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return patients
      .filter((p) => !p.archived)
      .filter(
        (p) =>
          p.fullName?.toLowerCase().includes(q) ||
          p.phone?.toLowerCase().includes(q) ||
          p.code?.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [patients, searchQuery]);

  const visibleGroups = useMemo(() => {
    return NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (item.requiresAdmin && !permissions.isAdmin) return false;
        if (item.requiresMedical && !permissions.canViewMedical) return false;
        if (item.requiresFinance && !permissions.canManageFinance) return false;
        return true;
      }),
    })).filter((g) => g.items.length > 0);
  }, [permissions]);

  const initials = (profile?.displayName || 'د')
    .split(' ')
    .slice(0, 2)
    .map((s) => s[0])
    .join('');

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-[var(--bg-page)] text-[var(--text-primary)]">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Right Sidebar */}
      <aside
        className={`no-print fixed lg:sticky top-0 right-0 z-50 h-screen w-[260px] shrink-0 flex flex-col border-l border-[var(--border-color)] bg-[var(--bg-sidebar)] transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Profile / Clinic Header */}
        <div className="px-4 py-5 border-b border-[var(--border-color)] bg-gradient-to-l from-[var(--brand-primary-light)]/60 via-transparent to-transparent flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate('/settings')}
            title="تغيير صورة أو شعار العيادة من الإعدادات"
            className="group flex items-center gap-3.5 min-w-0 text-right cursor-pointer"
          >
            <div className="relative shrink-0">
              {/* Soft Ambient Glow Ring */}
              <div className="absolute -inset-1 rounded-2xl bg-gradient-to-br from-[#0f7f89]/40 via-[#14a6a6]/30 to-[#2dd4bf]/40 blur-sm opacity-70 group-hover:opacity-100 transition-opacity duration-300" />
              {settings.logoUrl ? (
                <img
                  src={settings.logoUrl}
                  alt={settings.clinicName}
                  className="relative w-14 h-14 rounded-2xl object-cover ring-2 ring-white dark:ring-[#112126] shadow-md group-hover:scale-105 transition-transform duration-300"
                />
              ) : (
                <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-[#0a545c] via-[#0f7f89] to-[#1ab5b5] text-white flex items-center justify-center ring-2 ring-white dark:ring-[#112126] shadow-lg shadow-teal-700/25 group-hover:scale-105 transition-transform duration-300 overflow-hidden">
                  <span className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/15 to-white/30 pointer-events-none" />
                  <Stethoscope className="w-7 h-7 relative z-10 drop-shadow-sm" />
                </div>
              )}
              <span
                className="absolute -bottom-0.5 -left-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#0e1c20] shadow-sm"
                title="متصل"
              />
            </div>
            <div className="min-w-0">
              <p className="text-[15px] font-extrabold text-[var(--text-primary)] truncate leading-tight group-hover:text-[var(--brand-primary)] transition-colors">
                {profile?.displayName || settings.clinicName}
              </p>
              <p className="text-[11px] font-bold text-[var(--text-secondary)] truncate mt-1">
                {settings.clinicName || 'نظام إدارة العيادة'}
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {visibleGroups.map((group) => (
            <div key={group.title}>
              <p className="px-3 mb-2 text-[11px] font-bold text-[var(--text-muted)] tracking-wide">
                {group.title}
              </p>
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.exact}
                        className={({ isActive }) =>
                          `flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm font-bold transition-all ${
                            isActive
                              ? 'bg-[var(--brand-primary-light)] text-[var(--brand-primary)]'
                              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <span
                              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                                isActive
                                  ? 'bg-[var(--brand-primary)] text-white shadow-sm'
                                  : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </span>
                            <span className="truncate">{item.label}</span>
                          </>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-[var(--border-color)]">
          <div className="rounded-xl bg-[var(--bg-subtle)] px-3 py-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[var(--text-secondary)] truncate">
                {permissions.roleLabel}
              </p>
              <p className="text-[10px] text-[var(--text-muted)] truncate">
                {profile?.email || ''}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="تسجيل الخروج"
              className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        {/* Top Bar matching reference image */}
        <header className="no-print sticky top-0 z-30 h-16 px-4 sm:px-6 flex items-center justify-between gap-3 border-b border-[var(--border-color)] bg-[var(--bg-surface)]/92 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-[var(--border-color)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              aria-label="فتح القائمة"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)] truncate">
              {pageTitle}
            </h1>
          </div>

          {/* Center Global Search */}
          <div ref={searchRef} className="relative hidden md:block flex-1 max-w-md mx-2">
            <div className="flex items-center gap-2 rounded-full border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2 focus-within:border-[var(--brand-primary)] focus-within:bg-[var(--bg-surface)] transition-colors">
              <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="ابحث عن مريض بالاسم أو الهاتف أو الكود..."
                className="w-full bg-transparent text-xs font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
              />
              <span className="shrink-0 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                Ctrl K
              </span>
            </div>

            {searchOpen && searchQuery.trim().length > 0 && (
              <div className="absolute top-full mt-2 right-0 left-0 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] shadow-xl overflow-hidden z-50">
                {filteredPatients.length ? (
                  <ul className="divide-y divide-[var(--border-color)]">
                    {filteredPatients.map((p) => (
                      <li key={p.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            setSearchQuery('');
                            navigate(`/patients?open=${p.id}`);
                          }}
                          className="w-full flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-[var(--bg-subtle)] text-right transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[var(--text-primary)] truncate">
                              {p.fullName}
                            </p>
                            <p className="text-[11px] text-[var(--text-secondary)]">
                              {p.phone || 'بدون هاتف'}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-lg bg-[var(--brand-primary-light)] text-[var(--brand-primary)] px-2 py-0.5 text-[11px] font-bold">
                            {p.code}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="px-4 py-5 text-center text-xs font-semibold text-[var(--text-secondary)]">
                    لا توجد نتائج مطابقة للبحث
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Left Actions Strip matching reference */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Role Badge */}
            <div className="hidden xl:flex items-center gap-1.5 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-3 py-1.5 text-xs font-extrabold text-amber-800 dark:text-amber-300">
              <Crown className="w-3.5 h-3.5 text-amber-500" />
              <span>{permissions.roleLabel}</span>
            </div>

            {/* Today Date Pill */}
            <div className="hidden sm:flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-color)] px-3 py-1.5 text-xs font-bold text-[var(--text-secondary)]">
              <Calendar className="w-3.5 h-3.5 text-amber-500" />
              <span>{formatArabicDateFull(new Date())}</span>
            </div>

            {/* Dark mode */}
            <button
              type="button"
              onClick={toggleDarkMode}
              title={darkMode ? 'الوضع النهاري' : 'الوضع الليلي'}
              className="w-9 h-9 rounded-full border border-[var(--border-color)] bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--brand-primary)] transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Sync Status Pill */}
            <div
              className={`hidden md:flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${
                isOnline && !syncError
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
              }`}
              title={syncError || (isOnline ? 'متصل بقاعدة بيانات Firebase' : 'غير متصل بالإنترنت')}
            >
              {isOnline && !syncError ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <Wifi className="w-3.5 h-3.5" />
                  <span>متصل ومتزامن</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5" />
                  <span>غير متصل</span>
                </>
              )}
            </div>

            {/* Settings */}
            <button
              type="button"
              onClick={() => navigate('/settings')}
              title="الإعدادات"
              className="w-9 h-9 rounded-full border border-[var(--border-color)] bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--brand-primary)] transition-colors"
            >
              <Settings className="w-4 h-4" />
            </button>

            {/* Logout */}
            <button
              type="button"
              onClick={handleLogout}
              title="تسجيل الخروج"
              className="w-9 h-9 rounded-full border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 flex items-center justify-center text-rose-600 dark:text-rose-400 hover:bg-rose-100 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="no-print fixed bottom-0 right-0 left-0 z-30 lg:hidden border-t border-[var(--border-color)] bg-[var(--bg-surface)]/95 backdrop-blur-md px-2 py-1.5">
        <div className="grid grid-cols-5 gap-1">
          {[
            { to: '/', label: 'الرئيسية', icon: Home, exact: true },
            { to: '/patients', label: 'المرضى', icon: Users },
            { to: '/appointments', label: 'المواعيد', icon: CalendarDays },
            { to: '/finance', label: 'الحسابات', icon: Wallet },
            { to: '/reports', label: 'التقارير', icon: BarChart3 },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.exact}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-bold transition-colors ${
                    isActive
                      ? 'bg-[var(--brand-primary-light)] text-[var(--brand-primary)]'
                      : 'text-[var(--text-secondary)]'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
