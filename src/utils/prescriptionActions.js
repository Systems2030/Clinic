import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { formatArabicDateShort } from './formatters';

export function normalizePhoneForWhatsApp(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  // Egyptian mobile numbers: 010..., 011..., 012..., 015...
  if (digits.length === 11 && digits.startsWith('01')) {
    return `2${digits}`;
  }
  if (digits.startsWith('00')) {
    return digits.slice(2);
  }
  return digits;
}

export async function generatePrescriptionPdfBlob(element) {
  if (!element) throw new Error('لم يتم العثور على عنصر الروشتة لتوليد ملف PDF');

  // Wait for custom web fonts (IBM Plex Sans Arabic & Amiri) to finish loading
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const canvas = await html2canvas(element, {
    scale: 2.5,
    useCORS: true,
    allowTaint: true,
    backgroundColor: '#ffffff',
    logging: false,
  });

  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 8;
  const maxWidth = pageWidth - margin * 2;
  const maxHeight = pageHeight - margin * 2;

  const imgWidth = canvas.width;
  const imgHeight = canvas.height;
  const ratio = Math.min(maxWidth / imgWidth, maxHeight / imgHeight);
  const renderWidth = imgWidth * ratio;
  const renderHeight = imgHeight * ratio;
  const x = (pageWidth - renderWidth) / 2;
  const y = margin;

  pdf.addImage(imgData, 'PNG', x, y, renderWidth, renderHeight, undefined, 'FAST');
  const blob = pdf.output('blob');
  return { blob, pdf };
}

export function buildPrescriptionFilename(rx) {
  const code = (rx?.patientCode || 'patient').replace(/[^\w-]/g, '');
  const date = (rx?.date || new Date().toISOString().slice(0, 10)).replace(/[^\w-]/g, '');
  return `prescription-${code}-${date}.pdf`;
}

export function buildWhatsAppPrescriptionMessage(rx, clinicName = 'العيادة') {
  const doctorLabel = rx?.doctorName
    ? rx.doctorName.startsWith('د')
      ? rx.doctorName
      : `د. ${rx.doctorName}`
    : 'الطبيب المعالج';

  const medsLines = (rx?.medications || [])
    .filter((m) => m?.name && m.name.trim())
    .map((m, idx) => {
      const details = [m.dosage, m.frequency, m.duration, m.instructions].filter(Boolean).join(' • ');
      return `${idx + 1}. ${m.name}${details ? `\n   ↳ ${details}` : ''}`;
    })
    .join('\n');

  const lines = [
    `🏥 *${clinicName}*`,
    `👨‍⚕️ ${doctorLabel}${rx?.doctorSpecialty ? ` — ${rx.doctorSpecialty}` : ''}`,
    `━━━━━━━━━━━━━━━━`,
    `👤 المريض: *${rx?.patientName || ''}*${rx?.patientCode ? ` (${rx.patientCode})` : ''}`,
    `📅 التاريخ: ${rx?.date ? formatArabicDateShort(rx.date) : ''}`,
    '',
    `💊 *الروشتة الطبية (Rx):*`,
    medsLines || '—',
  ];

  if (rx?.notes) {
    lines.push('', `📝 *ملاحظات وتعليمات:*\n${rx.notes}`);
  }

  lines.push('', 'نتمنى لكم الشفاء العاجل ودوام الصحة والعافية 🤍');
  return lines.join('\n');
}

export async function downloadPrescriptionPdf(element, rx) {
  const { pdf } = await generatePrescriptionPdfBlob(element);
  const filename = buildPrescriptionFilename(rx);
  pdf.save(filename);
  return filename;
}

export async function sendPrescriptionViaWhatsApp({ element, rx, phone, clinicName }) {
  const normalizedPhone = normalizePhoneForWhatsApp(phone);
  const message = buildPrescriptionWhatsAppMessage(rx, clinicName);
  const filename = buildPrescriptionFilename(rx);

  // Try generating real PDF so user always gets the file (and shares directly on mobile if supported)
  let pdfBlob = null;
  if (element) {
    try {
      const res = await generatePrescriptionPdfBlob(element);
      pdfBlob = res.blob;
    } catch (err) {
      console.warn('PDF generation fallback:', err);
    }
  }

  // On supported mobile browsers, Web Share API can attach the PDF directly to WhatsApp
  if (pdfBlob && navigator.canShare) {
    const file = new File([pdfBlob], filename, { type: 'application/pdf' });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: `روشتة طبية - ${rx?.patientName || ''}`,
          text: message,
        });
        return { method: 'share', filename };
      } catch (shareErr) {
        if (shareErr?.name === 'AbortError') return { method: 'cancelled' };
      }
    }
  }

  // Desktop / fallback: download the PDF automatically + open WhatsApp Web/App with full message
  if (pdfBlob) {
    const url = URL.createObjectURL(pdfBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  if (!normalizedPhone) {
    return { method: 'downloaded_no_phone', filename };
  }

  const waUrl = `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
  window.open(waUrl, '_blank', 'noopener,noreferrer');
  return { method: 'whatsapp_and_download', filename, phone: normalizedPhone };
}
