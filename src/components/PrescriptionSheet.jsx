import { forwardRef } from 'react';
import { MapPin, Phone, Mail, Heart, Users, Stethoscope, Pill } from 'lucide-react';
import { formatArabicDateShort } from '../utils/formatters';

function HeartEcgLogo({ className = 'w-14 h-14' }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <path
        d="M40 68C40 68 12 50 12 29C12 19.5 19.5 13 28 13C33.5 13 38 16 40 20.5C42 16 46.5 13 52 13C60.5 13 68 19.5 68 29C68 50 40 68 40 68Z"
        stroke="#0e7680"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16 36H29L33.5 24L39.5 47L45 31L49 36H64"
        stroke="#0b4a6e"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="58" cy="56" r="5" stroke="#0e7680" strokeWidth="2.8" fill="#ffffff" />
      <path d="M54 53C50 49 48 45 48 40" stroke="#0e7680" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

function DoctorStamp({ name, specialty }) {
  const cleanName = name || 'الطبيب المعالج';
  const cleanSpec = specialty || 'طب عام واستشارات';
  return (
    <div
      className="w-[108px] h-[108px] rounded-full p-1 flex items-center justify-center relative select-none"
      style={{ border: '2px solid #0e4d78', opacity: 0.92 }}
    >
      <div
        className="w-full h-full rounded-full flex flex-col items-center justify-center text-center px-1.5 leading-tight"
        style={{ border: '1px dashed rgba(14, 77, 120, 0.78)' }}
      >
        <span
          className="text-[10px] font-bold max-w-[82px]"
          style={{ color: '#0e4d78', fontFamily: "'Amiri', 'IBM Plex Sans Arabic', serif" }}
        >
          {cleanName}
        </span>
        <HeartEcgLogo className="w-6 h-6 my-0.5" />
        <span
          className="text-[8.5px] font-semibold max-w-[82px]"
          style={{ color: '#0e7680', fontFamily: "'IBM Plex Sans Arabic', sans-serif" }}
        >
          {cleanSpec}
        </span>
      </div>
    </div>
  );
}

export const PrescriptionSheet = forwardRef(function PrescriptionSheet(
  {
    doctorName = '',
    doctorSpecialty = '',
    doctorEmail = '',
    doctorPhone = '',
    clinicName = '',
    clinicAddress = '',
    clinicPhone = '',
    clinicLogoUrl = '',
    patientName = '',
    patientCode = '',
    patientAge = '',
    patientGender = '',
    date = '',
    medications = [],
    notes = '',
    footerText = 'مع تمنياتي لكم بالشفاء العاجل',
    compact = false,
  },
  ref
) {
  const activeMeds = (medications || []).filter((m) => m?.name && m.name.trim());
  const emptyLineCount = Math.max(0, (compact ? 6 : 8) - activeMeds.length);
  const displayDoctor = doctorName
    ? doctorName.startsWith('د')
      ? doctorName
      : `د. ${doctorName}`
    : 'د. الطبيب المعالج';
  const displayPhone = doctorPhone || clinicPhone || '';
  const displayGender = patientGender === 'female' ? 'female' : patientGender === 'male' ? 'male' : '';

  return (
    <div
      ref={ref}
      dir="rtl"
      className="relative w-full rounded-2xl overflow-hidden print-sheet"
      style={{
        backgroundColor: '#ffffff',
        color: '#0f172a',
        border: '1px solid #dbe7ec',
        boxShadow: '0 10px 30px -12px rgba(11, 74, 110, 0.18)',
        fontFamily: "'IBM Plex Sans Arabic', 'Cairo', sans-serif",
      }}
    >
      {/* Top Accent Bar */}
      <div
        className="h-1.5 w-full"
        style={{ background: 'linear-gradient(90deg, #0b4a6e 0%, #0e7680 55%, #1ca6b0 100%)' }}
      />

      {/* Top Content Wrapper */}
      <div className={compact ? 'px-5 pt-4 pb-3 space-y-3' : 'px-8 pt-6 pb-4 space-y-4'}>
        {/* 3-Column Classic Medical Header */}
        <div
          className="flex items-center justify-between gap-3 pb-3.5"
          style={{ borderBottom: '2px solid #0e7680' }}
        >
          {/* Right: Clinic contact info (wider so full email displays clearly) */}
          <div
            className="space-y-1.5 font-medium min-w-0"
            style={{ color: '#334155', fontSize: compact ? '10px' : '11.5px', flex: '1.15' }}
          >
            {clinicAddress && (
              <div className="flex items-center gap-1.5">
                <span
                  className="w-4 h-4 rounded-full flex items-center justify-center shrink-0"
                  style={{ backgroundColor: '#e6f0f5', color: '#0e4d78' }}
                >
                  <MapPin className="w-2.5 h-2.5" />
                </span>
                <span className="break-words leading-snug">{clinicAddress}</span>
              </div>
            )}
            {displayPhone && (
              <div className="flex items-center gap-1.5">
                <span
                  className="w-4 h-4 rounded-full flex items-center justify-center shrink-0"
                  style={{ backgroundColor: '#e6f4f5', color: '#0e7680' }}
                >
                  <Phone className="w-2.5 h-2.5" />
                </span>
                <span dir="ltr" className="font-semibold tracking-wide">
                  {displayPhone}
                </span>
              </div>
            )}
            {doctorEmail && (
              <div className="flex items-center gap-1.5">
                <span
                  className="w-4 h-4 rounded-full flex items-center justify-center shrink-0"
                  style={{ backgroundColor: '#e6f0f5', color: '#0e4d78' }}
                >
                  <Mail className="w-2.5 h-2.5" />
                </span>
                <span dir="ltr" className="break-all leading-tight" style={{ fontSize: compact ? '9.5px' : '10.5px' }}>
                  {doctorEmail}
                </span>
              </div>
            )}
            {!clinicAddress && !displayPhone && !doctorEmail && (
              <p style={{ color: '#94a3b8', fontSize: '10px' }}>أضف بيانات العيادة من الإعدادات</p>
            )}
          </div>

          {/* Center: Doctor Name (Amiri editorial serif) & Specialty */}
          <div
            className="text-center px-3 min-w-0"
            style={{
              borderRight: '1px solid #e2e8f0',
              borderLeft: '1px solid #e2e8f0',
              flex: '1.25',
            }}
          >
            <h2
              className="font-bold leading-snug"
              style={{
                color: '#0b4a6e',
                fontFamily: "'Amiri', 'IBM Plex Sans Arabic', serif",
                fontSize: compact ? '23px' : '29px',
              }}
            >
              {displayDoctor}
            </h2>
            <p
              className="font-semibold mt-0.5"
              style={{ color: '#0e7680', fontSize: compact ? '12px' : '13.5px' }}
            >
              {doctorSpecialty || clinicName || 'طبيب عام واستشارات'}
            </p>
            {clinicName && doctorSpecialty && (
              <p
                className="font-medium mt-0.5"
                style={{ color: '#64748b', fontSize: compact ? '10px' : '11px' }}
              >
                {clinicName}
              </p>
            )}
          </div>

          {/* Left: Medical Emblem / Clinic Logo */}
          <div className="flex items-center justify-end shrink-0" style={{ flex: '0.65' }}>
            {clinicLogoUrl ? (
              <img
                src={clinicLogoUrl}
                alt={clinicName}
                crossOrigin="anonymous"
                className={`${compact ? 'w-14 h-14' : 'w-[72px] h-[72px]'} rounded-2xl object-cover`}
                style={{
                  border: '2px solid #e2eef2',
                  boxShadow: '0 4px 12px -4px rgba(14, 118, 128, 0.25)',
                }}
              />
            ) : (
              <HeartEcgLogo className={compact ? 'w-14 h-14' : 'w-[72px] h-[72px]'} />
            )}
          </div>
        </div>

        {/* 3 Clinical Highlights Strip */}
        <div
          className="flex items-center justify-around gap-2 py-1.5 font-semibold"
          style={{
            color: '#0e4d78',
            fontSize: compact ? '10px' : '11px',
            borderBottom: '1px solid #e2e8f0',
          }}
        >
          <span className="inline-flex items-center gap-1">
            <Heart className="w-3 h-3" style={{ color: '#0e7680' }} />
            رعاية صحية شاملة
          </span>
          <span className="inline-flex items-center gap-1">
            <Users className="w-3 h-3" style={{ color: '#0e7680' }} />
            صحة أفضل وحياة أسعد
          </span>
          <span className="inline-flex items-center gap-1">
            <Stethoscope className="w-3 h-3" style={{ color: '#0e7680' }} />
            تشخيص وعلاج دقيق
          </span>
        </div>

        {/* Patient Auto-Filled Details Band */}
        <div className="grid grid-cols-12 gap-x-4 gap-y-2.5 pt-0.5" style={{ fontSize: compact ? '11.5px' : '13px' }}>
          <div className="col-span-7 flex items-baseline gap-2">
            <span className="font-bold shrink-0" style={{ color: '#0b4a6e' }}>
              الاسم:
            </span>
            <span
              className="flex-1 pb-0.5 font-semibold min-h-[22px]"
              style={{ borderBottom: '1px dotted #94a3b8', color: '#0f172a' }}
            >
              {patientName || ''}
              {patientCode && patientName && (
                <span className="font-medium mr-1.5" style={{ color: '#64748b', fontSize: '10.5px' }}>
                  ({patientCode})
                </span>
              )}
            </span>
          </div>
          <div className="col-span-5 flex items-baseline gap-2">
            <span className="font-bold shrink-0" style={{ color: '#0b4a6e' }}>
              التاريخ:
            </span>
            <span
              className="flex-1 pb-0.5 font-semibold text-center min-h-[22px]"
              style={{ borderBottom: '1px dotted #94a3b8', color: '#1e293b' }}
            >
              {date ? formatArabicDateShort(date) : ''}
            </span>
          </div>
          <div className="col-span-6 flex items-baseline gap-2">
            <span className="font-bold shrink-0" style={{ color: '#0b4a6e' }}>
              العمر:
            </span>
            <span
              className="flex-1 pb-0.5 font-semibold min-h-[22px]"
              style={{ borderBottom: '1px dotted #94a3b8', color: '#0f172a' }}
            >
              {patientAge ? `${patientAge} سنة` : ''}
            </span>
          </div>
          <div className="col-span-6 flex items-center gap-2.5">
            <span className="font-bold shrink-0" style={{ color: '#0b4a6e' }}>
              الجنس:
            </span>
            <div className="flex items-center gap-3.5 font-semibold" style={{ color: '#334155', fontSize: compact ? '11px' : '12px' }}>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-3.5 h-3.5 rounded-[3px] inline-flex items-center justify-center text-[9px] leading-none"
                  style={
                    displayGender === 'male'
                      ? { backgroundColor: '#0e7680', border: '1px solid #0e7680', color: '#ffffff' }
                      : { backgroundColor: '#ffffff', border: '1px solid #94a3b8', color: 'transparent' }
                  }
                >
                  ✓
                </span>
                ذكر
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-3.5 h-3.5 rounded-[3px] inline-flex items-center justify-center text-[9px] leading-none"
                  style={
                    displayGender === 'female'
                      ? { backgroundColor: '#0e7680', border: '1px solid #0e7680', color: '#ffffff' }
                      : { backgroundColor: '#ffffff', border: '1px solid #94a3b8', color: 'transparent' }
                  }
                >
                  ✓
                </span>
                أنثى
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Rx Writing Body */}
      <div
        className={`relative mx-4 sm:mx-6 rounded-xl overflow-hidden ${
          compact ? 'px-4 py-3.5 min-h-[250px]' : 'px-6 py-5 min-h-[360px]'
        }`}
        style={{
          background: 'linear-gradient(180deg, #f2f9fb 0%, #ebf5f8 100%)',
          border: '1px solid #d4e7ee',
        }}
      >
        {/* Faint Watermark */}
        <div
          className="pointer-events-none select-none absolute -bottom-5 -left-5"
          style={{ opacity: 0.065 }}
        >
          <HeartEcgLogo className="w-44 h-44" />
        </div>

        {/* Rx Header Row */}
        <div className="relative z-10 flex items-center justify-between mb-3.5">
          <span
            className="font-bold"
            style={{ color: '#0b4a6e', fontSize: compact ? '12.5px' : '14px' }}
          >
            الوصفة الطبية:
          </span>
          <span
            className="font-bold leading-none tracking-tight"
            style={{
              color: '#0b4a6e',
              fontFamily: "Georgia, 'Times New Roman', serif",
              fontSize: compact ? '28px' : '38px',
            }}
          >
            ℞
          </span>
        </div>

        {/* Medications on Dotted Lines */}
        <div className="relative z-10 space-y-3">
          {activeMeds.map((m, idx) => (
            <div
              key={idx}
              className="pb-2.5 flex items-start gap-2.5"
              style={{ borderBottom: '1px dotted rgba(100, 116, 139, 0.55)' }}
            >
              <span
                className="w-5 h-5 rounded-full text-[10.5px] font-bold flex items-center justify-center shrink-0 mt-0.5"
                style={{ backgroundColor: '#0e7680', color: '#ffffff' }}
              >
                {idx + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span
                    className="font-bold"
                    style={{ color: '#0f172a', fontSize: compact ? '13px' : '15px' }}
                  >
                    {m.name}
                  </span>
                  {m.dosage && (
                    <span
                      className="font-semibold"
                      style={{ color: '#0e7680', fontSize: compact ? '11.5px' : '12.5px' }}
                    >
                      ({m.dosage})
                    </span>
                  )}
                </div>
                {(m.frequency || m.duration || m.instructions) && (
                  <p
                    className="font-medium mt-1 flex items-center gap-1.5 flex-wrap"
                    style={{ color: '#475569', fontSize: compact ? '10.5px' : '12px' }}
                  >
                    <Pill className="w-3 h-3 shrink-0" style={{ color: '#0e7680' }} />
                    <span>{[m.frequency, m.duration, m.instructions].filter(Boolean).join('  •  ')}</span>
                  </p>
                )}
              </div>
            </div>
          ))}

          {/* Blank ruled dotted lines */}
          {Array.from({ length: emptyLineCount }).map((_, i) => (
            <div
              key={`empty-${i}`}
              className={compact ? 'h-6' : 'h-7'}
              style={{ borderBottom: '1px dotted rgba(148, 163, 184, 0.7)' }}
            />
          ))}
        </div>

        {/* Notes block */}
        {notes && (
          <div
            className="relative z-10 mt-3.5 rounded-lg px-3.5 py-2.5 leading-relaxed"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.85)',
              border: '1px solid rgba(14, 118, 128, 0.25)',
              color: '#334155',
              fontSize: compact ? '11px' : '12px',
            }}
          >
            <strong style={{ color: '#0b4a6e' }}>ملاحظات وتعليمات: </strong>
            {notes}
          </div>
        )}
      </div>

      {/* Footer: Wishing recovery + Stamp + Signature */}
      <div className={`flex items-end justify-between gap-3 ${compact ? 'px-5 pt-4 pb-3' : 'px-8 pt-5 pb-4'}`}>
        {/* Right: Wishing recovery */}
        <div className="text-center flex-1">
          <p
            className="font-bold leading-snug"
            style={{
              color: '#0b4a6e',
              fontFamily: "'Amiri', 'IBM Plex Sans Arabic', serif",
              fontSize: compact ? '14px' : '16.5px',
            }}
          >
            {footerText}
          </p>
          <div className="flex items-center justify-center gap-1.5 mt-1" style={{ color: '#0e7680' }}>
            <span className="h-px w-8" style={{ backgroundColor: 'rgba(14, 118, 128, 0.45)' }} />
            <Heart className="w-3 h-3" style={{ fill: 'rgba(14, 118, 128, 0.18)' }} />
            <span className="h-px w-8" style={{ backgroundColor: 'rgba(14, 118, 128, 0.45)' }} />
          </div>
        </div>

        {/* Center: Circular Medical Stamp */}
        <div className="shrink-0">
          <DoctorStamp name={displayDoctor} specialty={doctorSpecialty || clinicName} />
        </div>

        {/* Left: Doctor Signature */}
        <div className="text-center flex-1">
          <div className="h-7 flex items-end justify-center">
            <span className="w-24" style={{ borderBottom: '1px dashed #94a3b8' }} />
          </div>
          <p className="font-semibold mt-1" style={{ color: '#64748b', fontSize: '10.5px' }}>
            توقيع الطبيب
          </p>
          <p
            className="font-bold truncate"
            style={{
              color: '#0b4a6e',
              fontFamily: "'Amiri', 'IBM Plex Sans Arabic', serif",
              fontSize: '14px',
            }}
          >
            {displayDoctor}
          </p>
        </div>
      </div>

      {/* Curved Medical Wave Accent Ribbon */}
      <svg viewBox="0 0 800 38" className="w-full h-7 block" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0,20 C160,42 320,0 520,22 C650,36 740,18 800,10 L800,38 L0,38 Z" fill="#0e7680" opacity="0.28" />
        <path d="M0,28 C180,4 360,38 560,18 C670,7 750,24 800,18 L800,38 L0,38 Z" fill="#0b4a6e" />
      </svg>
    </div>
  );
});
