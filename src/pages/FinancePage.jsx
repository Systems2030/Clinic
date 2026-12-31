import { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Wallet,
  Plus,
  Printer,
  Trash2,
  Search,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Download,
} from 'lucide-react';
import { useClinicData } from '../contexts/ClinicDataContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { COLLECTIONS, createDocument, deleteDocument, updateDocument } from '../firebase/services';
import {
  getTodayISO,
  formatArabicDateShort,
  formatCurrency,
  PAYMENT_METHODS,
  exportToExcel,
} from '../utils/formatters';
import { Modal } from '../components/Modal';
import { EmptyState, PageLoader, StatCard } from '../components/UI';

export function FinancePage() {
  const { patients, payments, settings, stats, syncLoading } = useClinicData();
  const { permissions, profile } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [queryText, setQueryText] = useState('');
  const [filterType, setFilterType] = useState('all'); // all | paid | pending
  const [modalOpen, setModalOpen] = useState(false);
  const [receiptPay, setReceiptPay] = useState(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    patientId: '',
    date: getTodayISO(),
    description: 'كشف طبي',
    totalAmount: String(settings.defaultFee || 300),
    discount: '0',
    paidAmount: String(settings.defaultFee || 300),
    paymentMethod: 'cash',
    notes: '',
  });

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setForm((prev) => ({
        ...prev,
        patientId: searchParams.get('patientId') || '',
        totalAmount: String(settings.defaultFee || 300),
        paidAmount: String(settings.defaultFee || 300),
      }));
      setModalOpen(true);
      searchParams.delete('new');
      searchParams.delete('patientId');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, settings.defaultFee]);

  const netTotal = Math.max(0, Number(form.totalAmount || 0) - Number(form.discount || 0));
  const remainingPreview = Math.max(0, netTotal - Number(form.paidAmount || 0));

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return payments.filter((p) => {
      if (filterType === 'pending' && Number(p.remainingAmount || 0) <= 0) return false;
      if (filterType === 'paid' && Number(p.remainingAmount || 0) > 0) return false;
      if (!q) return true;
      return (
        p.patientName?.toLowerCase().includes(q) ||
        p.patientCode?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q)
      );
    });
  }, [payments, queryText, filterType]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.patientId) {
      toast.error('يرجى اختيار المريض');
      return;
    }
    setSaving(true);
    try {
      const patient = patients.find((p) => p.id === form.patientId);
      const data = {
        patientId: form.patientId,
        patientName: patient?.fullName || '',
        patientCode: patient?.code || '',
        date: form.date,
        description: form.description.trim() || 'كشف طبي',
        totalAmount: Number(form.totalAmount || 0),
        discount: Number(form.discount || 0),
        netAmount: netTotal,
        paidAmount: Number(form.paidAmount || 0),
        remainingAmount: remainingPreview,
        paymentMethod: form.paymentMethod,
        notes: form.notes.trim(),
        recordedBy: profile?.displayName || '',
      };
      const id = await createDocument(COLLECTIONS.PAYMENTS, data);
      toast.success('تم تسجيل الدفعة بنجاح');
      setModalOpen(false);
      setReceiptPay({ id, ...data });
    } catch (err) {
      toast.error(err?.message || 'تعذر تسجيل الدفعة');
    } finally {
      setSaving(false);
    }
  };

  const settleRemaining = async (pay) => {
    if (!window.confirm(`تحصيل المبلغ المتبقي (${formatCurrency(pay.remainingAmount, settings.currency)}) بالكامل؟`)) return;
    try {
      const newPaid = Number(pay.paidAmount || 0) + Number(pay.remainingAmount || 0);
      await updateDocument(COLLECTIONS.PAYMENTS, pay.id, {
        paidAmount: newPaid,
        remainingAmount: 0,
      });
      toast.success('تم تحصيل المتبقي بنجاح');
    } catch (err) {
      toast.error(err?.message || 'تعذر التحديث');
    }
  };

  const handleDelete = async (pay) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا الإيصال؟')) return;
    try {
      await deleteDocument(COLLECTIONS.PAYMENTS, pay.id);
      toast.success('تم حذف السجل المالي');
    } catch (err) {
      toast.error(err?.message || 'تعذر الحذف');
    }
  };

  const handleExport = () => {
    const rows = filtered.map((p) => ({
      'التاريخ': p.date,
      'المريض': p.patientName,
      'الكود': p.patientCode,
      'البيان': p.description,
      'الإجمالي': p.totalAmount,
      'الخصم': p.discount,
      'المدفوع': p.paidAmount,
      'المتبقي': p.remainingAmount,
      'طريقة الدفع': PAYMENT_METHODS.find((m) => m.value === p.paymentMethod)?.label || p.paymentMethod,
    }));
    exportToExcel(rows, `payments-${getTodayISO()}.xlsx`, 'المدفوعات');
    toast.success('تم تصدير كشف الحسابات');
  };

  if (syncLoading) return <PageLoader label="جاري تحميل البيانات المالية..." />;

  return (
    <div className="space-y-5 animate-fade-in">
      {/* KPI Cards */}
      <div className="no-print grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard
          title="إيرادات اليوم"
          value={formatCurrency(stats.todayRevenue, settings.currency)}
          icon={Wallet}
          accent="teal"
        />
        <StatCard
          title="إيرادات الشهر"
          value={formatCurrency(stats.monthRevenue, settings.currency)}
          icon={TrendingUp}
          accent="emerald"
        />
        <StatCard
          title="المبالغ المتبقية"
          value={formatCurrency(stats.totalPending, settings.currency)}
          icon={AlertCircle}
          accent="amber"
        />
        <StatCard
          title="صافي الشهر (بعد المصروفات)"
          value={formatCurrency(stats.netMonth, settings.currency)}
          icon={CheckCircle2}
          accent="indigo"
        />
      </div>

      {/* Toolbar */}
      <div className="no-print clinic-card p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="بحث باسم المريض أو الكود..."
              className="clinic-input pr-10"
            />
          </div>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="clinic-input !w-auto text-xs font-bold"
          >
            <option value="all">جميع الإيصالات</option>
            <option value="paid">مدفوع بالكامل</option>
            <option value="pending">يوجد متبقي</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={handleExport} className="clinic-btn-secondary">
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Excel</span>
          </button>
          {permissions.canManageFinance && (
            <button
              type="button"
              onClick={() => {
                setForm({
                  patientId: '',
                  date: getTodayISO(),
                  description: 'كشف طبي',
                  totalAmount: String(settings.defaultFee || 300),
                  discount: '0',
                  paidAmount: String(settings.defaultFee || 300),
                  paymentMethod: 'cash',
                  notes: '',
                });
                setModalOpen(true);
              }}
              className="clinic-btn-primary"
            >
              <Plus className="w-4 h-4" />
              <span>تسجيل دفعة جديدة</span>
            </button>
          )}
        </div>
      </div>

      {/* Payments Table */}
      <div className="no-print clinic-card overflow-hidden">
        {filtered.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[var(--bg-subtle)] border-b border-[var(--border-color)] text-xs text-[var(--text-secondary)]">
                <tr>
                  <th className="py-3 px-4 text-right font-bold">التاريخ</th>
                  <th className="py-3 px-4 text-right font-bold">المريض</th>
                  <th className="py-3 px-4 text-right font-bold">البيان</th>
                  <th className="py-3 px-4 text-right font-bold">المدفوع</th>
                  <th className="py-3 px-4 text-right font-bold">المتبقي</th>
                  <th className="py-3 px-4 text-right font-bold">الطريقة</th>
                  <th className="py-3 px-4 text-center font-bold">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {filtered.map((p) => {
                  const methodLabel =
                    PAYMENT_METHODS.find((m) => m.value === p.paymentMethod)?.label || p.paymentMethod;
                  return (
                    <tr key={p.id} className="hover:bg-[var(--bg-subtle)]">
                      <td className="py-3 px-4 text-xs text-[var(--text-secondary)]">
                        {formatArabicDateShort(p.date)}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-bold">{p.patientName}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">{p.patientCode}</p>
                      </td>
                      <td className="py-3 px-4">{p.description}</td>
                      <td className="py-3 px-4 font-extrabold text-emerald-600">
                        {formatCurrency(p.paidAmount, settings.currency)}
                      </td>
                      <td className="py-3 px-4">
                        {Number(p.remainingAmount || 0) > 0 ? (
                          <span className="font-extrabold text-rose-600">
                            {formatCurrency(p.remainingAmount, settings.currency)}
                          </span>
                        ) : (
                          <span className="rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 px-2 py-0.5 text-[11px] font-bold">
                            مسدد
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs">{methodLabel}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-1">
                          {Number(p.remainingAmount || 0) > 0 && permissions.canManageFinance && (
                            <button
                              type="button"
                              onClick={() => settleRemaining(p)}
                              title="تحصيل المتبقي"
                              className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/30"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setReceiptPay(p)}
                            title="طباعة إيصال"
                            className="p-2 rounded-lg text-[var(--brand-primary)] hover:bg-[var(--brand-primary-light)]"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          {permissions.isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDelete(p)}
                              title="حذف"
                              className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={Wallet}
            title="لا توجد مدفوعات مسجلة"
            description="سجل أول دفعة كشف لطباعة الإيصال ومتابعة الإيرادات."
          />
        )}
      </div>

      {/* Add Payment Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="تسجيل دفعة / قيمة كشف"
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="clinic-label">المريض *</label>
              <select
                required
                value={form.patientId}
                onChange={(e) => setForm({ ...form, patientId: e.target.value })}
                className="clinic-input"
              >
                <option value="">اختر المريض...</option>
                {patients.filter((p) => !p.archived).map((p) => (
                  <option key={p.id} value={p.id}>{p.code} — {p.fullName}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="clinic-label">البيان</label>
              <input
                type="text"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="clinic-input"
              />
            </div>
            <div>
              <label className="clinic-label">التاريخ</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="clinic-input"
              />
            </div>
            <div>
              <label className="clinic-label">قيمة الكشف</label>
              <input
                type="number"
                min="0"
                step="any"
                value={form.totalAmount}
                onChange={(e) => setForm({ ...form, totalAmount: e.target.value })}
                className="clinic-input"
              />
            </div>
            <div>
              <label className="clinic-label">الخصم</label>
              <input
                type="number"
                min="0"
                step="any"
                value={form.discount}
                onChange={(e) => setForm({ ...form, discount: e.target.value })}
                className="clinic-input"
              />
            </div>
            <div>
              <label className="clinic-label">المبلغ المدفوع</label>
              <input
                type="number"
                min="0"
                step="any"
                value={form.paidAmount}
                onChange={(e) => setForm({ ...form, paidAmount: e.target.value })}
                className="clinic-input"
              />
            </div>
            <div>
              <label className="clinic-label">طريقة الدفع</label>
              <select
                value={form.paymentMethod}
                onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                className="clinic-input"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-color)] p-3 flex items-center justify-between text-sm">
            <span>الصافي: <strong>{formatCurrency(netTotal, settings.currency)}</strong></span>
            <span>المتبقي: <strong className={remainingPreview > 0 ? 'text-rose-600' : 'text-emerald-600'}>{formatCurrency(remainingPreview, settings.currency)}</strong></span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-color)]">
            <button type="button" onClick={() => setModalOpen(false)} className="clinic-btn-secondary">إلغاء</button>
            <button type="submit" disabled={saving} className="clinic-btn-primary">
              {saving ? 'جاري الحفظ...' : 'حفظ وطباعة الإيصال'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Printable Payment Receipt */}
      {receiptPay && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
          <div className="w-full max-w-md bg-white text-slate-900 rounded-2xl shadow-2xl overflow-hidden print-sheet">
            <div className="no-print flex items-center justify-between px-4 py-3 bg-slate-100 border-b">
              <span className="text-sm font-bold">إيصال دفع</span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => window.print()} className="clinic-btn-primary !py-1.5 text-xs">
                  <Printer className="w-4 h-4" />
                  <span>طباعة</span>
                </button>
                <button type="button" onClick={() => setReceiptPay(null)} className="clinic-btn-secondary !py-1.5 text-xs !bg-white !text-slate-700">
                  إغلاق
                </button>
              </div>
            </div>
            <div className="p-6 space-y-4 text-sm" dir="rtl">
              <div className="text-center border-b border-dashed border-slate-300 pb-3">
                <h3 className="text-xl font-extrabold text-[#0a545c]">{settings.clinicName}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{settings.address || ''} {settings.phone ? `• ${settings.phone}` : ''}</p>
                <p className="text-xs font-bold text-slate-700 mt-2">إيصال استلام نقدية</p>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between"><span>المريض:</span><strong>{receiptPay.patientName}</strong></div>
                <div className="flex justify-between"><span>الكود:</span><strong>{receiptPay.patientCode}</strong></div>
                <div className="flex justify-between"><span>التاريخ:</span><strong>{formatArabicDateShort(receiptPay.date)}</strong></div>
                <div className="flex justify-between"><span>البيان:</span><strong>{receiptPay.description}</strong></div>
              </div>
              <div className="border-t border-b border-dashed border-slate-300 py-3 space-y-1.5 text-xs">
                <div className="flex justify-between"><span>قيمة الكشف:</span><span>{formatCurrency(receiptPay.totalAmount, settings.currency)}</span></div>
                <div className="flex justify-between"><span>الخصم:</span><span>{formatCurrency(receiptPay.discount, settings.currency)}</span></div>
                <div className="flex justify-between text-sm font-extrabold text-emerald-700"><span>المدفوع:</span><span>{formatCurrency(receiptPay.paidAmount, settings.currency)}</span></div>
                <div className="flex justify-between font-bold text-rose-600"><span>المتبقي:</span><span>{formatCurrency(receiptPay.remainingAmount, settings.currency)}</span></div>
              </div>
              <p className="text-center text-[11px] text-slate-500">شكراً لزيارتكم — نتمنى لكم دوام الصحة والعافية</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
