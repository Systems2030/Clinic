import { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FileText,
  Plus,
  Printer,
  Trash2,
  Search,
  Stethoscope,
  Lock,
  Pill,
} from 'lucide-react';
import { useClinicData } from '../contexts/ClinicDataContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { COLLECTIONS, createDocument, deleteDocument } from '../firebase/services';
import { getTodayISO, formatArabicDateShort } from '../utils/formatters';
import { Modal } from '../components/Modal';
import { EmptyState, PageLoader } from '../components/UI';

const EMPTY_MED = { name: '', dosage: '', frequency: '', duration: '', instructions: '' };

export function PrescriptionsPage() {
  const { patients, prescriptions, settings, syncLoading } = useClinicData();
  const { permissions, profile } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [queryText, setQueryText] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [printRx, setPrintRx] = useState(null);
  const [patientId, setPatientId] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [notes, setNotes] = useState('');
  const [medications, setMedications] = useState([{ ...EMPTY_MED }]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (searchParams.get('new') === '1' && permissions.canWriteMedical) {
      setPatientId(searchParams.get('patientId') || '');
      setDate(getTodayISO());
      setNotes('');
      setMedications([{ ...EMPTY_MED }]);
      setModalOpen(true);
      searchParams.delete('new');
      searchParams.delete('patientId');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, permissions.canWriteMedical]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return prescriptions.filter((rx) => {
      if (!q) return true;
      return (
        rx.patientName?.toLowerCase().includes(q) ||
        rx.patientCode?.toLowerCase().includes(q) ||
        (rx.medications || []).some((m) => m.name?.toLowerCase().includes(q))
      );
    });
  }, [prescriptions, queryText]);

  const updateMed = (idx, field, value) => {
    setMedications((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: value } : m)));
  };

  const addMedRow = () => setMedications((prev) => [...prev, { ...EMPTY_MED }]);
  const removeMedRow = (idx) => {
    setMedications((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const validMeds = medications.filter((m) => m.name.trim());
    if (!patientId || !validMeds.length) {
      toast.error('يرجى اختيار المريض وإضافة دواء واحد على الأقل');
      return;
    }
    setSaving(true);
    try {
      const patient = patients.find((p) => p.id === patientId);
      const data = {
        patientId,
        patientName: patient?.fullName || '',
        patientCode: patient?.code || '',
        patientAge: patient?.age || '',
        doctorId: profile?.uid || '',
        doctorName: profile?.displayName || 'الطبيب',
        doctorSpecialty: profile?.specialty || settings.doctorTitle || '',
        date,
        medications: validMeds,
        notes: notes.trim(),
      };
      const id = await createDocument(COLLECTIONS.PRESCRIPTIONS, data);
      toast.success('تم حفظ الروشتة الطبية بنجاح');
      setModalOpen(false);
      setPrintRx({ id, ...data });
    } catch (err) {
      toast.error(err?.message || 'تعذر حفظ الروشتة');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rx) => {
    if (!window.confirm('هل أنت متأكد من حذف هذه الروشتة؟')) return;
    try {
      await deleteDocument(COLLECTIONS.PRESCRIPTIONS, rx.id);
      toast.success('تم حذف الروشتة');
    } catch (err) {
      toast.error(err?.message || 'تعذر حذف الروشتة');
    }
  };

  if (!permissions.canViewMedical) {
    return (
      <div className="clinic-card p-10">
        <EmptyState
          icon={Lock}
          title="غير مصرح لك بعرض الروشتات الطبية"
          description="الروشتات محمية بصلاحيات المستخدمين."
        />
      </div>
    );
  }

  if (syncLoading) return <PageLoader label="جاري تحميل الروشتات الطبية..." />;

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Toolbar */}
      <div className="no-print clinic-card p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="بحث باسم المريض أو الدواء..."
            className="clinic-input pr-10"
          />
        </div>
        {permissions.canWriteMedical && (
          <button
            type="button"
            onClick={() => {
              setPatientId('');
              setDate(getTodayISO());
              setNotes('');
              setMedications([{ ...EMPTY_MED }]);
              setModalOpen(true);
            }}
            className="clinic-btn-primary"
          >
            <Plus className="w-4 h-4" />
            <span>إنشاء روشتة جديدة</span>
          </button>
        )}
      </div>

      {/* Prescriptions Grid */}
      <div className="no-print">
        {filtered.length ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filtered.map((rx) => (
              <div key={rx.id} className="clinic-card p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-extrabold">{rx.patientName}</h3>
                      <span className="rounded-lg bg-[var(--brand-primary-light)] text-[var(--brand-primary)] px-2 py-0.5 text-[11px] font-bold">
                        {rx.patientCode}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      {formatArabicDateShort(rx.date)} • {rx.doctorName}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPrintRx(rx)}
                      className="clinic-btn-secondary !py-1.5 !px-3 text-xs"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>طباعة / PDF</span>
                    </button>
                    {permissions.isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleDelete(rx)}
                        className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <ul className="space-y-2 bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-xl p-3">
                  {(rx.medications || []).map((m, i) => (
                    <li key={i} className="text-sm flex items-start gap-2">
                      <Pill className="w-4 h-4 text-[var(--brand-primary)] shrink-0 mt-0.5" />
                      <div>
                        <p className="font-extrabold">{m.name}</p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {[m.dosage, m.frequency, m.duration, m.instructions].filter(Boolean).join(' • ')}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>

                {rx.notes && (
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">
                    <strong>تعليمات:</strong> {rx.notes}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="clinic-card">
            <EmptyState
              icon={FileText}
              title="لا توجد روشتات طبية مسجلة"
              description="أنشئ روشتة إلكترونية احترافية جاهزة للطباعة أو الحفظ بصيغة PDF."
            />
          </div>
        )}
      </div>

      {/* Create Prescription Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="إنشاء روشتة طبية إلكترونية"
        size="xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="clinic-label">المريض *</label>
              <select
                required
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                className="clinic-input"
              >
                <option value="">اختر المريض...</option>
                {patients.filter((p) => !p.archived).map((p) => (
                  <option key={p.id} value={p.id}>{p.code} — {p.fullName}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="clinic-label">التاريخ</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="clinic-input"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="clinic-label mb-0">الأدوية والجرعات</label>
              <button type="button" onClick={addMedRow} className="text-xs font-extrabold text-[var(--brand-primary)] hover:underline">
                + إضافة دواء آخر
              </button>
            </div>
            {medications.map((m, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-color)]"
              >
                <input
                  type="text"
                  placeholder="اسم الدواء *"
                  value={m.name}
                  onChange={(e) => updateMed(idx, 'name', e.target.value)}
                  className="clinic-input sm:col-span-3"
                />
                <input
                  type="text"
                  placeholder="الجرعة (مثال: 500mg)"
                  value={m.dosage}
                  onChange={(e) => updateMed(idx, 'dosage', e.target.value)}
                  className="clinic-input sm:col-span-2"
                />
                <input
                  type="text"
                  placeholder="عدد المرات"
                  value={m.frequency}
                  onChange={(e) => updateMed(idx, 'frequency', e.target.value)}
                  className="clinic-input sm:col-span-2"
                />
                <input
                  type="text"
                  placeholder="المدة"
                  value={m.duration}
                  onChange={(e) => updateMed(idx, 'duration', e.target.value)}
                  className="clinic-input sm:col-span-2"
                />
                <div className="sm:col-span-3 flex items-center gap-1.5">
                  <input
                    type="text"
                    placeholder="تعليمات الاستخدام"
                    value={m.instructions}
                    onChange={(e) => updateMed(idx, 'instructions', e.target.value)}
                    className="clinic-input"
                  />
                  {medications.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeMedRow(idx)}
                      className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div>
            <label className="clinic-label">ملاحظات وتوصيات إضافية</label>
            <textarea
              rows="2"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="ملاحظات عامة للمريض..."
              className="clinic-input"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-color)]">
            <button type="button" onClick={() => setModalOpen(false)} className="clinic-btn-secondary">إلغاء</button>
            <button type="submit" disabled={saving} className="clinic-btn-primary">
              {saving ? 'جاري الحفظ...' : 'حفظ ومعاينة الطباعة'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Printable Prescription Preview Modal */}
      {printRx && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
          <div className="w-full max-w-2xl bg-white text-slate-900 rounded-2xl shadow-2xl overflow-hidden print-sheet">
            <div className="no-print flex items-center justify-between px-5 py-3 bg-slate-100 border-b">
              <span className="text-sm font-bold">معاينة الروشتة الطبية</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="clinic-btn-primary !py-1.5 text-xs"
                >
                  <Printer className="w-4 h-4" />
                  <span>طباعة / حفظ PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintRx(null)}
                  className="clinic-btn-secondary !py-1.5 text-xs !bg-white !text-slate-700"
                >
                  إغلاق
                </button>
              </div>
            </div>

            <div className="p-8 space-y-6" dir="rtl">
              <div className="flex items-start justify-between border-b-2 border-[#0e7680] pb-4">
                <div>
                  <h2 className="text-2xl font-extrabold text-[#0a545c]">{settings.clinicName}</h2>
                  <p className="text-sm font-bold text-slate-700 mt-1">{printRx.doctorName}</p>
                  <p className="text-xs text-slate-500">{printRx.doctorSpecialty || settings.doctorTitle}</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-[#0e7680] text-white flex items-center justify-center">
                  <Stethoscope className="w-6 h-6" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs bg-slate-50 rounded-xl p-3 border border-slate-200">
                <div><span className="text-slate-500">المريض:</span> <strong>{printRx.patientName}</strong></div>
                <div><span className="text-slate-500">الكود:</span> <strong>{printRx.patientCode}</strong></div>
                <div><span className="text-slate-500">التاريخ:</span> <strong>{formatArabicDateShort(printRx.date)}</strong></div>
              </div>

              <div className="space-y-4 min-h-[240px]">
                <p className="text-3xl font-serif font-bold text-[#0e7680]">Rx</p>
                <ul className="space-y-3">
                  {(printRx.medications || []).map((m, i) => (
                    <li key={i} className="border-b border-dashed border-slate-200 pb-2.5">
                      <p className="font-extrabold text-base text-slate-900">
                        {i + 1}. {m.name} {m.dosage && <span className="text-sm font-semibold text-slate-600">({m.dosage})</span>}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {[m.frequency, m.duration, m.instructions].filter(Boolean).join(' — ')}
                      </p>
                    </li>
                  ))}
                </ul>
                {printRx.notes && (
                  <div className="pt-2 text-xs text-slate-700 bg-teal-50/60 p-3 rounded-lg border border-teal-100">
                    <strong>ملاحظات:</strong> {printRx.notes}
                  </div>
                )}
              </div>

              <div className="border-t border-slate-200 pt-3 flex items-center justify-between text-[11px] text-slate-500">
                <span>{settings.prescriptionFooter}</span>
                <span>{settings.phone || settings.address}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
