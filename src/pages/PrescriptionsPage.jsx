import { useState, useMemo, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FileText,
  Plus,
  Printer,
  Trash2,
  Search,
  Lock,
  Pill,
  Stethoscope,
  User,
  Calendar,
  Eye,
  Download,
  MessageCircle,
  Loader2,
} from 'lucide-react';
import { useClinicData } from '../contexts/ClinicDataContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { COLLECTIONS, createDocument, deleteDocument } from '../firebase/services';
import { getTodayISO, formatArabicDateShort } from '../utils/formatters';
import {
  downloadPrescriptionPdf,
  sendPrescriptionViaWhatsApp,
} from '../utils/prescriptionActions';
import { Modal } from '../components/Modal';
import { EmptyState, PageLoader } from '../components/UI';
import { PrescriptionSheet } from '../components/PrescriptionSheet';

const EMPTY_MED = { name: '', dosage: '', frequency: '', duration: '', instructions: '' };

export function PrescriptionsPage() {
  const { patients, prescriptions, doctors, settings, syncLoading } = useClinicData();
  const { permissions, profile } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [queryText, setQueryText] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [printRx, setPrintRx] = useState(null);
  const [patientId, setPatientId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [notes, setNotes] = useState('');
  const [medications, setMedications] = useState([{ ...EMPTY_MED }]);
  const [saving, setSaving] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [sendingWa, setSendingWa] = useState(false);

  const printSheetRef = useRef(null);

  const defaultDoctorId = useMemo(() => {
    const myId = profile?.uid || profile?.id;
    if (myId && doctors.some((d) => (d.uid || d.id) === myId)) return myId;
    return doctors[0]?.uid || doctors[0]?.id || myId || '';
  }, [doctors, profile]);

  const openCreateModal = (preselectedPatientId = '') => {
    setPatientId(preselectedPatientId);
    setDoctorId(defaultDoctorId);
    setDate(getTodayISO());
    setNotes('');
    setMedications([{ ...EMPTY_MED }]);
    setModalOpen(true);
  };

  useEffect(() => {
    if (searchParams.get('new') === '1' && permissions.canWriteMedical) {
      openCreateModal(searchParams.get('patientId') || '');
      searchParams.delete('new');
      searchParams.delete('patientId');
      setSearchParams(searchParams, { replace: true });
    }
    const openId = searchParams.get('open');
    if (openId && prescriptions.length) {
      const found = prescriptions.find((rx) => rx.id === openId);
      if (found) setPrintRx(found);
      searchParams.delete('open');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, permissions.canWriteMedical, defaultDoctorId, prescriptions]);

  const selectedPatient = useMemo(
    () => patients.find((p) => p.id === patientId) || null,
    [patients, patientId]
  );

  const selectedDoctor = useMemo(() => {
    if (!doctorId) return profile || doctors[0] || null;
    return doctors.find((d) => (d.uid || d.id) === doctorId) || profile || null;
  }, [doctors, doctorId, profile]);

  const resolvePatientPhone = (rx) => {
    if (rx?.patientPhone) return rx.patientPhone;
    const match = patients.find((p) => p.id === rx?.patientId);
    return match?.phone || '';
  };

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return prescriptions.filter((rx) => {
      if (!q) return true;
      return (
        rx.patientName?.toLowerCase().includes(q) ||
        rx.patientCode?.toLowerCase().includes(q) ||
        rx.doctorName?.toLowerCase().includes(q) ||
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
      const data = {
        patientId,
        patientName: selectedPatient?.fullName || '',
        patientCode: selectedPatient?.code || '',
        patientPhone: selectedPatient?.phone || '',
        patientAge: selectedPatient?.age || '',
        patientGender: selectedPatient?.gender || '',
        doctorId: selectedDoctor?.uid || selectedDoctor?.id || profile?.uid || '',
        doctorName: selectedDoctor?.displayName || profile?.displayName || 'الطبيب',
        doctorSpecialty: selectedDoctor?.specialty || settings.doctorTitle || '',
        doctorEmail: selectedDoctor?.email || '',
        doctorPhone: selectedDoctor?.phone || '',
        date,
        medications: validMeds,
        notes: notes.trim(),
      };
      const id = await createDocument(COLLECTIONS.PRESCRIPTIONS, data);
      toast.success('تم حفظ الروشتة في ملف المريض بنجاح');
      setModalOpen(false);
      setPrintRx({ id, ...data });
    } catch (err) {
      toast.error(err?.message || 'تعذر حفظ الروشتة');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!printRx || !printSheetRef.current) return;
    setExportingPdf(true);
    try {
      const filename = await downloadPrescriptionPdf(printSheetRef.current, printRx);
      toast.success(`تم تحميل ملف PDF: ${filename}`);
    } catch (err) {
      toast.error(err?.message || 'تعذر إنشاء ملف PDF');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleSendWhatsApp = async () => {
    if (!printRx) return;
    const phone = resolvePatientPhone(printRx);
    setSendingWa(true);
    try {
      const result = await sendPrescriptionViaWhatsApp({
        element: printSheetRef.current,
        rx: printRx,
        phone,
        clinicName: settings.clinicName,
      });
      if (result.method === 'share') {
        toast.success('تم فتح مشاركة الروشتة (PDF)');
      } else if (result.method === 'downloaded_no_phone') {
        toast.info('تم تحميل PDF. لا يوجد رقم هاتف مسجل لهذا المريض');
      } else if (result.method === 'whatsapp_and_download') {
        toast.success('تم تحميل PDF وفتح واتساب برقم المريض — أرفق الملف واضغط إرسال');
      }
    } catch (err) {
      toast.error(err?.message || 'تعذر تجهيز الإرسال عبر واتساب');
    } finally {
      setSendingWa(false);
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

  const activePhone = printRx ? resolvePatientPhone(printRx) : '';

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
            placeholder="بحث باسم المريض أو الطبيب أو الدواء..."
            className="clinic-input pr-10"
          />
        </div>
        {permissions.canWriteMedical && (
          <button
            type="button"
            onClick={() => openCreateModal()}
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
              <div key={rx.id} className="clinic-card clinic-card-hover p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-extrabold text-[var(--text-primary)]">{rx.patientName}</h3>
                      <span className="rounded-lg bg-[var(--brand-primary-light)] text-[var(--brand-primary)] px-2 py-0.5 text-[11px] font-bold">
                        {rx.patientCode}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-[var(--text-secondary)] mt-1 flex items-center gap-1.5 flex-wrap">
                      <span>{formatArabicDateShort(rx.date)}</span>
                      <span>•</span>
                      <span className="text-[var(--brand-primary)]">{rx.doctorName}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPrintRx(rx)}
                      className="clinic-btn-secondary !py-1.5 !px-3 text-xs"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>طباعة / PDF / واتساب</span>
                    </button>
                    {permissions.isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleDelete(rx)}
                        title="حذف الروشتة"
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
                        <p className="font-extrabold">
                          {m.name} {m.dosage && <span className="text-xs font-bold text-[var(--brand-primary)]">({m.dosage})</span>}
                        </p>
                        {(m.frequency || m.duration || m.instructions) && (
                          <p className="text-xs text-[var(--text-secondary)]">
                            {[m.frequency, m.duration, m.instructions].filter(Boolean).join(' • ')}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>

                {rx.notes && (
                  <p className="text-xs font-semibold text-[var(--text-secondary)] bg-[var(--bg-subtle)]/60 rounded-lg px-3 py-2 border border-[var(--border-color)]">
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
              description="أنشئ روشتة إلكترونية احترافية مع معاينة حية مباشرة وإرسالها PDF عبر واتساب."
              action={
                permissions.canWriteMedical && (
                  <button type="button" onClick={() => openCreateModal()} className="clinic-btn-primary">
                    <Plus className="w-4 h-4" />
                    <span>إنشاء روشتة جديدة</span>
                  </button>
                )
              }
            />
          </div>
        )}
      </div>

      {/* Create Prescription Modal — Side-by-Side Editor + Live Preview */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="إنشاء روشتة طبية إلكترونية"
        subtitle="تُحفظ تلقائياً في ملف المريض الشخصي — جاهزة للطباعة وتحميل PDF والإرسال عبر واتساب"
        size="2xl"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Right Column: Editor Form */}
          <form onSubmit={handleSave} className="lg:col-span-6 space-y-4">
            {/* Doctor & Patient Section */}
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-subtle)]/70 p-4 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="clinic-label flex items-center gap-1">
                    <Stethoscope className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                    <span>الطبيب المعالج</span>
                  </label>
                  <select
                    value={doctorId}
                    onChange={(e) => setDoctorId(e.target.value)}
                    className="clinic-input bg-[var(--bg-surface)]"
                  >
                    {doctors.map((d) => (
                      <option key={d.uid || d.id} value={d.uid || d.id}>
                        {d.displayName} {d.specialty ? `(${d.specialty})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="clinic-label flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                    <span>التاريخ</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="clinic-input bg-[var(--bg-surface)]"
                  />
                </div>
              </div>

              <div>
                <label className="clinic-label flex items-center gap-1">
                  <User className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                  <span>المريض *</span>
                </label>
                <select
                  required
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                  className="clinic-input bg-[var(--bg-surface)]"
                >
                  <option value="">اختر المريض لملء بياناته تلقائياً في الروشتة...</option>
                  {patients.filter((p) => !p.archived).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.fullName} {p.age ? `(${p.age} سنة)` : ''}
                    </option>
                  ))}
                </select>
                {selectedPatient && (
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-bold">
                    <span className="rounded-lg bg-[var(--brand-primary-light)] text-[var(--brand-primary)] px-2 py-0.5">
                      {selectedPatient.code}
                    </span>
                    {selectedPatient.phone && (
                      <span className="rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 px-2 py-0.5" dir="ltr">
                        {selectedPatient.phone}
                      </span>
                    )}
                    {selectedPatient.age && (
                      <span className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-color)] px-2 py-0.5">
                        {selectedPatient.age} سنة
                      </span>
                    )}
                    <span className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-color)] px-2 py-0.5">
                      {selectedPatient.gender === 'female' ? 'أنثى' : 'ذكر'}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Medications Builder */}
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-subtle)]/70 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <label className="clinic-label mb-0 flex items-center gap-1.5">
                  <Pill className="w-4 h-4 text-[var(--brand-primary)]" />
                  <span>الأدوية والجرعات</span>
                </label>
                <button
                  type="button"
                  onClick={addMedRow}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--brand-primary-light)] text-[var(--brand-primary)] px-2.5 py-1 text-xs font-extrabold hover:opacity-90 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة دواء</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {medications.map((m, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--brand-primary)]">
                        <span className="w-5 h-5 rounded-full bg-[var(--brand-primary)] text-white text-[10px] flex items-center justify-center">
                          {idx + 1}
                        </span>
                        دواء رقم {idx + 1}
                      </span>
                      {medications.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeMedRow(idx)}
                          title="حذف الدواء"
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="اسم الدواء * (مثال: دوليبران)"
                        value={m.name}
                        onChange={(e) => updateMed(idx, 'name', e.target.value)}
                        className="clinic-input sm:col-span-2"
                      />
                      <input
                        type="text"
                        placeholder="الجرعة (مثال: 1000mg)"
                        value={m.dosage}
                        onChange={(e) => updateMed(idx, 'dosage', e.target.value)}
                        className="clinic-input"
                      />
                      <input
                        type="text"
                        placeholder="عدد المرات (مثال: مرتين يومياً)"
                        value={m.frequency}
                        onChange={(e) => updateMed(idx, 'frequency', e.target.value)}
                        className="clinic-input"
                      />
                      <input
                        type="text"
                        placeholder="المدة (مثال: 7 أيام)"
                        value={m.duration}
                        onChange={(e) => updateMed(idx, 'duration', e.target.value)}
                        className="clinic-input"
                      />
                      <input
                        type="text"
                        placeholder="تعليمات (مثال: بعد الأكل)"
                        value={m.instructions}
                        onChange={(e) => updateMed(idx, 'instructions', e.target.value)}
                        className="clinic-input"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Notes */}
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-subtle)]/70 p-4 space-y-2">
              <label className="clinic-label mb-0">ملاحظات وتوصيات إضافية</label>
              <textarea
                rows="2"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="ملاحظات عامة للمريض أو تعليمات المتابعة..."
                className="clinic-input bg-[var(--bg-surface)]"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--border-color)]">
              <button type="button" onClick={() => setModalOpen(false)} className="clinic-btn-secondary">
                إلغاء
              </button>
              <button type="submit" disabled={saving} className="clinic-btn-primary !px-6">
                <Printer className="w-4 h-4" />
                <span>{saving ? 'جاري الحفظ...' : 'حفظ في ملف المريض والمعاينة'}</span>
              </button>
            </div>
          </form>

          {/* Left Column: Live Prescription Preview */}
          <div className="lg:col-span-6 lg:sticky lg:top-0 space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--brand-primary)]">
                <Eye className="w-4 h-4" />
                <span>معاينة حية للروشتة الطبية</span>
              </span>
              <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                تتحدث تلقائياً مع الكتابة
              </span>
            </div>
            <PrescriptionSheet
              compact
              doctorName={selectedDoctor?.displayName || profile?.displayName || ''}
              doctorSpecialty={selectedDoctor?.specialty || settings.doctorTitle || ''}
              doctorEmail={selectedDoctor?.email || ''}
              doctorPhone={selectedDoctor?.phone || ''}
              clinicName={settings.clinicName}
              clinicAddress={settings.address}
              clinicPhone={settings.phone}
              clinicLogoUrl={settings.logoUrl}
              patientName={selectedPatient?.fullName || ''}
              patientCode={selectedPatient?.code || ''}
              patientAge={selectedPatient?.age || ''}
              patientGender={selectedPatient?.gender || ''}
              date={date}
              medications={medications}
              notes={notes}
              footerText={settings.prescriptionFooter || 'مع تمنياتي لكم بالشفاء العاجل'}
            />
          </div>
        </div>
      </Modal>

      {/* Printable / PDF / WhatsApp Prescription Modal */}
      {printRx && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-5 bg-black/55 backdrop-blur-[2px] overflow-y-auto">
          <div className="w-full max-w-3xl my-auto space-y-3">
            <div className="no-print flex flex-wrap items-center justify-between gap-2.5 px-4 sm:px-5 py-3 bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-color)] shadow-lg">
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[var(--text-primary)] truncate">
                  روشتة: {printRx.patientName}
                </p>
                {activePhone && (
                  <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400" dir="ltr" style={{ textAlign: 'right' }}>
                    {activePhone}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={sendingWa}
                  onClick={handleSendWhatsApp}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-3.5 py-2 text-xs font-extrabold shadow-sm transition-colors cursor-pointer"
                >
                  {sendingWa ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageCircle className="w-4 h-4" />}
                  <span>{sendingWa ? 'جاري التجهيز...' : 'إرسال واتساب PDF'}</span>
                </button>
                <button
                  type="button"
                  disabled={exportingPdf}
                  onClick={handleDownloadPdf}
                  className="clinic-btn-secondary !py-2 !px-3.5 text-xs"
                >
                  {exportingPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  <span>{exportingPdf ? 'جاري التحميل...' : 'تحميل PDF'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="clinic-btn-primary !py-2 !px-3.5 text-xs"
                >
                  <Printer className="w-4 h-4" />
                  <span>طباعة</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintRx(null)}
                  className="clinic-btn-secondary !py-2 !px-3 text-xs"
                >
                  إغلاق
                </button>
              </div>
            </div>

            <PrescriptionSheet
              ref={printSheetRef}
              doctorName={printRx.doctorName || ''}
              doctorSpecialty={printRx.doctorSpecialty || settings.doctorTitle || ''}
              doctorEmail={printRx.doctorEmail || ''}
              doctorPhone={printRx.doctorPhone || ''}
              clinicName={settings.clinicName}
              clinicAddress={settings.address}
              clinicPhone={settings.phone}
              clinicLogoUrl={settings.logoUrl}
              patientName={printRx.patientName || ''}
              patientCode={printRx.patientCode || ''}
              patientAge={printRx.patientAge || ''}
              patientGender={printRx.patientGender || ''}
              date={printRx.date}
              medications={printRx.medications || []}
              notes={printRx.notes || ''}
              footerText={settings.prescriptionFooter || 'مع تمنياتي لكم بالشفاء العاجل'}
            />
          </div>
        </div>
      )}
    </div>
  );
}
