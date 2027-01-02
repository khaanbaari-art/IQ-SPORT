# IQ SPORT

سامانه هوشمند مدیریت فوتبال اسلام‌قلعه.

## فناوری
- React + TypeScript + Vite
- Supabase Auth / PostgreSQL / Storage
- رابط فارسی و راست‌چین، واکنش‌گرا برای موبایل و دسکتاپ
- آماده‌سازی برای بسته‌بندی اندروید با Capacitor در مرحله بعد

## راه‌اندازی
1. `npm install`
2. فایل `.env.example` را به `.env` تبدیل کنید.
3. مقدار `VITE_SUPABASE_URL` و `VITE_SUPABASE_PUBLISHABLE_KEY` را از پروژه IQ-SPORT تنظیم کنید.
4. `npm run dev`

## ورود
نسخه آغازین از شماره افغانستان و رمز عبور استفاده می‌کند. برای فعال‌شدن این روش در Supabase باید Phone provider روشن و تأیید شماره در مرحله ثبت‌نام خاموش باشد. تا زمانی که تنظیمات Auth بررسی نشده، ثبت‌نام واقعی ممکن است در سرور رد شود. پیامک OTP در این مرحله استفاده نمی‌شود.

هرگز کلید secret یا service_role را در برنامه موبایل یا متغیرهای VITE قرار ندهید.


## Google Sign-In on Android
- Android uses the native Google Credential Manager account picker through `@capgo/capacitor-social-login`; the web version continues using Supabase OAuth.
- Set the GitHub Actions repository variable `GOOGLE_WEB_CLIENT_ID` to the Web OAuth client ID from the same Google Cloud project used by Supabase.
- The Android OAuth client must use package name `com.iqsport.islamqala` and the SHA-1 fingerprint printed in the Android APK workflow summary. Create one Android OAuth client for each signing certificate.
- Supabase Authentication → Sign In / Providers → Google must have the same Web Client ID and Web Client Secret configured.
