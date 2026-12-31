import { useState, useEffect } from 'react';
import { updateProfile } from 'firebase/auth';
import { Settings, Save, Download, Upload, Database, Trash2, Stethoscope, Image as ImageIcon, User } from 'lucide-react';
import { useClinicData } from '../contexts/ClinicDataContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  COLLECTIONS,
  setDocument,
  updateDocument,
  uploadFile,
  exportFullBackup,
} from '../firebase/services';
import { downloadJSON, getTodayISO } from '../utils/formatters';

function compressImageToDataUrl(file, maxSize = 400, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > height && width > maxSize) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        } else if (height > maxSize) {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('تعذر قراءة الصورة'));
      img.src = ev.target.result;
    };
    reader.onerror = () => reject(new Error('تعذر فتح الملف'));
    reader.readAsDataURL(file);
  });
}

export function SettingsPage() {
  const { settings } = useClinicData();
  const { user, profile, permissions } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState(settings);
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState('');
  const [saving, setSaving] = useState(false);
  const [backingUp, setBackingUp] = useState(false);

  useEffect(() => {
    setForm(settings);
    if (!logoFile) {
      setLogoPreview(settings.logoUrl || '');
    }
  }, [settings]);

  useEffect(() => {
    setDisplayName(profile?.displayName || '');
  }, [profile?.displayName]);

  const handleSelectLogo = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('يرجى اختيار ملف صورة صالح (JPG / PNG / WebP)');
      return;
    }
    setLogoFile(file);
    try {
      const previewUrl = await compressImageToDataUrl(file, 400, 0.85);
      setLogoPreview(previewUrl);
    } catch (err) {
      toast.error(err?.message || 'تعذر معاينة الصورة');
    }
  };

  const handleRemoveLogo = () => {
    setLogoFile(null);
    setLogoPreview('');
    setForm((prev) => ({ ...prev, logoUrl: '' }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const trimmedName = displayName.trim();
    if (!trimmedName) {
      toast.error('يرجى إدخال الاسم المعروض');
      return;
    }

    setSaving(true);
    try {
      // Update personal displayName in Firestore users/{uid} & Firebase Auth
      const uid = user?.uid || profile?.uid;
      if (uid && trimmedName !== (profile?.displayName || '')) {
        await updateDocument(COLLECTIONS.USERS, uid, { displayName: trimmedName });
        if (user) {
          try {
            await updateProfile(user, { displayName: trimmedName });
          } catch {
            // non-fatal if auth profile update fails
          }
        }
      }

      if (permissions.isAdmin) {
        let logoUrl = form.logoUrl || '';
        if (logoFile) {
          try {
            logoUrl = await uploadFile(logoFile, 'clinic');
          } catch {
            // Graceful fallback if Firebase Storage is not enabled/configured on plan
            logoUrl = logoPreview || (await compressImageToDataUrl(logoFile, 320, 0.8));
          }
        } else if (!logoPreview) {
          logoUrl = '';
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
      }

      toast.success('تم حفظ الإعدادات والاسم بنجاح');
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
      <form onSubmit={handleSave} className="clinic-card p-6 space-y-6">
        <div className="flex items-center gap-2.5 border-b border-[var(--border-color)] pb-4">
          <Settings className="w-5 h-5 text-[var(--brand-primary)]" />
          <div>
            <h2 className="text-lg font-extrabold">إعدادات العيادة والروشتة</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              تظهر هذه البيانات والصورة في الشريط الجانبي والروشتات وإيصالات الدفع
            </p>
          </div>
        </div>

        {/* Dedicated Clinic Photo / Logo Uploader with Live Preview */}
        <div className="rounded-2xl border border-[var(--border-color)] bg-gradient-to-l from-[var(--brand-primary-light)]/50 via-[var(--bg-subtle)] to-[var(--bg-subtle)] p-5 flex flex-col sm:flex-row items-center gap-5">
          <div className="relative shrink-0">
            <div className="absolute -inset-1.5 rounded-3xl bg-gradient-to-br from-[#0f7f89]/35 via-[#14a6a6]/25 to-[#2dd4bf]/35 blur-md opacity-80" />
            {logoPreview ? (
              <img
                src={logoPreview}
                alt="شعار أو صورة العيادة"
                className="relative w-24 h-24 rounded-2xl object-cover ring-4 ring-white dark:ring-[#112126] shadow-xl"
              />
            ) : (
              <div className="relative w-24 h-24 rounded-2xl bg-gradient-to-br from-[#0a545c] via-[#0f7f89] to-[#1ab5b5] text-white flex items-center justify-center ring-4 ring-white dark:ring-[#112126] shadow-xl overflow-hidden">
                <span className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/15 to-white/30 pointer-events-none" />
                <Stethoscope className="w-11 h-11 relative z-10" />
              </div>
            )}
          </div>

          <div className="flex-1 text-center sm:text-right space-y-2">
            <div className="flex items-center justify-center sm:justify-start gap-2">
              <ImageIcon className="w-4 h-4 text-[var(--brand-primary)]" />
              <h3 className="text-base font-extrabold text-[var(--text-primary)]">
                صورة الطبيب أو شعار العيادة
              </h3>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              تظهر بشكل احترافي في أعلى القائمة الجانبية بجانب اسم الطبيب والعيادة. يُفضّل صورة مربعة واضحة (PNG / JPG).
            </p>
            {permissions.isAdmin && (
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                <label className="clinic-btn-primary !py-2 !px-4 text-xs cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>{logoPreview ? 'تغيير الصورة' : 'رفع صورة جديدة'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleSelectLogo}
                  />
                </label>
                {logoPreview && (
                  <button
                    type="button"
                    onClick={handleRemoveLogo}
                    className="clinic-btn-secondary !py-2 !px-3.5 text-xs !text-rose-600 hover:!bg-rose-50 dark:hover:!bg-rose-950/30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>إزالة الصورة</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="clinic-label flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
              <span>الاسم المعروض (اسم الطبيب / المستخدم)</span>
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="مثال: د. رضا الخشن"
              className="clinic-input"
            />
            <p className="text-[11px] text-[var(--text-muted)] mt-1">
              يظهر هذا الاسم في أعلى القائمة الجانبية ورسالة الترحيب بالصفحة الرئيسية والروشتات.
            </p>
          </div>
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
        </div>

        <div className="flex justify-end pt-3 border-t border-[var(--border-color)]">
          <button type="submit" disabled={saving} className="clinic-btn-primary">
            <Save className="w-4 h-4" />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</span>
          </button>
        </div>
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
