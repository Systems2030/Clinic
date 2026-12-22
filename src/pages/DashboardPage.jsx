import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  CalendarDays,
  UserCheck,
  Clock,
  TrendingUp,
  Stethoscope,
  FileText,
  Wallet,
  BarChart3,
  Settings,
  Receipt,
  Calendar,
  Zap,
  CheckCircle2,
  UserPlus,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { useAuth } from '../contexts/AuthContext';
import { useClinicData } from '../contexts/ClinicDataContext';
import {
  getGreetingArabic,
  formatArabicDateFull,
  formatArabicDateShort,
  formatCurrency,
  formatTime12,
  APPOINTMENT_STATUS,
} from '../utils/formatters';
import { PageLoader, EmptyState } from '../components/UI';

export function DashboardPage() {
  const { profile, permissions } = useAuth();
  const { patients, appointments, payments, settings, stats, syncLoading } = useClinicData();
  const navigate = useNavigate();

  const greeting = getGreetingArabic();

  // Last 7 days revenue + appointments trend
  const chartData = useMemo(() => {
    const days = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = new Intl.DateTimeFormat('ar-EG', { weekday: 'short', day: 'numeric' }).format(d);
      const revenue = payments
        .filter((p) => p.date === iso)
        .reduce((sum, p) => sum + Number(p.paidAmount || 0), 0);
      const bookings = appointments.filter((a) => a.date === iso && a.status !== 'cancelled').length;
      days.push({ name: label, الإيرادات: revenue, الحجوزات: bookings });
    }
    return days;
  }, [payments, appointments]);

  const recentPatients = useMemo(
    () => patients.filter((p) => !p.archived).slice(0, 6),
    [patients]
  );

  const heroStats = [
    {
      label: 'إجمالي المرضى',
      value: stats.totalPatients,
      icon: Users,
      dot: 'bg-sky-300',
      accentTop: 'from-sky-300/80 to-transparent',
    },
    {
      label: 'حجوزات اليوم',
      value: stats.todayAppointmentsCount,
      icon: CheckCircle2,
      dot: 'bg-emerald-300',
      accentTop: 'from-emerald-300/80 to-transparent',
    },
    {
      label: 'بانتظار الكشف',
      value: stats.waitingToday,
      icon: Clock,
      dot: 'bg-rose-300',
      accentTop: 'from-rose-300/80 to-transparent',
    },
    {
      label: 'نسبة الحضور',
      value: `${stats.attendanceRate}%`,
      icon: TrendingUp,
      dot: 'bg-amber-300',
      accentTop: 'from-amber-300/90 to-transparent',
    },
  ];

  const quickActions = [
    {
      title: 'حجز موعد جديد',
      subtitle: 'اختيار مريض • تحديد الطبيب والوقت',
      icon: CalendarDays,
      color: 'bg-teal-50 text-teal-600 dark:bg-teal-900/30 dark:text-teal-300',
      to: '/appointments?new=1',
    },
    {
      title: 'المرضى وإضافة مريض',
      subtitle: 'إضافة • بحث • ملف طبي كامل',
      icon: Users,
      color: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-300',
      to: '/patients?new=1',
    },
    {
      title: 'المدفوعات والحسابات',
      subtitle: 'تسجيل كشف • خصومات • إيصال دفع',
      icon: Wallet,
      color: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300',
      to: '/finance',
      show: permissions.canManageFinance,
    },
    {
      title: 'الكشف الطبي والزيارات',
      subtitle: 'التشخيص • التحاليل • الأشعة • المتابعة',
      icon: Stethoscope,
      color: 'bg-sky-50 text-sky-600 dark:bg-sky-900/30 dark:text-sky-300',
      to: '/medical-records',
      show: permissions.canViewMedical,
    },
    {
      title: 'إنشاء روشتة طبية',
      subtitle: 'الأدوية • الجرعات • طباعة PDF',
      icon: FileText,
      color: 'bg-purple-50 text-purple-600 dark:bg-purple-900/30 dark:text-purple-300',
      to: '/prescriptions?new=1',
      show: permissions.canViewMedical,
    },
    {
      title: 'المصروفات اليومية',
      subtitle: 'إدارة مصروفات وتشغيل العيادة',
      icon: Receipt,
      color: 'bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-300',
      to: '/expenses',
      show: permissions.canManageFinance,
    },
    {
      title: 'طباعة تقرير شامل',
      subtitle: 'تقارير الأداء • تصدير Excel و PDF',
      icon: BarChart3,
      color: 'bg-cyan-50 text-cyan-600 dark:bg-cyan-900/30 dark:text-cyan-300',
      to: '/reports',
    },
    {
      title: 'مواعيد اليوم',
      subtitle: 'متابعة الحضور وحالة الانتظار',
      icon: Activity,
      color: 'bg-orange-50 text-orange-600 dark:bg-orange-900/30 dark:text-orange-300',
      to: '/appointments',
    },
    {
      title: 'إعدادات العيادة',
      subtitle: 'الشعار • الأسعار • الصلاحيات • النسخ',
      icon: Settings,
      color: 'bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-300',
      to: '/settings',
    },
  ].filter((a) => a.show !== false);

  if (syncLoading) {
    return <PageLoader label="جاري تحميل لوحة التحكم ومزامنة Firebase..." />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Hero Banner matching reference image */}
      <section className="hero-banner rounded-3xl p-5 sm:p-7 text-white relative overflow-hidden">
        <div className="relative z-10 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-6">
          {/* Right Greeting Block */}
          <div className="flex flex-col items-start gap-2 shrink-0">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2">
              <span>{greeting.text}</span>
              <span aria-hidden="true">{greeting.emoji}</span>
            </h2>
            <p className="text-teal-50/90 text-sm sm:text-base font-bold">
              {profile?.displayName || settings.clinicName}
            </p>
            <div className="mt-2 inline-flex items-center gap-2 rounded-full bg-white text-[#0d5c63] px-4 py-1.5 text-xs font-extrabold shadow-sm">
              <Calendar className="w-3.5 h-3.5 text-amber-500" />
              <span>اليوم {formatArabicDateFull(new Date())}</span>
            </div>
          </div>

          {/* Left 4 Glass KPI Cards matching reference image */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 flex-1 max-w-3xl">
            {heroStats.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="hero-stat-card p-4 relative overflow-hidden flex flex-col justify-between min-h-[122px]"
                >
                  <div className={`absolute top-0 right-0 left-0 h-1 bg-gradient-to-l ${card.accentTop}`} />
                  <div className="flex items-center justify-between">
                    <span className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center">
                      <Icon className="w-4 h-4 text-white" />
                    </span>
                    <span className={`w-2.5 h-2.5 rounded-full ${card.dot} shadow`} />
                  </div>
                  <div className="mt-3">
                    <p className="text-2xl sm:text-3xl font-extrabold leading-none">{card.value}</p>
                    <p className="text-xs font-bold text-teal-50/90 mt-1.5">{card.label}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Secondary KPI Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="clinic-card p-4 flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-900/30 text-teal-600 dark:text-teal-300 flex items-center justify-center shrink-0">
            <UserPlus className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-[var(--text-secondary)]">مرضى جدد اليوم</p>
            <p className="text-lg font-extrabold text-[var(--text-primary)]">{stats.newPatientsToday}</p>
          </div>
        </div>
        <div className="clinic-card p-4 flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
            <UserCheck className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-[var(--text-secondary)]">تم الكشف عليهم</p>
            <p className="text-lg font-extrabold text-[var(--text-primary)]">{stats.attendedToday}</p>
          </div>
        </div>
        <div className="clinic-card p-4 flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-[var(--text-secondary)]">إيرادات اليوم</p>
            <p className="text-lg font-extrabold text-[var(--text-primary)] truncate">
              {formatCurrency(stats.todayRevenue, settings.currency)}
            </p>
          </div>
        </div>
        <div className="clinic-card p-4 flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-[var(--text-secondary)]">إيرادات الشهر</p>
            <p className="text-lg font-extrabold text-[var(--text-primary)] truncate">
              {formatCurrency(stats.monthRevenue, settings.currency)}
            </p>
          </div>
        </div>
      </section>

      {/* Quick Access Grid matching reference image */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-[var(--brand-primary)]" />
          <h3 className="text-base font-extrabold text-[var(--text-primary)]">الوصول السريع</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.title}
                type="button"
                onClick={() => navigate(action.to)}
                className="clinic-card clinic-card-hover p-4 flex items-center gap-4 text-right w-full cursor-pointer"
              >
                <span className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${action.color}`}>
                  <Icon className="w-6 h-6" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-[var(--text-primary)] truncate">
                    {action.title}
                  </p>
                  <p className="text-xs font-medium text-[var(--text-secondary)] mt-0.5 truncate">
                    {action.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bottom Split: Revenue/Bookings Chart + Today Schedule + Recent Patients */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Revenue & Bookings Chart */}
        <div className="clinic-card p-5 lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-extrabold text-[var(--text-primary)]">
                ملخص الإيرادات والحجوزات (آخر 7 أيام)
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                المواعيد القادمة المسجلة: {stats.upcomingAppointments} موعد
              </p>
            </div>
          </div>
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0f7f89" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#0f7f89" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-color)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    direction: 'rtl',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="الإيرادات"
                  stroke="#0f7f89"
                  strokeWidth={2.5}
                  fill="url(#revGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="الحجوزات"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  fillOpacity={0}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Patients */}
        <div className="clinic-card p-5 lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-extrabold text-[var(--text-primary)]">آخر المرضى المسجلين</h3>
            <button
              type="button"
              onClick={() => navigate('/patients')}
              className="text-xs font-bold text-[var(--brand-primary)] hover:underline"
            >
              عرض الكل
            </button>
          </div>
          {recentPatients.length ? (
            <ul className="divide-y divide-[var(--border-color)] flex-1">
              {recentPatients.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => navigate(`/patients?open=${p.id}`)}
                    className="w-full py-2.5 flex items-center justify-between gap-3 text-right hover:bg-[var(--bg-subtle)] px-2 rounded-xl transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[var(--text-primary)] truncate">
                        {p.fullName}
                      </p>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {p.phone || 'بدون رقم'} • {formatArabicDateShort(p.firstVisitDate || p.createdAt)}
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
            <EmptyState
              icon={Users}
              title="لا يوجد مرضى مسجلين بعد"
              description="ابدأ بإضافة أول مريض إلى قاعدة البيانات من زر مرضى وإضافة مريض."
            />
          )}
        </div>
      </section>

      {/* Today's Appointments Table */}
      <section className="clinic-card p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-[var(--brand-primary)]" />
            <h3 className="text-base font-extrabold text-[var(--text-primary)]">جدول مواعيد اليوم</h3>
            <span className="rounded-full bg-[var(--brand-primary-light)] text-[var(--brand-primary)] px-2.5 py-0.5 text-xs font-extrabold">
              {stats.todayAppointments.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/appointments')}
            className="text-xs font-bold text-[var(--brand-primary)] hover:underline"
          >
            إدارة المواعيد
          </button>
        </div>

        {stats.todayAppointments.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border-color)] text-[var(--text-secondary)] text-xs">
                  <th className="py-2.5 px-3 text-right font-bold">المريض</th>
                  <th className="py-2.5 px-3 text-right font-bold">الوقت</th>
                  <th className="py-2.5 px-3 text-right font-bold">الطبيب</th>
                  <th className="py-2.5 px-3 text-right font-bold">نوع الزيارة</th>
                  <th className="py-2.5 px-3 text-right font-bold">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {stats.todayAppointments
                  .slice()
                  .sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')))
                  .map((appt) => {
                    const st = APPOINTMENT_STATUS[appt.status] || APPOINTMENT_STATUS.new;
                    return (
                      <tr key={appt.id} className="hover:bg-[var(--bg-subtle)]">
                        <td className="py-3 px-3 font-bold">{appt.patientName || '—'}</td>
                        <td className="py-3 px-3 font-semibold text-[var(--text-secondary)]">
                          {formatTime12(appt.time)}
                        </td>
                        <td className="py-3 px-3">{appt.doctorName || '—'}</td>
                        <td className="py-3 px-3">{appt.visitType || 'كشف جديد'}</td>
                        <td className="py-3 px-3">
                          <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${st.color}`}>
                            {st.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={CalendarDays}
            title="لا توجد مواعيد مسجلة اليوم"
            description="اضغط على حجز موعد جديد لإضافة مواعيد المرضى لليوم."
          />
        )}
      </section>
    </div>
  );
}
