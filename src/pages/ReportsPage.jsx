import { useState, useMemo } from 'react';
import {
  BarChart3,
  Printer,
  Download,
  Users,
  CalendarDays,
  Stethoscope,
  Wallet,
  Receipt,
  AlertCircle,
} from 'lucide-react';
import { useClinicData } from '../contexts/ClinicDataContext';
import { useToast } from '../contexts/ToastContext';
import {
  getTodayISO,
  getCurrentMonthISO,
  formatCurrency,
  APPOINTMENT_STATUS,
  exportToExcel,
} from '../utils/formatters';
import { StatCard } from '../components/UI';

const REPORT_TYPES = [
  { id: 'overview', label: 'تقرير أداء العيادة', icon: BarChart3 },
  { id: 'patients', label: 'تقرير المرضى', icon: Users },
  { id: 'appointments', label: 'تقرير الحجوزات', icon: CalendarDays },
  { id: 'visits', label: 'تقرير الزيارات', icon: Stethoscope },
  { id: 'revenue', label: 'تقرير الإيرادات', icon: Wallet },
  { id: 'expenses', label: 'تقرير المصروفات', icon: Receipt },
  { id: 'pending', label: 'الحسابات المتبقية', icon: AlertCircle },
];

export function ReportsPage() {
  const { patients, appointments, medicalRecords, payments, expenses, settings } = useClinicData();
  const toast = useToast();

  const [reportType, setReportType] = useState('overview');
  const [monthFilter, setMonthFilter] = useState(getCurrentMonthISO());

  const monthAppts = useMemo(
    () => appointments.filter((a) => String(a.date || '').startsWith(monthFilter)),
    [appointments, monthFilter]
  );
  const monthPayments = useMemo(
    () => payments.filter((p) => String(p.date || '').startsWith(monthFilter)),
    [payments, monthFilter]
  );
  const monthExpenses = useMemo(
    () => expenses.filter((e) => String(e.date || '').startsWith(monthFilter)),
    [expenses, monthFilter]
  );
  const monthVisits = useMemo(
    () => medicalRecords.filter((r) => String(r.visitDate || '').startsWith(monthFilter)),
    [medicalRecords, monthFilter]
  );
  const pendingPayments = useMemo(
    () => payments.filter((p) => Number(p.remainingAmount || 0) > 0),
    [payments]
  );

  const totalRev = monthPayments.reduce((s, p) => s + Number(p.paidAmount || 0), 0);
  const totalExp = monthExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  const totalPending = pendingPayments.reduce((s, p) => s + Number(p.remainingAmount || 0), 0);

  const handleExportExcel = () => {
    let rows = [];
    let filename = `clinic-${reportType}-${monthFilter}.xlsx`;

    if (reportType === 'patients') {
      rows = patients.filter((p) => !p.archived).map((p) => ({
        'الكود': p.code, 'الاسم': p.fullName, 'الهاتف': p.phone, 'العمر': p.age, 'أول زيارة': p.firstVisitDate,
      }));
    } else if (reportType === 'appointments') {
      rows = monthAppts.map((a) => ({
        'التاريخ': a.date, 'الوقت': a.time, 'المريض': a.patientName, 'الطبيب': a.doctorName,
        'النوع': a.visitType, 'الحالة': APPOINTMENT_STATUS[a.status]?.label || a.status,
      }));
    } else if (reportType === 'visits') {
      rows = monthVisits.map((r) => ({
        'التاريخ': r.visitDate, 'المريض': r.patientName, 'التشخيص': r.diagnosis, 'الطبيب': r.doctorName,
      }));
    } else if (reportType === 'revenue') {
      rows = monthPayments.map((p) => ({
        'التاريخ': p.date, 'المريض': p.patientName, 'البيان': p.description, 'المدفوع': p.paidAmount, 'المتبقي': p.remainingAmount,
      }));
    } else if (reportType === 'expenses') {
      rows = monthExpenses.map((e) => ({
        'التاريخ': e.date, 'الوصف': e.title, 'التصنيف': e.category, 'المبلغ': e.amount,
      }));
    } else if (reportType === 'pending') {
      rows = pendingPayments.map((p) => ({
        'التاريخ': p.date, 'المريض': p.patientName, 'الكود': p.patientCode, 'المتبقي': p.remainingAmount,
      }));
    } else {
      rows = [{
        'الشهر': monthFilter,
        'إجمالي المرضى': patients.filter((p) => !p.archived).length,
        'حجوزات الشهر': monthAppts.length,
        'الزيارات الطبية': monthVisits.length,
        'إجمالي الإيرادات': totalRev,
        'إجمالي المصروفات': totalExp,
        'صافي الربح': totalRev - totalExp,
        'الحسابات المتبقية': totalPending,
      }];
    }

    exportToExcel(rows, filename, 'تقرير');
    toast.success('تم تصدير التقرير بصيغة Excel بنجاح');
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Controls */}
      <div className="no-print clinic-card p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="clinic-input !w-auto text-xs font-bold"
          />
          <button type="button" onClick={() => setMonthFilter(getCurrentMonthISO())} className="clinic-btn-secondary text-xs !py-2">
            الشهر الحالي
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={handleExportExcel} className="clinic-btn-secondary">
            <Download className="w-4 h-4" />
            <span>تصدير Excel</span>
          </button>
          <button type="button" onClick={() => window.print()} className="clinic-btn-primary">
            <Printer className="w-4 h-4" />
            <span>طباعة / PDF</span>
          </button>
        </div>
      </div>

      {/* Report Selector Tabs */}
      <div className="no-print flex flex-wrap gap-2">
        {REPORT_TYPES.map((rt) => {
          const Icon = rt.icon;
          const active = reportType === rt.id;
          return (
            <button
              key={rt.id}
              type="button"
              onClick={() => setReportType(rt.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                active
                  ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-primary)] shadow-sm'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-color)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{rt.label}</span>
            </button>
          );
        })}
      </div>

      {/* Printable Report Sheet */}
      <div className="clinic-card p-6 space-y-5 print-sheet">
        <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-4">
          <div>
            <h2 className="text-xl font-extrabold text-[var(--text-primary)]">
              {REPORT_TYPES.find((r) => r.id === reportType)?.label}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {settings.clinicName} • الفترة: {monthFilter} • تاريخ الإصدار: {getTodayISO()}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard title="إيرادات الشهر" value={formatCurrency(totalRev, settings.currency)} accent="emerald" icon={Wallet} />
          <StatCard title="مصروفات الشهر" value={formatCurrency(totalExp, settings.currency)} accent="rose" icon={Receipt} />
          <StatCard title="صافي الربح" value={formatCurrency(totalRev - totalExp, settings.currency)} accent="teal" icon={BarChart3} />
          <StatCard title="حجوزات الشهر" value={monthAppts.length} accent="blue" icon={CalendarDays} />
        </div>

        {reportType === 'pending' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[var(--bg-subtle)] text-xs text-[var(--text-secondary)]">
                <tr>
                  <th className="py-2.5 px-3 text-right">المريض</th>
                  <th className="py-2.5 px-3 text-right">التاريخ</th>
                  <th className="py-2.5 px-3 text-right">البيان</th>
                  <th className="py-2.5 px-3 text-right">المبلغ المتبقي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {pendingPayments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 px-3 font-bold">{p.patientName} ({p.patientCode})</td>
                    <td className="py-2.5 px-3">{p.date}</td>
                    <td className="py-2.5 px-3">{p.description}</td>
                    <td className="py-2.5 px-3 font-extrabold text-rose-600">{formatCurrency(p.remainingAmount, settings.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {reportType === 'revenue' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[var(--bg-subtle)] text-xs text-[var(--text-secondary)]">
                <tr>
                  <th className="py-2.5 px-3 text-right">التاريخ</th>
                  <th className="py-2.5 px-3 text-right">المريض</th>
                  <th className="py-2.5 px-3 text-right">البيان</th>
                  <th className="py-2.5 px-3 text-right">المدفوع</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {monthPayments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 px-3">{p.date}</td>
                    <td className="py-2.5 px-3 font-bold">{p.patientName}</td>
                    <td className="py-2.5 px-3">{p.description}</td>
                    <td className="py-2.5 px-3 font-extrabold text-emerald-600">{formatCurrency(p.paidAmount, settings.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {reportType === 'expenses' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[var(--bg-subtle)] text-xs text-[var(--text-secondary)]">
                <tr>
                  <th className="py-2.5 px-3 text-right">التاريخ</th>
                  <th className="py-2.5 px-3 text-right">الوصف</th>
                  <th className="py-2.5 px-3 text-right">التصنيف</th>
                  <th className="py-2.5 px-3 text-right">المبلغ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {monthExpenses.map((e) => (
                  <tr key={e.id}>
                    <td className="py-2.5 px-3">{e.date}</td>
                    <td className="py-2.5 px-3 font-bold">{e.title}</td>
                    <td className="py-2.5 px-3">{e.category}</td>
                    <td className="py-2.5 px-3 font-extrabold text-rose-600">{formatCurrency(e.amount, settings.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {(reportType === 'overview' || reportType === 'patients' || reportType === 'appointments' || reportType === 'visits') && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-color)] p-4">
              <p className="text-xs font-bold text-[var(--text-secondary)]">إجمالي المرضى النشطين</p>
              <p className="text-2xl font-extrabold mt-1">{patients.filter((p) => !p.archived).length}</p>
            </div>
            <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-color)] p-4">
              <p className="text-xs font-bold text-[var(--text-secondary)]">الزيارات الطبية في الشهر</p>
              <p className="text-2xl font-extrabold mt-1">{monthVisits.length}</p>
            </div>
            <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-color)] p-4">
              <p className="text-xs font-bold text-[var(--text-secondary)]">إجمالي المبالغ المتبقية</p>
              <p className="text-2xl font-extrabold mt-1 text-amber-600">{formatCurrency(totalPending, settings.currency)}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
