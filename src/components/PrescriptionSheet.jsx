import { MapPin, Phone, Mail, Heart, Users, Stethoscope, Pill } from 'lucide-react';
import { formatArabicDateShort } from '../utils/formatters';

function HeartEcgLogo({ className = 'w-14 h-14' }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="rxHeartGrad" x1="0" y1="0" x2="80" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0e7680" />
          <stop offset="100%" stopColor="#1e88b5" />
        </linearGradient>
      </defs>
      <path
        d="M40 68C40 68 12 50 12 29C12 19.5 19.5 13 28 13C33.5 13 38 16 40 20.5C42 16 46.5 13 52 13C60.5 13 68 19.5 68 29C68 50 40 68 40 68Z"
        stroke="url(#rxHeartGrad)"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16 36H29L33.5 24L39.5 47L45 31L49 36H64"
        stroke="#0f4c75"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="58" cy="56" r="5" stroke="url(#rxHeartGrad)" strokeWidth="2.8" fill="#ffffff" />
      <path d="M54 53C50 49 48 45 48 40" stroke="url(#rxHeartGrad)" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

function DoctorStamp({ name, specialty }) {
  const cleanName = name || 'الطبيب المعالج';
  const cleanSpec = specialty || 'طب عام واستشارات';
  return (
    <div className="w-[104px] h-[104px] rounded-full border-2 border-[#0e4d78] p-1 flex items-center justify-center relative select-none opacity-90">
      <div className="w-full h-full rounded-full border border-dashed border-[#0e4d78]/80 flex flex-col items-center justify-center text-center px-1.5 leading-tight">
        <span className="text-[9px] font-extrabold text-[#0e4d78] line-clamp-2 max-w-[78px]">
          {cleanName}
        </span>
        <HeartEcgLogo className="w-6 h-6 my-0.5" />
        <span className="text-[8px] font-bold text-[#0e7680] line-clamp-2 max-w-[78px]">
          {cleanSpec}
        </span>
      </div>
    </div>
  );
}

export function PrescriptionSheet({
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
}) {
  const activeMeds = (medications || []).filter((m) => m?.name && m.name.trim());
  const emptyLineCount = Math.max(0, (compact ? 6 : 8) - activeMeds.length);
  const displayDoctor = doctorName ? (doctorName.startsWith('د') ? doctorName : `د. ${doctorName}`) : 'د. الطبيب المعالج';
  const displayPhone = doctorPhone || clinicPhone || '';
  const displayGender = patientGender === 'female' ? 'female' : patientGender === 'male' ? 'male' : '';

  return (
    <div
      dir="rtl"
      className="relative w-full bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-lg overflow-hidden print-sheet font-sans"
    >
      {/* Top Content Wrapper */}
      <div className={compact ? 'px-5 pt-5 pb-3 space-y-3' : 'px-7 pt-6 pb-4 space-y-4'}>
        {/* 3-Column Classic Medical Header matching reference */}
        <div className="flex items-center justify-between gap-3 border-b-2 border-[#0e7680]/85 pb-3.5">
          {/* Right: Clinic contact info */}
          <div className="space-y-1 text-[10px] sm:text-[11px] font-semibold text-slate-700 min-w-0 flex-1">
            {clinicAddress && (
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-full bg-[#0e4d78]/10 text-[#0e4d78] flex items-center justify-center shrink-0">
                  <MapPin className="w-2.5 h-2.5" />
                </span>
                <span className="truncate">{clinicAddress}</span>
              </div>
            )}
            {displayPhone && (
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-full bg-[#0e7680]/10 text-[#0e7680] flex items-center justify-center shrink-0">
                  <Phone className="w-2.5 h-2.5" />
                </span>
                <span dir="ltr">{displayPhone}</span>
              </div>
            )}
            {doctorEmail && (
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-full bg-[#0e4d78]/10 text-[#0e4d78] flex items-center justify-center shrink-0">
                  <Mail className="w-2.5 h-2.5" />
                </span>
                <span className="truncate" dir="ltr">{doctorEmail}</span>
              </div>
            )}
            {!clinicAddress && !displayPhone && !doctorEmail && (
              <p className="text-slate-400 text-[10px]">أضف بيانات العيادة من الإعدادات</p>
            )}
          </div>

          {/* Center: Doctor Name & Specialty */}
          <div className="text-center px-3 border-r border-l border-slate-200 flex-[1.25] min-w-0">
            <h2 className={`${compact ? 'text-lg' : 'text-2xl'} font-extrabold text-[#0b4a6e] leading-tight truncate`}>
              {displayDoctor}
            </h2>
            <p className="text-xs font-bold text-[#0e7680] mt-0.5 truncate">
              {doctorSpecialty || clinicName || 'طبيب عام واستشارات'}
            </p>
            {clinicName && doctorSpecialty && (
              <p className="text-[10px] font-semibold text-slate-500 mt-0.5 truncate">
                {clinicName}
              </p>
            )}
          </div>

          {/* Left: Medical Emblem / Clinic Logo */}
          <div className="flex items-center justify-end flex-1 shrink-0">
            {clinicLogoUrl ? (
              <img
                src={clinicLogoUrl}
                alt={clinicName}
                className={`${compact ? 'w-12 h-12' : 'w-16 h-16'} rounded-xl object-cover border border-slate-200 shadow-sm`}
              />
            ) : (
              <HeartEcgLogo className={compact ? 'w-14 h-14' : 'w-[70px] h-[70px]'} />
            )}
          </div>
        </div>

        {/* 3 Clinical Highlights Strip */}
        <div className="flex items-center justify-around gap-2 py-1 text-[10px] font-bold text-[#0e4d78] border-b border-slate-200">
          <span className="inline-flex items-center gap-1">
            <Heart className="w-3 h-3 text-[#0e7680]" />
            رعاية صحية شاملة
          </span>
          <span className="inline-flex items-center gap-1">
            <Users className="w-3 h-3 text-[#0e7680]" />
            صحة أفضل وحياة أسعد
          </span>
          <span className="inline-flex items-center gap-1">
            <Stethoscope className="w-3 h-3 text-[#0e7680]" />
            تشخيص وعلاج دقيق
          </span>
        </div>

        {/* Patient Auto-Filled Details Band */}
        <div className="grid grid-cols-12 gap-x-4 gap-y-2 text-xs pt-0.5">
          <div className="col-span-7 flex items-baseline gap-1.5">
            <span className="font-extrabold text-[#0b4a6e] shrink-0">الاسم:</span>
            <span className="flex-1 border-b border-dotted border-slate-400 pb-0.5 font-bold text-slate-900 truncate min-h-[20px]">
              {patientName || ''}
              {patientCode && patientName && (
                <span className="text-[10px] font-semibold text-slate-400 mr-1.5">({patientCode})</span>
              )}
            </span>
          </div>
          <div className="col-span-5 flex items-baseline gap-1.5">
            <span className="font-extrabold text-[#0b4a6e] shrink-0">التاريخ:</span>
            <span className="flex-1 border-b border-dotted border-slate-400 pb-0.5 font-bold text-slate-800 text-center min-h-[20px]">
              {date ? formatArabicDateShort(date) : ''}
            </span>
          </div>
          <div className="col-span-6 flex items-baseline gap-1.5">
            <span className="font-extrabold text-[#0b4a6e] shrink-0">العمر:</span>
            <span className="flex-1 border-b border-dotted border-slate-400 pb-0.5 font-bold text-slate-900 min-h-[20px]">
              {patientAge ? `${patientAge} سنة` : ''}
            </span>
          </div>
          <div className="col-span-6 flex items-center gap-2">
            <span className="font-extrabold text-[#0b4a6e] shrink-0">الجنس:</span>
            <div className="flex items-center gap-3 text-[11px] font-bold text-slate-700">
              <span className="inline-flex items-center gap-1">
                <span
                  className={`w-3.5 h-3.5 rounded-[3px] border inline-flex items-center justify-center text-[9px] leading-none ${
                    displayGender === 'male'
                      ? 'bg-[#0e7680] border-[#0e7680] text-white'
                      : 'border-slate-400 bg-white'
                  }`}
                >
                  {displayGender === 'male' ? '✓' : ''}
                </span>
                ذكر
              </span>
              <span className="inline-flex items-center gap-1">
                <span
                  className={`w-3.5 h-3.5 rounded-[3px] border inline-flex items-center justify-center text-[9px] leading-none ${
                    displayGender === 'female'
                      ? 'bg-[#0e7680] border-[#0e7680] text-white'
                      : 'border-slate-400 bg-white'
                  }`}
                >
                  {displayGender === 'female' ? '✓' : ''}
                </span>
                أنثى
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Rx Writing Body (soft ice-blue background with faint watermark) */}
      <div
        className={`relative mx-4 sm:mx-5 rounded-xl bg-gradient-to-b from-[#f1f8fb] to-[#e9f4f8]/70 border border-[#d6e8ef] ${
          compact ? 'px-4 py-3 min-h-[250px]' : 'px-6 py-5 min-h-[340px]'
        } overflow-hidden`}
      >
        {/* Faint Watermark */}
        <div className="pointer-events-none select-none absolute -bottom-5 -left-5 opacity-[0.07]">
          <HeartEcgLogo className="w-44 h-44" />
        </div>

        {/* Rx Header Row */}
        <div className="relative z-10 flex items-center justify-between mb-3">
          <span className="text-xs font-extrabold text-[#0b4a6e]">الوصفة الطبية:</span>
          <span
            className={`${compact ? 'text-2xl' : 'text-4xl'} font-serif font-extrabold text-[#0b4a6e] leading-none tracking-tight`}
            style={{ fontFamily: 'Georgia, Cambria, serif' }}
          >
            ℞
          </span>
        </div>

        {/* Medications on Dotted Lines */}
        <div className="relative z-10 space-y-2.5">
          {activeMeds.map((m, idx) => (
            <div
              key={idx}
              className="border-b border-dotted border-slate-400/80 pb-2 flex items-start gap-2"
            >
              <span className="w-5 h-5 rounded-full bg-[#0e7680] text-white text-[10px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                {idx + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className={`${compact ? 'text-xs' : 'text-sm'} font-extrabold text-slate-900`}>
                    {m.name}
                  </span>
                  {m.dosage && (
                    <span className="text-[11px] font-bold text-[#0e7680]">
                      ({m.dosage})
                    </span>
                  )}
                </div>
                {(m.frequency || m.duration || m.instructions) && (
                  <p className="text-[10px] sm:text-[11px] font-semibold text-slate-600 mt-0.5 flex items-center gap-1 flex-wrap">
                    <Pill className="w-3 h-3 text-[#0e7680] shrink-0" />
                    <span>{[m.frequency, m.duration, m.instructions].filter(Boolean).join(' • ')}</span>
                  </p>
                )}
              </div>
            </div>
          ))}

          {/* Blank ruled dotted lines matching classic medical pad */}
          {Array.from({ length: emptyLineCount }).map((_, i) => (
            <div
              key={`empty-${i}`}
              className={`${compact ? 'h-6' : 'h-7'} border-b border-dotted border-slate-300/90`}
            />
          ))}
        </div>

        {/* Notes block if entered */}
        {notes && (
          <div className="relative z-10 mt-3 rounded-lg bg-white/80 border border-[#0e7680]/25 px-3 py-2 text-[11px] text-slate-700">
            <strong className="text-[#0b4a6e]">ملاحظات وتعليمات:</strong> {notes}
          </div>
        )}
      </div>

      {/* Footer: Wishing recovery + Stamp + Signature */}
      <div className={`flex items-end justify-between gap-3 ${compact ? 'px-5 pt-4 pb-3' : 'px-7 pt-5 pb-4'}`}>
        {/* Right: Wishing recovery */}
        <div className="text-center flex-1">
          <p className="text-[11px] font-extrabold text-[#0b4a6e]">{footerText}</p>
          <div className="flex items-center justify-center gap-1.5 mt-1 text-[#0e7680]">
            <span className="h-px w-8 bg-[#0e7680]/50" />
            <Heart className="w-3 h-3 fill-[#0e7680]/20" />
            <span className="h-px w-8 bg-[#0e7680]/50" />
          </div>
        </div>

        {/* Center: Circular Medical Stamp */}
        <div className="shrink-0">
          <DoctorStamp name={displayDoctor} specialty={doctorSpecialty || clinicName} />
        </div>

        {/* Left: Doctor Signature */}
        <div className="text-center flex-1">
          <div className="h-7 flex items-end justify-center">
            <span className="w-24 border-b border-dashed border-slate-400" />
          </div>
          <p className="text-[10px] font-bold text-slate-700 mt-1">توقيع الطبيب</p>
          <p className="text-[10px] font-extrabold text-[#0b4a6e] truncate">{displayDoctor}</p>
        </div>
      </div>

      {/* Curved Medical Wave Accent Ribbon */}
      <svg viewBox="0 0 800 38" className="w-full h-7 block" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="rxWaveGrad" x1="0" y1="0" x2="800" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0b4a6e" />
            <stop offset="55%" stopColor="#0e7680" />
            <stop offset="100%" stopColor="#1ca6b0" />
          </linearGradient>
        </defs>
        <path d="M0,20 C160,42 320,0 520,22 C650,36 740,18 800,10 L800,38 L0,38 Z" fill="url(#rxWaveGrad)" opacity="0.25" />
        <path d="M0,28 C180,4 360,38 560,18 C670,7 750,24 800,18 L800,38 L0,38 Z" fill="url(#rxWaveGrad)" />
      </svg>
    </div>
  );
}
