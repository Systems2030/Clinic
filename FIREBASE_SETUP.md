# دليل إعداد وربط Firebase — نظام إدارة العيادة الطبية

هذا النظام مبني بالكامل ليعمل مع قاعدة بيانات **Firebase** حقيقية (بدون بيانات وهمية أو LocalStorage بدلاً من قاعدة البيانات).

## 1. إنشاء مشروع Firebase
1. افتح [Firebase Console](https://console.firebase.google.com/).
2. اضغط **Add project** وأنشئ مشروعاً جديداً (مثال: `my-clinic-system`).
3. بعد إنشاء المشروع، اضغط على أيقونة الويب `</>` لإضافة تطبيق Web جديد وانسخ كائن `firebaseConfig`.

## 2. تفعيل الخدمات المطلوبة
من القائمة الجانبية في Firebase Console فعّل الخدمات التالية:
- **Authentication** → Sign-in method → فعّل **Email/Password**.
- **Cloud Firestore** → Create database → اختر المنطقة الأقرب لك (مثل `europe-west1`).
- **Storage** → Get started (لحفظ صور المرضى وشعار العيادة والمرفقات الطبية).
- **Hosting** (اختياري للنشر على الإنترنت).

## 3. ربط المشروع محلياً (ملف `.env`)
1. انسخ ملف `.env.example` إلى `.env`:
   ```bash
   cp .env.example .env
   ```
2. ضع القيم التي نسختها من `firebaseConfig`:
   ```env
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```

## 4. نشر قواعد الأمان والفهارس (Security Rules & Indexes)
يتضمن المشروع ملفات جاهزة لحماية البيانات الطبية وتطبيق الصلاحيات على مستوى قاعدة البيانات:
- `firestore.rules` — يمنع الوصول غير المصرح به ويحمي السجلات الطبية والروشتات حسب الدور (`admin`, `doctor`, `receptionist`).
- `firestore.indexes.json` — الفهارس المطلوبة للاستعلامات السريعة.
- `storage.rules` — يحمي ملفات وصور المرضى.

لنشرها باستخدام Firebase CLI:
```bash
npm install -g firebase-tools
firebase login
firebase use --add   # اختر مشروعك
firebase deploy --only firestore:rules,firestore:indexes,storage
```

## 5. تشغيل النظام محلياً
```bash
npm install
npm run dev
```
افتح المتصفح وأنشئ أول حساب من شاشة **إنشاء حساب جديد** بصلاحية **مدير النظام (Admin)**.

## 6. النشر على Firebase Hosting
```bash
npm run build
firebase deploy --only hosting
```

## 7. هيكل مجموعات Firestore
- `users`: حسابات المستخدمين والأدوار والصلاحيات.
- `patients`: ملفات المرضى والأكواد التلقائية (`P-1001`, `P-1002`, ...).
- `appointments`: الحجوزات والمواعيد مع منع التعارض.
- `medicalRecords`: السجلات والكشوف الطبية.
- `prescriptions`: الروشتات الطبية الإلكترونية.
- `payments`: المدفوعات والخصومات والمبالغ المتبقية.
- `expenses`: المصروفات اليومية للعيادة.
- `settings`: إعدادات العيادة والشعار والأسعار (`settings/clinic`).
- `counters`: عدّاد ذري لتوليد أكواد المرضى بدون تكرار (`counters/patients`).
