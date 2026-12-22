import { useState, useEffect } from 'react';
import { Settings, Save, Download, Upload, Database } from 'lucide-react';
import { useClinicData } from '../contexts/ClinicDataContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  COLLECTIONS,
  setDocument,
  uploadFile,
  exportFullBackup,
} from '../firebase/services';
import { downloadJSON, getTodayISO } from '../utils/formatters';

export function SettingsPage() {
  const { settings } = useClinicData();
  const { permissions } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState(settings);
  const [logoFile, setLogoFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [backingUp, setBackingUp] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!permissions.isAdmin) {
      toast.error('تعديل إعدادات العيادة متاح لمدير النظام فقط');
      return;
    }
    setSaving(true);
    try {
      let logoUrl = form.logoUrl || '';
      if (logoFile) {
        logoUrl = await uploadFile(logoFile, 'clinic');
      }
      await setDocument(COLLECTIONS.SETTINGS, 'clinic', {
        ...form,
        defaultFee: Number(form.defaultFee || 0),
        followupFee: Number(form.followupFee || 0),
        consultationFee: Number(form.consultationFee || 0),
        slotDuration: Number(form.slotDuration || 30),
        logoUrl,
      });
      setLogoFile(null);
      toast.success('تم حفظ إعدادات العيادة في Firebase بنجاح');
    } catch (err) {
      toast.error(err?.message || 'تعذر حفظ الإعدادات');
    } finally {
      setSaving(false);
    }
  };

  const handleBackup = async () => {
    setBackingUp(true);
    try {
      const backup = await exportFullBackup();
      downloadJSON(backup, `clinic-backup-${getTodayISO()}.json`);
      toast.success('تم تصدير النسخة الاحتياطية الكاملة بنجاح');
    } catch (err) {
      toast.error(err?.message || 'تعذر تصدير النسخة الاحتياطية');
    } finally {
      setBackingUp(false);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in max-w-4xl">
      <form onSubmit={handleSave} className="clinic-card p-6 space-y-5">
        <div className="flex items-center gap-2.5 border-b border-[var(--border-color)] pb-4">
          <Settings className="w-5 h-5 text-[var(--brand-primary)]" />
          <div>
            <h2 className="text-lg font-extrabold">إعدادات العيادة والروشتة</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              تظهر هذه البيانات في الشريط الجانبي والروشتات وإيصالات الدفع
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="clinic-label">اسم العيادة</label>
            <input
              type="text"
              disabled={!permissions.isAdmin}
              value={form.clinicName || ''}
              onChange={(e) => setForm({ ...form, clinicName: e.target.value })}
              className="clinic-input"
            />
          </div>
          <div>
            <label className="clinic-label">اللقب / التخصص الرئيسي</label>
            <input
              type="text"
              disabled={!permissions.isAdmin}
              value={form.doctorTitle || ''}
              onChange={(e) => setForm({ ...form, doctorTitle: e.target.value })}
              className="clinic-input"
            />
          </div>
          <div>
            <label className="clinic-label">هاتف العيادة</label>
            <input
              type="tel"
              dir="ltr"
              disabled={!permissions.isAdmin}
              value={form.phone || ''}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="clinic-input text-right"
            />
          </div>
          <div>
            <label className="clinic-label">العملة</label>
            <input
              type="text"
              disabled={!permissions.isAdmin}
              value={form.currency || 'ج.م'}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
              className="clinic-input"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="clinic-label">عنوان العيادة</label>
            <input
              type="text"
              disabled={!permissions.isAdmin}
              value={form.address || ''}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="clinic-input"
            />
          </div>
          <div>
            <label className="clinic-label">سعر الكشف الافتراضي</label>
            <input
              type="number"
              min="0"
              disabled={!permissions.isAdmin}
              value={form.defaultFee ?? 300}
              onChange={(e) => setForm({ ...form, defaultFee: e.target.value })}
              className="clinic-input"
            />
          </div>
          <div>
            <label className="clinic-label">سعر المتابعة</label>
            <input
              type="number"
              min="0"
              disabled={!permissions.isAdmin}
              value={form.followupFee ?? 150}
              onChange={(e) => setForm({ ...form, followupFee: e.target.value })}
              className="clinic-input"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="clinic-label">تذييل الروشتة الطبية</label>
            <input
              type="text"
              disabled={!permissions.isAdmin}
              value={form.prescriptionFooter || ''}
              onChange={(e) => setForm({ ...form, prescriptionFooter: e.target.value })}
              className="clinic-input"
            />
          </div>
          {permissions.isAdmin && (
            <div className="sm:col-span-2">
              <label className="clinic-label">شعار العيادة (اختياري)</label>
              <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] p-3 cursor-pointer hover:border-[var(--brand-primary)]">
                <Upload className="w-4 h-4 text-[var(--brand-primary)]" />
                <span className="text-xs font-bold text-[var(--text-secondary)]">
                  {logoFile ? logoFile.name : 'رفع شعار جديد (PNG / JPG)'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
          )}
        </div>

        {permissions.isAdmin && (
          <div className="flex justify-end pt-3 border-t border-[var(--border-color)]">
            <button type="submit" disabled={saving} className="clinic-btn-primary">
              <Save className="w-4 h-4" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</span>
            </button>
          </div>
        )}
      </form>

      {/* Backup Card */}
      <div className="clinic-card p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="w-11 h-11 rounded-xl bg-teal-50 dark:bg-teal-900/30 text-teal-600 dark:text-teal-300 flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" />
          </span>
          <div>
            <h3 className="text-base font-extrabold">النسخ الاحتياطي لقاعدة البيانات</h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              تصدير نسخة كاملة JSON لجميع مجموعات Firestore (المرضى، المواعيد، السجلات، الروشتات، الحسابات).
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleBackup}
          disabled={backingUp}
          className="clinic-btn-secondary shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>{backingUp ? 'جاري التصدير...' : 'تصدير نسخة احتياطية'}</span>
        </button>
      </div>
    </div>
  );
}
