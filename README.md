# نظام إدارة مشرفي الرحلات - همسة للسياحة (نسخة GitHub + Google Sheets)

- **الواجهة**: React بتترفع على **GitHub Pages** (مجانًا) وبتتبني أوتوماتيك.
- **الباك إند وقاعدة البيانات**: **Google Apps Script + Google Sheets** (مفيش سيرفر ولا PostgreSQL).
- **التنبيهات**: ترايجر في Apps Script بيفحص كل 5 دقايق ويجهز رسائل واتساب قبل الرحلة.

```
hemsa-github/
├─ frontend/        الواجهة (React + Vite)  ← config.js فيه رابط Apps Script
├─ apps-script/     Code.gs + appsscript.json  ← الباك إند
└─ .github/workflows/deploy.yml   النشر على GitHub Pages
```

---

## الخطوة 1: جهّز Google Sheet والباك إند

1. افتح [sheets.google.com](https://sheets.google.com) واعمل **Spreadsheet جديد** وسمّيه مثلًا `Hemsa Database`.
2. من القائمة: **Extensions (الإضافات) ← Apps Script**.
3. امسح أي كود موجود في `Code.gs` والصق محتوى الملف `apps-script/Code.gs` كله، واضغط حفظ.
4. من الشمال اضغط ⚙️ **Project Settings**:
   - فعّل **Show "appsscript.json" manifest file in editor**، وارجع للمحرر وافتح `appsscript.json` والصق محتوى `apps-script/appsscript.json` (ده بيظبط التوقيت على القاهرة).
   - انزل لـ **Script Properties** واضغط **Add script property** وضيف 3 قيم:

   | Property | Value |
   |---|---|
   | `ADMIN_EMAIL` | إيميل المدير اللي هتدخل بيه |
   | `ADMIN_PASSWORD` | كلمة مرور 8 حروف أو أكتر |
   | `ADMIN_NAME` | اسمك |

5. ارجع للمحرر، اختار الدالة **`setup`** من القائمة اللي فوق واضغط **Run**. هيطلب صلاحيات (Authorize): وافق (لو ظهرت "Google hasn't verified this app" اضغط Advanced ثم Go to project). ده بيعمل الشيتات والمدير وبيركّب ترايجر التنبيهات، وبيمسح `ADMIN_PASSWORD` من الإعدادات بعد ما ينشئ الحساب.
6. (اختياري) شغّل **`seedDemo`** لو عاوز بيانات تجريبية تشوف بيها النظام.
7. **Deploy ← New deployment ← Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
   - اضغط Deploy وانسخ الرابط (آخره `/exec`).

> أي تعديل بعد كده في `Code.gs` لازم تعمل **Deploy ← Manage deployments ← Edit ← New version** عشان يتطبق على نفس الرابط.

⚠️ **ملف الشيت فيه هاشات كلمات المرور وأرقام المشرفين: ما تشاركوش مع حد.**

## الخطوة 2: حط رابط الباك إند في الواجهة

افتح `frontend/public/config.js` وبدّل النص بالرابط اللي نسخته:

```js
window.HEMSA_API_URL = 'https://script.google.com/macros/s/XXXXXXXX/exec';
```

## الخطوة 3: ارفع على GitHub

1. اعمل Repository جديد على GitHub (مثلًا `hemsa`)، يفضل **Private**.
   (GitHub Pages لريبو Private محتاجة خطة مدفوعة؛ لو حسابك مجاني خلي الريبو Public. مفيش أسرار في الكود، الأسرار كلها في Apps Script.)
2. ارفع محتوى فولدر `hemsa-github` كله (فيه فولدر مخفي `.github`، تأكد إنه اترفع).
   - من الموقع: **Add file ← Upload files**، أو من CMD:

   ```bat
   cd hemsa-github
   git init
   git add .
   git commit -m "first commit"
   git branch -M main
   git remote add origin https://github.com/USERNAME/hemsa.git
   git push -u origin main
   ```
3. في الريبو: **Settings ← Pages ← Source: GitHub Actions**.
4. افتح تاب **Actions** وانتظر لما يخلص (✅). الرابط بيظهر في Settings ← Pages: `https://USERNAME.github.io/hemsa/`

كل مرة تعدّل وترفع على `main` الموقع بيتحدث لوحده.

---

## ملاحظات مهمة

- **السرعة**: كل طلب بيروح Apps Script وبيقرا الشيت، فهتلاقي كل عملية بتاخد من ثانية لـ 3 ثواني تقريبًا. ده طبيعي في Google Sheets.
- **كلمة المرور**: متشفرة (هاش + salt) داخل الشيت، لكن مش bcrypt لأن Apps Script مفيهوش. لو تسجيل الدخول بطيء قلّل `PBKDF_ITERATIONS` في أول `Code.gs`.
- **التنبيهات**: الترايجر بيشتغل كل 5 دقايق (تقدر تغير `SCHEDULER_EVERY_MINUTES` وتشغّل `installTrigger`). الحسابات المجانية في Apps Script ليها حد يومي لإجمالي وقت تشغيل الترايجرز، علشان كده ما تخليهاش كل دقيقة.
- **واتساب**: زي النسخة القديمة، زرار **إرسال** بيفتح واتساب برسالة جاهزة وانت تأكّد. للإرسال التلقائي (Cloud API) ضيف في Script Properties: `WHATSAPP_ACCESS_TOKEN` و `WHATSAPP_PHONE_NUMBER_ID` (واختياري `WHATSAPP_TEMPLATE_NAME` و `WHATSAPP_TEMPLATE_LANG` و `WHATSAPP_API_VERSION`).
  تحديثات "وصلت/اتقرأت" (Webhook) **تجريبية**: Meta ممكن ما تقبلش التحويل اللي بيعمله Apps Script، فما تعتمدش عليها.
- **الأمان**: أي حد معاه رابط `/exec` يقدر يبعت طلبات، لكن كل حاجة غير الدخول وطلب الحساب محتاجة توكن بعد تسجيل الدخول. محاولات الدخول الغلط محدودة لكل إيميل.
- **النسخ الاحتياطي**: البيانات في الشيت، خد نسخة منه من وقت للتاني (File ← Make a copy)، ومتغيرش أسماء الشيتات أو عناوين الأعمدة.
- **للتطوير المحلي**: من `frontend` شغّل `npm install` ثم `npm run dev`، وهيستخدم نفس `config.js`.
