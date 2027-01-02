import { cloneElement, isValidElement, useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode, type ReactElement } from 'react'
import {
  ArrowLeft, ArrowRight, CheckCircle2, CalendarDays, Clock, Check, Home, ImagePlus, Newspaper, LogOut, Menu, Moon, Pencil, Plus, Search,
  ShieldCheck, Sun, Trophy, Users, Volleyball, X, MapPin, Trash2, UserRound, CreditCard, Star, Bell, Send,
  CalendarCheck, Building2, RefreshCw, Shuffle, ListOrdered, Camera, Medal, Settings, MessageCircle, ExternalLink, History, Palette, Languages, LayoutGrid, UserCircle, ChevronLeft, Monitor, Heart
} from 'lucide-react'
import type { Session, User } from '@supabase/supabase-js'
import { App as CapacitorApp } from '@capacitor/app'
import { SocialLogin } from '@capgo/capacitor-social-login'
import { Capacitor } from '@capacitor/core'
import { PushNotifications } from '@capacitor/push-notifications'
import { supabase } from './lib/supabase'

const GOOGLE_WEB_CLIENT_ID = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID || ''
let nativeGoogleLoginInitialized = false

type Row = Record<string, any>
type Section = 'overview' | 'myVenue' | 'venues' | 'teams' | 'players' | 'matches' | 'tournaments' | 'bookings' | 'gallery' | 'news' | 'members' | 'settings'
type Field = { key: string; label: string; type?: string; required?: boolean; options?: { value: string; label: string }[]; placeholder?: string; wide?: boolean }

const formatMatchTimeRange = (value?: string, language: string = 'fa') => {
  if (!value) return 'ساعت تعیین نشده'
  const start = new Date(value)
  if (Number.isNaN(start.getTime())) return 'ساعت تعیین نشده'
  const end = new Date(start.getTime() + 60 * 60 * 1000)
  const locale = language === 'en' ? 'en-US' : language === 'ps' ? 'ps-AF' : 'fa-AF'
  const format = (date: Date) => (date.getHours() % 12 || 12).toLocaleString(locale) + ':' + date.getMinutes().toLocaleString(locale, { minimumIntegerDigits: 2, useGrouping: false })
  const period = start.getHours() >= 12 ? (language === 'en' ? 'PM' : language === 'ps' ? 'مازیګر' : 'بعدازظهر') : (language === 'en' ? 'AM' : language === 'ps' ? 'سهار' : 'قبل‌ازظهر')
  return format(start) + ' تا ' + format(end) + ' ' + period
}

const matchTimeSlots = Array.from({ length: 24 }, (_, hour) => {
  const next = (hour + 1) % 24
  const format = (value: number) => { const h = value % 12 || 12; return String(h) + ':۰۰' }
  const period = (value: number) => value >= 12 ? 'بعدازظهر' : 'قبل‌ازظهر'
  return { value: String(hour).padStart(2, '0') + ':00', label: format(hour) + ' تا ' + format(next) + ' ' + period(hour) }
})

const labels: Record<Section, string> = {
  overview: 'نمای کلی', myVenue: 'مجموعه من', venues: 'مجموعه‌های ورزشی', teams: 'تیم‌ها', players: 'بازیکنان',
  matches: 'مسابقات', tournaments: 'لیگ‌ها و جام‌ها', bookings: 'رزرو زمین', gallery: 'گالری تصاویر', news: 'اخبار', members: 'مدیریت دسترسی‌ها', settings: 'تنظیمات'
}

const englishText: Record<string, string> = Object.fromEntries([["نمای کلی","Dashboard"],["مجموعه من","My venue"],["مجموعه‌های ورزشی","Sports venues"],["تیم‌ها","Teams"],["بازیکنان","Players"],["مسابقات","Matches"],["لیگ‌ها و جام‌ها","Leagues & Cups"],["رزرو زمین","Venue bookings"],["گالری تصاویر","Photo gallery"],["مدیریت دسترسی‌ها","Access management"],["تنظیمات","Settings"],["خطایی رخ داد. دوباره تلاش کنید.","Something went wrong. Please try again."],["دسترسی لازم برای این کار را ندارید. مدیر مجموعه باید دسترسی شما را فعال کند.","You do not have permission. Ask the venue manager to grant access."],["این مورد قبلاً ثبت شده است.","This item has already been registered."],["کاربر جدید","New user"],["اتصال سرور تنظیم نشده است.","Server connection is not configured."],["رمز عبور باید حداقل ۸ حرف یا عدد داشته باشد.","Password must contain at least 8 characters."],["یک آدرس ایمیل معتبر وارد کنید.","Enter a valid email address."],["نام کامل را وارد کنید.","Enter your full name."],["ایمیل خود را از طریق لینک تأیید ارسال‌شده بررسی کنید.","Please check your email for the verification link."],["حساب ساخته شد، اما تکمیل مشخصات حساب نیاز به بررسی مدیر دارد.","Your account was created, but profile completion needs administrator review."],["حساب شما با موفقیت ساخته شد.","Your account was created successfully."],["حساب ثبت شد. لطفاً صندوق ایمیل خود را برای دریافت لینک تأیید بررسی کنید.","Your account is registered. Check your inbox for the verification link."],["با موفقیت وارد شدید.","You signed in successfully."],["نام مجموعه","Venue name"],["نوع مجموعه","Venue type"],["سالن فوتسال","Futsal hall"],["زمین چمن","Football pitch"],["هر دو","Both"],["شهر / منطقه","City / area"],["اسلام‌قلعه","Islam Qala"],["آدرس دقیق","Full address"],["نام مدیر مجموعه","Venue manager"],["شماره تماس","Phone number"],["عرض جغرافیایی","Latitude"],["طول جغرافیایی","Longitude"],["لینک گوگل‌مپ","Google Maps link"],["توضیحات","Description"],["مجموعه ورزشی","Sports venue"],["نام تیم","Team name"],["نام کوتاه","Short name"],["نام سرپرست","Team manager"],["توضیحات تیم","Team description"],["وضعیت تأیید","Approval status"],["تأیید و انتشار","Approve and publish"],["در انتظار تأیید","Pending approval"],["تیم","Team"],["نام بازیکن","Player name"],["شماره پیراهن","Jersey number"],["پُست بازیکن","Player position"],["مجموعه برگزارکننده","Organizing venue"],["نام لیگ یا جام","League or cup name"],["نوع رقابت","Competition type"],["لیگ","League"],["جام حذفی","Knockout cup"],["دوستانه","Friendly"],["ترکیبی","Mixed"],["ساختار مسابقات","Tournament format"],["لیگ دوره‌ای","Round-robin league"],["حذفی","Knockout"],["گروهی","Group stage"],["گروهی و حذفی","Groups and knockout"],["تاریخ آغاز","Start date"],["تاریخ پایان","End date"],["وضعیت","Status"],["پیش‌نویس","Draft"],["منتشرشده","Published"],["در جریان","Ongoing"],["پایان‌یافته","Completed"],["قوانین و توضیحات","Rules and notes"],["تورنمنت (اختیاری)","Tournament (optional)"],["بدون تورنمنت","No tournament"],["تیم میزبان","Home team"],["تیم مهمان","Away team"],["تاریخ و ساعت","Date and time"],["نام زمین / سالن","Pitch / hall name"],["مرحله / هفته","Round / week"],["برنامه‌ریزی‌شده","Scheduled"],["زنده","Live"],["تمام‌شده","Finished"],["به‌تعویق‌افتاده","Postponed"],["لغوشده","Cancelled"],["گل میزبان","Home goals"],["گل مهمان","Away goals"],["یادداشت","Notes"],["مجموعه","Venue"],["نام زمین","Pitch name"],["عنوان رزرو","Booking title"],["شروع","Start"],["پایان","End"],["کاربر","User"],["بدون نام","Unnamed"],["سطح دسترسی","Access role"],["مالک مجموعه","Venue owner"],["مدیر مجموعه","Venue administrator"],["مسئول برگزاری تورنمنت","Tournament organizer"],["کارمند / ثبت مسابقه","Staff / match recorder"],["مسابقه (اختیاری)","Match (optional)"],["بدون مسابقه","No match"],["شرح تصویر","Image caption"],["تیم حذف‌شده","Removed team"],["ابتدا وارد حساب شوید.","Please sign in first."],["بخش انتخاب‌شده معتبر نیست.","The selected section is invalid."],["تیم میزبان و مهمان باید متفاوت باشند.","Home and away teams must be different."],["زمان پایان باید بعد از زمان شروع باشد.","The end time must be after the start time."],["این زمین در ساعت انتخاب‌شده قبلاً رزرو شده است.","This venue is already booked for the selected time."],["برای بارگذاری تصویر، مجموعه ورزشی را مشخص کنید.","Select a venue before uploading an image."],["اطلاعات با موفقیت ذخیره شد.","Information saved successfully."],["آیا از حذف این مورد مطمئن هستید؟","Are you sure you want to delete this item?"],["مورد حذف شد.","Item deleted."],["ابتدا تیم‌ها را انتخاب کنید.","Select teams first."],["تیم‌ها به تورنمنت افزوده شدند.","Teams added to the tournament."],["برای قرعه‌کشی حداقل دو تیم ثبت کنید.","Register at least two teams for the draw."],["برای این تورنمنت قبلاً مسابقه ساخته شده است؛ برای جلوگیری از بازی تکراری، قرعه‌کشی دوباره انجام نشد.","Matches already exist for this tournament. The draw was not repeated to avoid duplicate fixtures."],["مرحله گروهی","Group stage"],["برگشت","Return leg"],["مرحله حذفی","Knockout stage"],["قرعه‌کشی دستی بر اساس ترتیب ثبت تیم‌ها انجام شد.","Manual draw completed using the registered team order."],["قرعه‌کشی خودکار و برنامه اولیه مسابقات ساخته شد.","Automatic draw and initial fixture schedule created."],["نشان IQ SPORT","IQ SPORT logo"],["خوش آمدید","Welcome"],["ساخت حساب جدید","Create a new account"],["برای ادامه، وارد حساب خود شوید.","Sign in to continue."],["اطلاعات خود را برای ایجاد حساب وارد کنید.","Enter your details to create an account."],["ورود","Sign in"],["ثبت‌نام","Register"],["نام و نام خانوادگی","Full name"],["نام کامل","Full name"],["آدرس ایمیل","Email address"],["رمز عبور","Password"],["حداقل ۸ حرف یا عدد","At least 8 characters"],["پنهان","Hide"],["نمایش","Show"],["لطفاً صبر کنید...","Please wait..."],["ورود به سامانه","Sign in"],["ایجاد حساب","Create account"],["اطلاعات هر حساب با دسترسی‌های امن نگهداری می‌شود.","Each account is protected with secure access controls."],["می‌توانید با حساب گوگل یا ایمیل و رمز عبور وارد شوید.","Continue with Google or use your email and password."],["سامانه هوشمند ورزش","Smart sports platform"],["بازی‌ها را","Manage the game"],["حرفه‌ای مدیریت کن.","Professionally."],["از برنامه مسابقات تا جدول لیگ و آمار تیم‌ها؛ همه‌چیز در یک جایگاه.","From fixtures and league tables to team statistics — all in one place."],["دسترسی امن و جداگانه برای هر حساب","Secure, separate access for every account."],["به خانواده فوتبال اسلام‌قلعه بپیوندید","Join the Islam Qala football community."],["به‌تعویق","Postponed"],["در انتظار","Pending"],["تأییدشده","Approved"],["سالن و چمن","Hall and pitch"],["بدون مدیر","No manager"],["مشاهده موقعیت روی نقشه","View location on map"],["بدون شماره","No phone"],["بدون سرپرست","No manager"],["بازیکن","Player"],["میزبان","Home"],["مهمان","Away"],["جام","Cup"],["رقابت","Competition"],["مسئول تورنمنت","Tournament organizer"],["کارمند","Staff"],["تصویر مسابقه","Match photo"],["گالری مجموعه","Venue gallery"],["مدیر کل سامانه","System administrator"],["حساب کاربری","User account"],["بستن فهرست","Close menu"],["مدیریت سامانه","System management"],["تازه‌سازی","Refresh"],["تغییر حالت","Toggle appearance"],["سامانه هوشمند فوتبال اسلام‌قلعه","Islam Qala smart football platform"],["ثبت مورد جدید","Add new item"],["بازگشت به تنظیمات","Back to settings"],["خروج از حساب","Sign out"],["انتخاب کنید","Select an option"],["تصویر / لوگو","Image / logo"],["تیم‌های ثبت‌شده توسط کاربران عادی تا زمان تأیید مدیر مجموعه منتشر نمی‌شوند.","Teams submitted by regular users remain unpublished until approved by the venue manager."],["انصراف","Cancel"],["در حال ذخیره...","Saving..."],["ذخیره اطلاعات","Save information"],["ویرایش","Edit"],["حذف","Delete"],["نمایش تصویر","View image"],["مجموعه","Venue"],["ورزش‌دوست","sports fan"],["فوتبال اسلام‌قلعه،","Islam Qala football,"],["یک‌جا و هوشمند","united and smart"],["مسابقات، مجموعه‌ها و رقابت‌های ورزشی را از یک مرکز مدیریت کنید.","Manage matches, venues and sports competitions from one central hub."],["ورزش‌های سالنی","Indoor sports"],["زمین‌های چمن فوتبال","Football pitches"],["سالن‌های فوتسال","Futsal halls"],["مجموعه‌های ورزشی","Sports venues"],["تیم‌های ثبت‌شده","Registered teams"],["بازیکنان","Players"],["لیگ‌ها و جام‌ها","Leagues and cups"],["سالن و زمین چمن","Halls and football pitches"],["تیم تأییدشده","approved teams"],["در تیم‌های ثبت‌شده","Across registered teams"],["رقابت‌های ورزشی","Sports competitions"],["مسابقات پیش‌رو","Upcoming matches"],["برنامه بازی‌های ثبت‌شده","Scheduled fixtures"],["همه مسابقات","All matches"],["همه","All"],["لیگ‌ها و جام‌ها","Leagues and cups"],["رقابت‌های فعال و منتشرشده","Active and published competitions"],["مشاهده همه","View all"],["تورنمنتی موجود نیست","No tournaments yet"],["لیگ یا جام جدید ایجاد کنید.","Create a new league or cup."],["هنوز مسابقه‌ای ثبت نشده است","No matches have been registered yet"],["با ثبت مسابقه، برنامه بازی‌ها اینجا نمایش داده می‌شود.","Registered fixtures will appear here."],["جستجو در این بخش...","Search this section..."],["مورد","items"],["جدول امتیازات","Standings"],["بر پایه نتایج مسابقات پایان‌یافته","Based on completed match results"],["تیم","Team"],["ب","P"],["و","W"],["م","D"],["ش","L"],["تفاضل","GD"],["امتیاز","Pts"],["گروه ","Group "],["ثبت تیم‌ها و قرعه‌کشی","Register teams and draw fixtures"],["ابتدا تیم‌های شرکت‌کننده را انتخاب کنید؛ سپس قرعه‌کشی و برنامه بازی‌ها را بسازید.","Select participating teams, then create the draw and fixture schedule."],["ثبت تیم‌های انتخاب‌شده","Register selected teams"],["قرعه‌کشی خودکار","Automatic draw"],["قرعه‌کشی دستی","Manual draw"],["در حال دریافت اطلاعات...","Loading information..."],["هنوز اطلاعاتی ثبت نشده است","No information has been added yet"],["با افزودن مورد جدید، اطلاعات این بخش در سامانه نمایش داده می‌شود.","Add a new item to display information here."],["ثبت اولین مورد","Add the first item"],["مدیریت اطلاعات","Manage information"],["انتخاب کنید","Select an option"],["نمای کلی فعالیت‌های ورزشی اسلام‌قلعه","Sports activity overview for Islam Qala"],["سالن‌های فوتسال و زمین‌های چمن را مدیریت کنید.","Manage futsal halls and football pitches."],["تیم‌ها، نشان رسمی و وضعیت تأیید آن‌ها.","Teams, official badges and approval status."],["فهرست بازیکنان، شماره پیراهن و پُست بازی.","Player lists, shirt numbers and positions."],["برنامه مسابقات، زمان برگزاری و ثبت نتیجه.","Fixtures, kickoff times and match results."],["ساخت لیگ و جام، ثبت تیم‌ها و قرعه‌کشی.","Create leagues and cups, register teams and draw fixtures."],["رزرو و مدیریت ساعت‌های استفاده از زمین.","Manage venue reservations and time slots."],["تصاویر مسابقات و مجموعه‌های ورزشی.","Photos from matches and sports venues."],["مدیران و مسئولان هر مجموعه و سطح دسترسی آن‌ها.","Venue managers and access permissions."],["تنظیمات سامانه و راه‌های ارتباط با پشتیبانی.","System settings and support contacts."],["مشاهده و مدیریت مشخصات حساب","View and manage your profile"],["تم‌ها و رنگ‌بندی","Themes and colors"],["انتخاب از میان هشت رنگ سیستم","Choose from eight system colors"],["مدل آیکون‌ها","Icon styles"],["تغییر ظاهر آیکون‌های سراسر برنامه","Change icons throughout the app"],["زبان برنامه","App language"],["فارسی و انگلیسی","Persian and English"],["ارتباط با سازنده","Contact developer"],["مشخصات حساب واردشده","Signed-in account details"],["انتخاب تم رنگی","Choose a color theme"],["هشت رنگ برای ظاهر سراسر برنامه","Eight colors for the entire app"],["زمردی","Emerald"],["آبی","Blue"],["بنفش","Violet"],["گلبهی","Rose"],["نارنجی","Orange"],["فیروزه‌ای","Teal"],["خاکستری","Slate"],["طلایی","Gold"],["ظاهر یکپارچه آیکون‌های سیستم را انتخاب کنید","Choose a consistent icon style"],["گرد و مدرن","Rounded and modern"],["ساده و تیز","Simple and sharp"],["ضخیم و برجسته","Bold and prominent"],["زبان موردنظر را انتخاب کنید","Choose your preferred language"],["ترجمه کامل همه بخش‌ها در مرحله بعدی تکمیل می‌شود.","The app interface is available in Persian and English."],["برای پشتیبانی و پیشنهادها پیام بفرستید","Message us for support and suggestions"],["گفت‌وگو در واتساپ","Chat on WhatsApp"],["خوش آمدید، ","Welcome, "],["ورزش‌دوست","sports fan"],["فوتبال اسلام‌قلعه،","Islam Qala football,"],["یک‌جا و هوشمند","united and smart"],["مسابقات، مجموعه‌ها و رقابت‌های ورزشی را از یک مرکز مدیریت کنید.","Manage matches, venues and sports competitions from one central hub."],["نمای هوایی زمین فوتبال چمن","Aerial view of a football pitch"],["مسابقه فوتسال در سالن سرپوشیده","Futsal match in an indoor arena"],["سالن‌های فوتسال","Futsal halls"],["تیم‌های ثبت‌شده","Registered teams"],["تیم تأییدشده","approved teams"],["در تیم‌های ثبت‌شده","Across registered teams"],["رقابت‌های ورزشی","Sports competitions"],["مسابقات پیش‌رو","Upcoming matches"],["برنامه بازی‌های ثبت‌شده","Scheduled fixtures"],["همه مسابقات","All matches"],["رقابت‌های فعال و منتشرشده","Active and published competitions"],["مشاهده همه","View all"],["تورنمنتی موجود نیست","No tournaments yet"],["لیگ یا جام جدید ایجاد کنید.","Create a new league or cup."],["هنوز مسابقه‌ای ثبت نشده است","No matches have been registered yet"],["با ثبت مسابقه، برنامه بازی‌ها اینجا نمایش داده می‌شود.","Registered fixtures will appear here."],["جستجو در این بخش...","Search this section..."],["جدول امتیازات · ","Standings · "],["بر پایه نتایج مسابقات پایان‌یافته","Based on completed match results"],["تفاضل","GD"],["امتیاز","Points"],["گروه ","Group "],["ثبت تیم‌ها و قرعه‌کشی","Register teams and draw fixtures"],["ابتدا تیم‌های شرکت‌کننده را انتخاب کنید؛ سپس قرعه‌کشی و برنامه بازی‌ها را بسازید.","Select participating teams, then create the draw and fixture schedule."],["ثبت تیم‌های انتخاب‌شده","Register selected teams"],["قرعه‌کشی خودکار","Automatic draw"],["قرعه‌کشی دستی","Manual draw"],["در حال دریافت اطلاعات...","Loading information..."],["هنوز اطلاعاتی ثبت نشده است","No information has been added yet"],["با افزودن مورد جدید، اطلاعات این بخش در سامانه نمایش داده می‌شود.","Add a new item to display information here."],["ثبت اولین مورد","Add the first item"],["مدیریت اطلاعات","Manage information"],["بستن فهرست","Close menu"],["مدیریت سامانه","System management"],["ثبت مورد جدید","Add new item"],["بازگشت به تنظیمات","Back to settings"],["انتخاب کنید","Select an option"],["تصویر / لوگو","Image / logo"],["تیم‌های ثبت‌شده توسط کاربران عادی تا زمان تأیید مدیر مجموعه منتشر نمی‌شوند.","Teams submitted by regular users remain unpublished until approved by the venue manager."],["انصراف","Cancel"],["در حال ذخیره...","Saving..."],["ذخیره اطلاعات","Save information"],["ویرایش","Edit"],["حذف","Delete"],["نمایش تصویر","View image"],["سالن و زمین چمن","Halls and football pitches"],["سالن و چمن","Hall and pitch"],["بدون مدیر","No manager"],["بدون شماره","No phone"],["بدون سرپرست","No manager"],["تصویر مسابقه","Match photo"],["گالری مجموعه","Venue gallery"],["میزبان","Home"],["مهمان","Away"],["جام","Cup"],["رقابت","Competition"],["مسئول تورنمنت","Tournament organizer"],["کارمند","Staff"],["ک","U"],["تازه‌سازی","Refresh"],["تغییر حالت","Toggle appearance"],["سامانه هوشمند فوتبال اسلام‌قلعه","Islam Qala Smart Football"],["سامانه هوشمند ورزش","Smart Sports Platform"],["بازی‌ها را","Manage the game"],["حرفه‌ای مدیریت کن.","Professionally."],["از برنامه مسابقات تا جدول لیگ و آمار تیم‌ها؛ همه‌چیز در یک جایگاه.","From fixtures and league tables to team statistics — all in one place."],["دسترسی امن و جداگانه برای هر حساب","Secure, separate access for every account"],["به خانواده فوتبال اسلام‌قلعه بپیوندید","Join the Islam Qala football community"],["ثبت","Create"],["خوش آمدید،","Welcome,"],["جدول امتیازات ·","Standings ·"],["گروه","Group"]])

const pashtoText: Record<string,string> = {
'نمای کلی':'عمومي کتنه','مجموعه من':'زما ورزشي مرکز','مجموعه‌های ورزشی':'ورزشي مرکزونه','تیم‌ها':'لوبډلې','بازیکنان':'لوبغاړي','مسابقات':'سیالۍ','لیگ‌ها و جام‌ها':'لیګونه او جامونه','رزرو زمین':'د میدان بکینګ','گالری تصاویر':'د انځورونو ګالري','اخبار':'خبرونه','مدیریت دسترسی‌ها':'د لاسرسي مدیریت','تنظیمات':'تنظیمات','مدیریت سامانه':'د سیستم مدیریت',
'نام کامل':'بشپړ نوم','آدرس ایمیل':'برېښنالیک','رمز عبور':'پټ نوم','ورود':'ننوتل','ثبت‌نام':'نوم‌لیکنه','خوش آمدید':'ښه راغلاست','ساخت حساب جدید':'نوی حساب جوړول','ایجاد حساب':'حساب جوړول','برای ادامه، وارد حساب خود شوید.':'د دوام لپاره خپل حساب ته ننوځئ.',
'جستجو در این بخش...':'په دې برخه کې لټون...','در حال دریافت اطلاعات...':'معلومات ترلاسه کېږي...','مورد':'توکي','حذف':'ړنګول','ویرایش':'سمون','ذخیره اطلاعات':'معلومات خوندي کول','انصراف':'لغوه کول','بازگشت':'شاته تګ','تازه‌سازی':'تازه کول',
'جزئیات مسابقه':'د سیالۍ جزئیات','مسابقه IQ SPORT':'د IQ SPORT سیالي','شروع مسابقه تا':'د سیالۍ تر پیل پورې','تیم میزبان':'کوربه لوبډله','تیم مهمان':'مېلمه لوبډله','گل‌زنان مسابقه':'د سیالۍ ګول وهونکي','کارت‌های بازیکنان':'د لوبغاړو کارتونه','بهترین بازیکن مسابقه':'د سیالۍ غوره لوبغاړی','این مسابقه هنوز پایان نیافته است؛ زمان و محل برگزاری را در بالا ببینید.':'دا سیالي لا پای ته نه ده رسېدلې؛ د لوبې وخت او ځای پورته وګورئ.',
'جدول':'جدول','مسابقات پیش‌رو':'راتلونکې سیالۍ','بازی‌های پایان‌یافته':'پای ته رسېدلې سیالۍ','جدول رده‌بندی':'د درجه‌بندۍ جدول','آمار بازیکنان':'د لوبغاړو شمېرې','گلزنان برتر و کارت‌های ثبت‌شده':'غوره ګول وهونکي او ثبت شوي کارتونه','هنوز تیمی برای این تورنمنت ثبت نشده است.':'د دې ټورنمنټ لپاره لا لوبډله نه ده ثبت شوې.',
'نوع مسابقه':'د سیالۍ ډول','دوستانه':'دوستانه','تورنمنت':'ټورنمنټ','لیگ':'لیګ','جام حذفی':'حذفي جام','رقابت':'سیالي','مشخصات تورنمنت':'د ټورنمنټ معلومات','مشاهده تورنمنت':'ټورنمنټ وګورئ',
'مجموعه برگزارکننده':'ترسره کوونکی ورزشي مرکز','نام لیگ یا جام':'د لیګ یا جام نوم','نوع رقابت':'د سیالۍ ډول','ساختار مسابقات':'د سیالیو جوړښت','تاریخ آغاز':'د پیل نېټه','تاریخ پایان':'د پای نېټه','وضعیت':'حالت','منتشرشده':'خپور شوی','در جریان':'روان','پایان‌یافته':'پای ته رسېدلی','پیش‌نویس':'مسوده',
'ساعت تعیین نشده':'وخت نه دی ټاکل شوی','قبل‌ازظهر':'سهار','بعدازظهر':'مازیګر','روز':'ورځ','امتیاز':'نمرې','بازی':'لوبه','برد':'ګټل','مساوی':'مساوي','باخت':'بایلل','گل':'ګول','بازگشت به لیگ‌ها و جام‌ها':'لیګونو او جامونو ته بېرته ستنېدل',
'سامانه هوشمند ورزش':'د ورزش هوښیار سیستم','بازی‌ها را':'لوبې','حرفه‌ای مدیریت کن.':'په مسلکي ډول تنظیم کړئ.','از برنامه مسابقات تا جدول لیگ و آمار تیم‌ها؛ همه‌چیز در یک جایگاه.':'د سیالیو له مهالوېش څخه د لیګ تر جدول او د لوبډلو تر شمېرو؛ هر څه په یوه ځای کې.','دسترسی امن و جداگانه برای هر حساب':'د هر حساب لپاره خوندي او جلا لاسرسی','به خانواده فوتبال اسلام‌قلعه بپیوندید':'د اسلام‌قلعې د فوټبال له کورنۍ سره یوځای شئ',
'نام مجموعه':'د ورزشي مرکز نوم','نوع مجموعه':'د مرکز ډول','سالن فوتسال':'د فوټسال تالار','زمین چمن':'د فوټبال شنه میدان','هر دو':'دواړه','شهر / منطقه':'ښار / سیمه','اسلام‌قلعه':'اسلام‌قلعه','آدرس دقیق':'کره پته','نام مدیر مجموعه':'د مرکز د مدیر نوم','شماره تماس':'د اړیکې شمېره','عرض جغرافیایی':'جغرافیایي عرض','طول جغرافیایی':'جغرافیایي طول','لینک گوگل‌مپ':'د ګوګل نقشې لینک','توضیحات':'تشریحات','مجموعه ورزشی':'ورزشي مرکز','نام تیم':'د لوبډلې نوم','نام کوتاه':'لنډ نوم','نام سرپرست':'د لوبډلې د مسؤل نوم','توضیحات تیم':'د لوبډلې تشریحات','وضعیت تأیید':'د تایید حالت','تأیید و انتشار':'تایید او خپرول','در انتظار تأیید':'د تایید په تمه','نام بازیکن':'د لوبغاړي نوم','شماره پیراهن':'د کمیس شمېره','پُست بازیکن':'د لوبغاړي پوزیشن',
'لیگ دوره‌ای':'د لیګ پړاویز سیستم','حذفی':'حذفي','گروهی':'ګروپي','گروهی و حذفی':'ګروپي او حذفي','قوانین و توضیحات':'قوانین او یادښتونه','تورنمنت (اختیاری)':'ټورنمنټ (اختیاري)','بدون تورنمنت':'له ټورنمنټ پرته','تاریخ و ساعت':'نېټه او وخت','نام زمین / سالن':'د میدان / تالار نوم','مرحله / هفته':'پړاو / اوونۍ','برنامه‌ریزی‌شده':'مهالوېش شوی','زنده':'ژوندۍ','تمام‌شده':'پای ته رسېدلې','به‌تعویق‌افتاده':'ځنډول شوې','لغوشده':'لغوه شوې','گل میزبان':'د کوربه ګولونه','گل مهمان':'د مېلمه ګولونه','یادداشت':'یادښت','نام زمین':'د میدان نوم','عنوان رزرو':'د بکینګ سرلیک','شروع':'پیل','پایان':'پای','کاربر':'کارن','بدون نام':'بې نومه','سطح دسترسی':'د لاسرسي کچه','مالک مجموعه':'د مرکز مالک','مدیر مجموعه':'د مرکز مدیر','مسئول برگزاری تورنمنت':'د ټورنمنټ تنظیموونکی','کارمند / ثبت مسابقه':'کارکوونکی / د سیالۍ ثبتوونکی','بدون مسابقه':'پرته له سیالۍ','شرح تصویر':'د انځور تشریح','ابتدا وارد حساب شوید.':'لومړی خپل حساب ته ننوځئ.','بخش انتخاب‌شده معتبر نیست.':'ټاکل شوې برخه سمه نه ده.','تیم میزبان و مهمان باید متفاوت باشند.':'کوربه او مېلمه لوبډلې باید بېلې وي.','اطلاعات با موفقیت ذخیره شد.':'معلومات په بریالیتوب خوندي شول.','آیا از حذف این مورد مطمئن هستید؟':'ایا د دې توکي له ړنګولو ډاډه یاست؟','مورد حذف شد.':'توکی ړنګ شو.','ابتدا تیم‌ها را انتخاب کنید.':'لومړی لوبډلې وټاکئ.','تیم‌ها به تورنمنت افزوده شدند.':'لوبډلې ټورنمنټ ته ورزیاتې شوې.','برای قرعه‌کشی حداقل دو تیم ثبت کنید.':'د قرعه‌کشۍ لپاره لږ تر لږه دوه لوبډلې ثبت کړئ.','مرحله گروهی':'ګروپي پړاو','برگشت':'بېرته','مرحله حذفی':'حذفي پړاو','قرعه‌کشی خودکار':'اتومات قرعه‌کشي','قرعه‌کشی دستی':'لاسي قرعه‌کشي','در حال ذخیره...':'معلومات خوندي کېږي...','ثبت مورد جدید':'نوی توکی ثبتول','ثبت اولین مورد':'لومړی توکی ثبت کړئ','هنوز اطلاعاتی ثبت نشده است':'تر اوسه معلومات نه دي ثبت شوي','مشاهده همه':'ټول وګورئ','همه مسابقات':'ټولې سیالۍ','همه':'ټول','جدول امتیازات':'د نمرو جدول','بر پایه نتایج مسابقات پایان‌یافته':'د پای ته رسېدلو سیالیو د پایلو پر بنسټ','ثبت تیم‌ها و قرعه‌کشی':'د لوبډلو ثبت او قرعه‌کشي','ثبت تیم‌های انتخاب‌شده':'ټاکل شوې لوبډلې ثبت کړئ','انتخاب کنید':'وټاکئ','تصویر / لوگو':'انځور / نښان','نمایش تصویر':'انځور وګورئ','بازیکن':'لوبغاړی','میزبان':'کوربه','مهمان':'مېلمه','جام':'جام','مسئول تورنمنت':'د ټورنمنټ مسؤل','کارمند':'کارکوونکی','مدیر کل سامانه':'د سیستم عمومي مدیر','حساب کاربری':'کارن حساب','بستن فهرست':'لړلیک بندول','خروج از حساب':'له حسابه وتل','مدیریت اطلاعات':'د معلوماتو مدیریت','انتخاب تم رنگی':'د رنګ بڼه وټاکئ','هشت رنگ برای ظاهر سراسر برنامه':'د ټول اپ لپاره اته رنګونه','زمردی':'زمردي','آبی':'آبي','بنفش':'ارغواني','گلبهی':'ګلابي','نارنجی':'نارنجي','فیروزه‌ای':'فیروزه‌يي','خاکستری':'خړ','طلایی':'زرین','ارتباط با سازنده':'له جوړوونکي سره اړیکه','برای پشتیبانی و پیشنهادها پیام بفرستید':'د ملاتړ او وړاندیزونو لپاره پیغام واستوئ','گفت‌وگو در واتساپ':'په واټس‌اپ کې خبرې','زبان برنامه':'د اپ ژبه','زبان موردنظر را انتخاب کنید':'خپله خوښه ژبه وټاکئ','زبان برنامه ذخیره می‌شود و در بخش‌های مختلف اعمال می‌گردد.':'ستاسو د ژبې ټاکنه خوندي کېږي او د اپ په ټولو برخو کې پلي کېږي.','مسابقه':'سیالي','مسابقات این مجموعه':'د دې مرکز سیالۍ','تورنمنت‌های این مجموعه':'د دې مرکز ټورنمنټونه','هنوز مدیریتی برای شما ثبت نشده است':'تر اوسه ستاسو لپاره د مدیریت لاسرسی نه دی ثبت شوی.','مسابقات و تورنمنت‌های هر مجموعه را جداگانه مدیریت کنید.':'د هر ورزشي مرکز سیالۍ او ټورنمنټونه جلا تنظیم کړئ.','تورنمنت‌های جاری مجموعه':'د مرکز روان ټورنمنټونه','هنوز تورنمنت جاری وجود ندارد.':'اوس مهال د دې مرکز کوم روان ټورنمنټ نشته.','ایجاد مسابقه':'سیالي جوړه کړئ','ایجاد تورنمنت':'ټورنمنټ جوړ کړئ'
}

function Localized({enabled, language, children}:{enabled:boolean; language:string; children:ReactNode}) {
  if (!enabled && language !== 'ps') return <>{children}</>
  const dictionary = language === 'ps' ? pashtoText : englishText
  const walk = (node: ReactNode): ReactNode => {
    if (typeof node === 'string') {
      const key = node.trim()
      const value = dictionary[key]
      return value ? node.replace(key, value) : node
    }
    if (Array.isArray(node)) return node.map(item => walk(item))
    if (isValidElement(node)) {
      const props: Record<string, any> = { ...(node.props as any) }
      for (const key of ['title','placeholder','aria-label','alt']) if (typeof props[key] === 'string') props[key] = dictionary[props[key]] || props[key]
      if (props.children !== undefined) props.children = walk(props.children)
      return cloneElement(node as ReactElement<any>, props)
    }
    return node
  }
  return <>{walk(children)}</>
}

const icons: Record<Section, any> = {
  overview: Home, myVenue: Building2, venues: Building2, teams: ShieldCheck, players: Users, matches: Volleyball,
  tournaments: Trophy, bookings: CalendarCheck, gallery: Camera, news: Newspaper, members: Users, settings: Settings
}
const tableFor: Partial<Record<Section, string>> = {
  venues: 'venues', teams: 'teams', players: 'players', matches: 'matches',
  tournaments: 'tournaments', bookings: 'venue_bookings', gallery: 'gallery_items', news: 'news', members: 'venue_members'
}
const localDateKey = (date: Date) => [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-')
const matchDateKey = (value?: string) => value ? localDateKey(new Date(value)) : ''
const shiftDateKey = (offset: number) => { const d = new Date(); d.setHours(12,0,0,0); d.setDate(d.getDate()+offset); return localDateKey(d) }
const faDate = (value?: string, language: string = 'fa') => value ? new Intl.DateTimeFormat(language === 'en' ? 'en-US-u-ca-persian' : language === 'ps' ? 'ps-AF-u-ca-persian' : 'fa-IR-u-ca-persian', { dateStyle: 'medium', timeStyle: value.includes('T') ? 'short' : undefined }).format(new Date(value)) : '—'
const solarToday = (date = new Date()) => { const parts = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { year:'numeric', month:'numeric', day:'numeric', weekday:'long' }).formatToParts(date); const part = (type:string) => parts.find(p=>p.type===type)?.value || ''; return `${part('year')}/${part('month')}/${part('day')} ${part('weekday')}` }
const toLocalInput = (value?: string) => value ? new Date(value).toISOString().slice(0, 16) : ''
const prettyError = (error: any) => {
  const message = error?.message || 'خطایی رخ داد. دوباره تلاش کنید.'
  if (message.includes('row-level security')) return 'دسترسی لازم برای این کار را ندارید. مدیر مجموعه باید دسترسی شما را فعال کند.'
  if (message.includes('duplicate key')) return 'این مورد قبلاً ثبت شده است.'
  return message
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [googlePasswordSetup, setGooglePasswordSetup] = useState(false)
  const [confirmPassword, setConfirmPassword] = useState('')
  const [profile, setProfile] = useState<Row | null>(null)
  const [section, setSection] = useState<Section>('overview')
  const [activeTournamentId, setActiveTournamentId] = useState('')
  const [activeTournamentTab, setActiveTournamentTab] = useState<'table'|'fixtures'|'finished'|'players'>('table')
  const [activeVenueFilterId, setActiveVenueFilterId] = useState('')
  const [matchVenueFilter, setMatchVenueFilter] = useState('')
  const [homeMatchDay, setHomeMatchDay] = useState<'yesterday'|'today'|'tomorrow'|'dayAfterTomorrow'>('today')
  const [data, setData] = useState<Record<string, Row[]>>({})
  const [memberships, setMemberships] = useState<Row[]>([])
  const [profiles, setProfiles] = useState<Row[]>([])
  const [loading, setLoading] = useState(false)
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState<Row | null>(null)
  const [form, setForm] = useState<Row>({})
  const [formError, setFormError] = useState('')
  const [search, setSearch] = useState('')
  const [dark, setDark] = useState(false)
  const [theme, setTheme] = useState(() => localStorage.getItem('iq-theme') || 'emerald')
  const [iconStyle, setIconStyle] = useState(() => localStorage.getItem('iq-icons') || 'rounded')
  const [language, setLanguage] = useState(() => localStorage.getItem('iq-language') || 'fa')
  const [settingsPage, setSettingsPage] = useState('menu')
  const [profileNameDraft, setProfileNameDraft] = useState('')
  const [profileBusy, setProfileBusy] = useState(false)
  const [newAccountPassword, setNewAccountPassword] = useState('')
  const [confirmAccountPassword, setConfirmAccountPassword] = useState('')
  const [pinEnabled, setPinEnabled] = useState(() => localStorage.getItem('iq-pin-enabled') === 'true')
  const [pinHash, setPinHash] = useState(() => localStorage.getItem('iq-pin-hash') || '')
  const [pinEntry, setPinEntry] = useState('')
  const [pinNew, setPinNew] = useState('')
  const [pinConfirm, setPinConfirm] = useState('')
  const [pinUnlocked, setPinUnlocked] = useState(() => localStorage.getItem('iq-pin-enabled') !== 'true')
  const [favoriteTeamIds, setFavoriteTeamIds] = useState<string[]>([])
  const [showSubscriptionCard, setShowSubscriptionCard] = useState(false)
  const [notifications, setNotifications] = useState<Row[]>([])
  const [notificationHistory, setNotificationHistory] = useState<Row[]>([])
  const [showNotifications, setShowNotifications] = useState(false)
  const [announcementTitle, setAnnouncementTitle] = useState('')
  const [announcementBody, setAnnouncementBody] = useState('')
  const [announcementBusy, setAnnouncementBusy] = useState(false)
  const [updateNoticeEnabled, setUpdateNoticeEnabled] = useState(false)
  const [updateNoticeBusy, setUpdateNoticeBusy] = useState(false)
  const [notificationAudience, setNotificationAudience] = useState<'all'|'team'>('all')
  const [notificationTeamId, setNotificationTeamId] = useState('')
  const [codeDuration, setCodeDuration] = useState('1')
  const [lastGeneratedCode, setLastGeneratedCode] = useState('')
  const [redeemCode, setRedeemCode] = useState('')
  const [redeemBusy, setRedeemBusy] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const english = language === 'en'
  const pashto = language === 'ps'
  const tr = (fa: string, en: string, ps?: string) => english ? en : pashto ? (ps || pashtoText[fa] || fa) : fa
  const displayLabels: Record<Section,string> = english ? {overview:'Dashboard',myVenue:'My venue',venues:'Sports venues',teams:'Teams',players:'Players',matches:'Matches',tournaments:'Leagues & Cups',bookings:'Bookings',gallery:'Gallery',news:'News',members:'Access management',settings:'Settings'} : pashto ? {overview:'عمومي کتنه',myVenue:'زما ورزشي مرکز',venues:'ورزشي مرکزونه',teams:'لوبډلې',players:'لوبغاړي',matches:'سیالۍ',tournaments:'لیګونه او جامونه',bookings:'بکینګونه',gallery:'انځورونه',news:'خبرونه',members:'د لاسرسي مدیریت',settings:'تنظیمات'} : labels
  const [selectedTeams, setSelectedTeams] = useState<string[]>([])
  const [drawBusy, setDrawBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [venueInteriorPhoto1, setVenueInteriorPhoto1] = useState<File | null>(null)
  const [venueInteriorPhoto2, setVenueInteriorPhoto2] = useState<File | null>(null)
  const [transferPlayer, setTransferPlayer] = useState<Row | null>(null)
  const [transferToTeam, setTransferToTeam] = useState('')
  const [transferPublish, setTransferPublish] = useState(true)
  const [transferTitle, setTransferTitle] = useState('')
  const [transferBody, setTransferBody] = useState('')
  const [transferImage, setTransferImage] = useState<File | null>(null)
  const [transferBusy, setTransferBusy] = useState(false)
  const [playerProfile, setPlayerProfile] = useState<Row | null>(null)
  const [teamDetail, setTeamDetail] = useState<Row | null>(null)
  const [venueDetail, setVenueDetail] = useState<Row | null>(null)
  const [newsDetail, setNewsDetail] = useState<Row | null>(null)
  const [matchDetail, setMatchDetail] = useState<Row | null>(null)
  const [teamFollowers, setTeamFollowers] = useState<Row[]>([])
  const [matchPredictions, setMatchPredictions] = useState<Row[]>([])
  const [followBusy, setFollowBusy] = useState(false)
  const [predictionBusy, setPredictionBusy] = useState(false)
  const [clockNow, setClockNow] = useState(() => Date.now())
  const [resultModal, setResultModal] = useState(false)
  const [resultMatch, setResultMatch] = useState<Row | null>(null)
  const [resultForm, setResultForm] = useState<Row>({ home_score: 0, away_score: 0, match_events: [], best_player_id: '', tournament_id: '' })
  const [resultPhoto, setResultPhoto] = useState<File | null>(null)
  const [resultBusy, setResultBusy] = useState(false)
  const [playerHistory, setPlayerHistory] = useState<Row[]>([])
  const [playerHistoryBusy, setPlayerHistoryBusy] = useState(false)

  useEffect(() => {
    const current = session?.user
    if (!current) { setGooglePasswordSetup(false); return }
    setEmail(current.email || '')
    setFullName(String(current.user_metadata?.full_name || current.user_metadata?.name || ''))
    setGooglePasswordSetup(current.app_metadata?.provider === 'google' && current.user_metadata?.iq_password_setup_complete !== true)
  }, [session?.user?.id, session?.user?.app_metadata?.provider, session?.user?.user_metadata?.iq_password_setup_complete])

  useEffect(() => {
    if (!supabase || !teamDetail?.id) { setTeamFollowers([]); return }
    let active = true
    void supabase.from('team_followers').select('user_id').eq('team_id', teamDetail.id).then(({data:rows,error}) => {
      if (active && !error) setTeamFollowers(rows || [])
    })
    return () => { active = false }
  }, [teamDetail?.id])

  useEffect(() => {
    if (!supabase || !matchDetail?.id) { setMatchPredictions([]); return }
    let active = true
    void supabase.from('match_predictions').select('user_id,prediction').eq('match_id', matchDetail.id).then(({data:rows,error}) => {
      if (active && !error) setMatchPredictions(rows || [])
    })
    return () => { active = false }
  }, [matchDetail?.id])

  const toggleTeamFollow = async () => {
    if (!supabase || !user || !teamDetail || followBusy) return
    setFollowBusy(true)
    try {
      const already = teamFollowers.some(row => row.user_id === user.id)
      if (already) {
        const {error} = await supabase.from('team_followers').delete().eq('team_id',teamDetail.id).eq('user_id',user.id)
        if (error) throw error
        setTeamFollowers(rows => rows.filter(row => row.user_id !== user.id))
      } else {
        const {data:row,error} = await supabase.from('team_followers').insert({team_id:teamDetail.id,user_id:user.id}).select('user_id').single()
        if (error) throw error
        setTeamFollowers(rows => [...rows,row])
      }
    } catch (error:any) { setNotice(prettyError(error)) }
    finally { setFollowBusy(false) }
  }

  const submitMatchPrediction = async (prediction: 'home'|'draw'|'away') => {
    if (!supabase || !user || !matchDetail || predictionBusy || matchPredictions.some(row => row.user_id === user.id)) return
    if (matchDetail.status === 'completed' || matchDetail.status === 'live' || new Date(matchDetail.kickoff_at).getTime() <= Date.now()) {
      setNotice('مهلت پیش‌بینی این مسابقه به پایان رسیده است.')
      return
    }
    setPredictionBusy(true)
    try {
      const {data:row,error} = await supabase.from('match_predictions').insert({match_id:matchDetail.id,user_id:user.id,prediction}).select('user_id,prediction').single()
      if (error) throw error
      setMatchPredictions(rows => [...rows,row])
      setNotice('پیش‌بینی شما ثبت شد و دیگر قابل تغییر یا لغو نیست.')
    } catch (error:any) { setNotice(prettyError(error)) }
    finally { setPredictionBusy(false) }
  }

  useEffect(() => {
    if (!matchDetail) return
    setClockNow(Date.now())
    const timer = window.setInterval(() => setClockNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [matchDetail?.id])

  const user = session?.user ?? null
  useEffect(() => {
    const onBack = () => { if (modal) setModal(false); else if (newsDetail) setNewsDetail(null); else if (matchDetail) setMatchDetail(null); else if (playerProfile) setPlayerProfile(null); else if (teamDetail) setTeamDetail(null); else if (venueDetail) setVenueDetail(null); else if (activeTournamentId) setActiveTournamentId(''); else if (mobileNav) setMobileNav(false); else if (section === 'settings' && settingsPage !== 'menu') setSettingsPage('menu'); else if (section !== 'overview') { setSection('overview'); setSearch('') } }
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onBack() }
    window.addEventListener('popstate', onBack); window.addEventListener('keydown', onKey)
    let nativeHandle: { remove: () => Promise<void> } | undefined
    void CapacitorApp.addListener('backButton', onBack).then(handle => { nativeHandle = handle })
    return () => { window.removeEventListener('popstate', onBack); window.removeEventListener('keydown', onKey); void nativeHandle?.remove() }
  }, [modal, newsDetail, matchDetail, playerProfile, teamDetail, venueDetail, activeTournamentId, mobileNav, section, settingsPage])
  useEffect(() => {
    const client = supabase
    if (!client) return
    let active = true
    void client.from('app_public_settings').select('setting_value').eq('setting_key','update_notice').maybeSingle().then(({data,error}) => {
      if (active && !error) setUpdateNoticeEnabled(data?.setting_value?.enabled === true)
    })
    const channel = client.channel('iq-update-notice').on('postgres_changes',{event:'*',schema:'public',table:'app_public_settings',filter:'setting_key=eq.update_notice'},payload => {
      const next = (payload.new as Row | undefined)?.setting_value
      if (next) setUpdateNoticeEnabled(next.enabled === true)
    }).subscribe()
    return () => { active = false; void client.removeChannel(channel) }
  }, [])

  const saveUpdateNotice = async (enabled: boolean) => {
    if (!supabase || !isAdmin || updateNoticeBusy) return
    setUpdateNoticeBusy(true)
    const {error} = await supabase.from('app_public_settings').upsert({setting_key:'update_notice',setting_value:{enabled},updated_at:new Date().toISOString(),updated_by:user?.id},{onConflict:'setting_key'})
    if (error) setNotice(prettyError(error))
    else { setUpdateNoticeEnabled(enabled); setNotice(enabled?'اعلان انتشار به‌روزرسانی برای کاربران فعال شد.':'اعلان به‌روزرسانی غیرفعال شد.') }
    setUpdateNoticeBusy(false)
  }

  useEffect(() => { localStorage.setItem('iq-theme', theme) }, [theme])
  useEffect(() => { localStorage.setItem('iq-icons', iconStyle) }, [iconStyle])
  useEffect(() => { localStorage.setItem('iq-language', language) }, [language])
  useEffect(() => { document.documentElement.lang = english ? 'en' : pashto ? 'ps' : 'fa'; document.documentElement.dir = english ? 'ltr' : 'rtl' }, [english])
  useEffect(() => { document.title = english ? 'IQ SPORT | Islam Qala Football' : 'IQ SPORT | فوتبال اسلام‌قلعه' }, [english])
  const isSuper = profile?.role === 'super_admin'
  const isAdmin = isSuper || profile?.role === 'admin'
  const canManageVenue = (venueId?: string) => !!venueId && (isAdmin || memberships.some(m => m.venue_id === venueId && ['owner', 'admin', 'organizer', 'staff'].includes(m.role)))
  const canAdminVenue = (venueId?: string) => !!venueId && (isAdmin || memberships.some(m => m.venue_id === venueId && ['owner', 'admin'].includes(m.role)))
  const canManageSharedTeams = isAdmin || memberships.some(m => ['owner','admin','organizer','staff'].includes(m.role))
  const canAdminSharedTeams = isAdmin || memberships.some(m => ['owner','admin'].includes(m.role))
  const venues = data.venues || []
  const teams = data.teams || []
  const matches = data.matches || []
  const homeDayOffset = homeMatchDay === 'yesterday' ? -1 : homeMatchDay === 'tomorrow' ? 1 : homeMatchDay === 'dayAfterTomorrow' ? 2 : 0
  const homeDayDate = shiftDateKey(homeDayOffset)
  const homeDayMatches = matches.filter(m => matchDateKey(m.kickoff_at) === homeDayDate).sort((a,b)=>{
    const af = favoriteTeamIds.includes(a.home_team_id) || favoriteTeamIds.includes(a.away_team_id) ? 1 : 0
    const bf = favoriteTeamIds.includes(b.home_team_id) || favoriteTeamIds.includes(b.away_team_id) ? 1 : 0
    return bf-af || new Date(a.kickoff_at).getTime()-new Date(b.kickoff_at).getTime()
  })
  const tournaments = data.tournaments || []
  const sectionTournaments = tournaments.filter(t => !activeVenueFilterId || t.venue_id === activeVenueFilterId)

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true)
      return
    }

    let authEventReceived = false
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      authEventReceived = true
      setSession(next)
      setAuthReady(true)
    })

    supabase.auth.getSession().then(({ data: auth, error }) => {
      if (!authEventReceived && !error) setSession(auth.session)
      setAuthReady(true)
    }).catch(() => setAuthReady(true))

    return () => listener.subscription.unsubscribe()
  }, [])

  const loadAll = useCallback(async (currentUser: User) => {
    if (!supabase) return
    setLoading(true)
    const existing = await supabase.from('profiles').select('*').eq('id', currentUser.id).maybeSingle()
    let currentProfile = existing.data as Row | null
    if (!currentProfile) {
      const created = await supabase.from('profiles').insert({
        id: currentUser.id,
        full_name: String(currentUser.user_metadata?.full_name || 'کاربر جدید'),
        phone: currentUser.phone || null,
        role: 'user'
      }).select('*').single()
      currentProfile = created.data as Row | null
      if (created.error) console.error('profile creation', created.error)
    }
    setProfile(currentProfile)
    const membershipRequest = (currentProfile?.role === 'super_admin' || currentProfile?.role === 'admin')
      ? supabase.from('venue_members').select('*')
      : supabase.from('venue_members').select('*').eq('user_id', currentUser.id)
    const profileRequest = (currentProfile?.role === 'super_admin' || currentProfile?.role === 'admin')
      ? supabase.from('profiles').select('*').order('full_name')
      : supabase.from('profiles').select('*').eq('id', currentUser.id)
    const [v, t, p, tr, ma, b, g, vm, tt, pr, nw] = await Promise.all([
      supabase.from('venues').select('*').order('created_at', { ascending: false }),
      supabase.from('teams').select('*').order('created_at', { ascending: false }),
      supabase.from('players').select('*').order('created_at', { ascending: false }),
      supabase.from('tournaments').select('*').order('created_at', { ascending: false }),
      supabase.from('matches').select('*').order('kickoff_at', { ascending: true }),
      supabase.from('venue_bookings').select('*').order('starts_at', { ascending: true }),
      supabase.from('gallery_items').select('*').order('created_at', { ascending: false }),
      membershipRequest,
      supabase.from('tournament_teams').select('*').order('registered_at', { ascending: true }),
      profileRequest,
      supabase.from('news').select('*').eq('is_published', true).order('created_at', { ascending: false })
    ])
    setData({
      venues: v.data || [], teams: t.data || [], players: p.data || [],
      tournaments: tr.data || [], matches: ma.data || [], venue_bookings: b.data || [], gallery_items: g.data || [], tournament_teams: tt.data || [], venue_members: vm.data || [], news: nw.data || []
    })
    setMemberships(vm.data || [])
    setProfiles(pr.data || [])
    const favoriteResult = await supabase.from('favorite_teams').select('team_id').eq('user_id', currentUser.id)
    setFavoriteTeamIds((favoriteResult.data || []).map((item: Row) => item.team_id))
    const notificationResult = await supabase.from('user_notifications').select('*').eq('user_id', currentUser.id).or('scheduled_for.is.null,scheduled_for.lte.' + new Date().toISOString()).order('created_at', { ascending: false }).limit(40)
    setNotifications(notificationResult.data || [])
    if ((currentProfile?.role === 'super_admin' || currentProfile?.role === 'admin')) {
      const historyResult = await supabase.from('user_notifications').select('*').order('created_at', { ascending: false }).limit(60)
      setNotificationHistory(historyResult.data || [])
    }
    setLoading(false)
  }, [])

  useEffect(() => { if (user) void loadAll(user) }, [user, loadAll])
  // Register this signed-in Android device with Firebase Cloud Messaging.
  useEffect(() => {
    if (!user || !supabase || !Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return
    const client = supabase
    let active = true
    const handles: Array<{ remove: () => Promise<void> }> = []
    void (async () => {
      try {
        handles.push(await PushNotifications.addListener('registration', async ({ value: token }) => {
          if (!active || !token) return
          const { error } = await client
            .from('push_device_tokens')
            .upsert({ user_id: user.id, token, platform: 'android', updated_at: new Date().toISOString() }, { onConflict: 'token' })
          if (error) console.error('FCM token save failed', error)
        }))
        handles.push(await PushNotifications.addListener('registrationError', error => {
          console.error('FCM registration failed', error)
        }))
        const permission = await PushNotifications.checkPermissions()
        const result = permission.receive === 'granted' ? permission : await PushNotifications.requestPermissions()
        if (active && result.receive === 'granted') await PushNotifications.register()
      } catch (error) {
        console.error('Push notification setup failed', error)
      }
    })()
    return () => {
      active = false
      for (const handle of handles) void handle.remove()
    }
  }, [user?.id])

  async function submitAuth(event: FormEvent) {
    event.preventDefault()
    setMessage('')
    if (!supabase) { setMessage('اتصال سرور تنظیم نشده است.'); return }
    if (password.length < 8) { setMessage('رمز عبور باید حداقل ۸ حرف یا عدد داشته باشد.'); return }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setMessage('یک آدرس ایمیل معتبر وارد کنید.'); return }
    if (mode === 'register' && fullName.trim().length < 3) { setMessage('نام کامل را وارد کنید.'); return }
    setBusy(true)
    const result = mode === 'register'
      ? await supabase.auth.signUp({ email: email.trim().toLowerCase(), password, options: { data: { full_name: fullName.trim() } } })
      : await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })
    if (result.error) {
      setBusy(false)
      setMessage(result.error.message.includes('Email not confirmed') ? 'ایمیل خود را از طریق لینک تأیید ارسال‌شده بررسی کنید.' : result.error.message)
      return
    }
    if (mode === 'register' && result.data.user && result.data.session) {
      const saved = await supabase.from('profiles').upsert({
        id: result.data.user.id, full_name: fullName.trim(), role: 'user'
      }, { onConflict: 'id' })
      if (saved.error) setMessage('حساب ساخته شد، اما تکمیل مشخصات حساب نیاز به بررسی مدیر دارد.')
      else setMessage('حساب شما با موفقیت ساخته شد.')
    } else if (mode === 'register' && !result.data.session) {
      setMessage('حساب ثبت شد. لطفاً صندوق ایمیل خود را برای دریافت لینک تأیید بررسی کنید.')
    } else setMessage('با موفقیت وارد شدید.')
    setBusy(false)
  }

  async function signInWithGoogle() {
    if (!supabase) { setMessage('اتصال سرور تنظیم نشده است.'); return }
    setBusy(true)
    setMessage('')
    try {
      if (Capacitor.isNativePlatform()) {
        if (!GOOGLE_WEB_CLIENT_ID) {
          throw new Error('شناسه Web Client گوگل برای نسخه اندروید تنظیم نشده است.')
        }
        if (!nativeGoogleLoginInitialized) {
          await SocialLogin.initialize({
            google: {
              webClientId: GOOGLE_WEB_CLIENT_ID,
              mode: 'online'
            }
          })
          nativeGoogleLoginInitialized = true
        }
        const response = await SocialLogin.login({
          provider: 'google',
          options: {}
        })
        const googleResult = response.result as { responseType?: string; idToken?: string }
        if (googleResult.responseType !== 'online' || !googleResult.idToken) {
          throw new Error('گوگل توکن ورود را برنگرداند. تنظیمات OAuth را بررسی کنید.')
        }
        const { error } = await supabase.auth.signInWithIdToken({
          provider: 'google',
          token: googleResult.idToken
        })
        if (error) throw error
        setMessage('ورود با گوگل موفق بود.')
      } else {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: window.location.origin,
            queryParams: { access_type: 'offline', prompt: 'select_account' }
          }
        })
        if (error) throw error
      }
    } catch (error: any) {
      console.error('Google sign-in failed', error)
      setMessage('ورود با گوگل انجام نشد: ' + (error?.message || 'دوباره تلاش کنید.'))
    } finally {
      // Always release the auth screen after the native Google activity returns.
      setBusy(false)
    }
  }

  async function saveGooglePassword(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !session?.user) return
    if (password.length < 8) { setMessage('رمز عبور باید حداقل ۸ حرف یا عدد داشته باشد.'); return }
    if (password !== confirmPassword) { setMessage('تکرار رمز عبور یکسان نیست.'); return }
    setBusy(true)
    setMessage('')
    try {
      const { error } = await supabase.auth.updateUser({
        password,
        data: { iq_password_setup_complete: true }
      })
      if (error) throw error
      setPassword('')
      setConfirmPassword('')
      setGooglePasswordSetup(false)
      setMessage('رمز عبور ساخته شد. از این پس با Gmail و رمز عبور هم می‌توانید وارد شوید.')
    } catch (error: any) {
      console.error('Google password setup failed', error)
      setMessage('ذخیره رمز عبور انجام نشد: ' + (error?.message || 'اتصال را بررسی و دوباره تلاش کنید.'))
    } finally {
      // A failed request must never leave the form stuck in "Saving".
      setBusy(false)
    }
  }

  const refresh = async () => { if (user) await loadAll(user) }

  const openCreate = () => {
    const now = new Date()
    const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-')
    const venue = venues.find(v => v.id === activeVenueFilterId)
    const initial = section === 'matches' ? { venue_id: activeVenueFilterId || '', court_name: venue?.name || '', match_date: today, match_time: '19:00', status: 'scheduled' } : section === 'tournaments' ? { venue_id: activeVenueFilterId || '', status: 'draft' } : {}
    setEditing(null); setForm(initial); setFormError(''); setUploadFile(null); setModal(true)
  }
  const openVenueMatch = (venue: Row) => {
    const now = new Date()
    const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-')
    history.pushState({ section: 'matches' }, '')
    setSection('matches'); setSearch(''); setEditing(null)
    setForm({ venue_id: venue.id, match_date: today, match_time: '19:00', court_name: venue.name, status: 'scheduled' })
    setFormError(''); setUploadFile(null); setVenueInteriorPhoto1(null); setVenueInteriorPhoto2(null); setModal(true)
  }
  const openVenueTournament = (venue: Row) => {
    history.pushState({ section: 'tournaments', venueId: venue.id }, '')
    setSection('tournaments'); setActiveVenueFilterId(venue.id); setActiveTournamentId('')
    setSearch(''); setEditing(null); setForm({ venue_id: venue.id, status: 'draft' })
    setFormError(''); setUploadFile(null); setModal(true)
  }
  const openEdit = (row: Row) => {
    setEditing(row)
    const next = { ...row }
    if (next.kickoff_at) { const kickoff = new Date(next.kickoff_at); next.match_date = [kickoff.getFullYear(), String(kickoff.getMonth() + 1).padStart(2, '0'), String(kickoff.getDate()).padStart(2, '0')].join('-'); next.match_time = String(kickoff.getHours()).padStart(2, '0') + ':00' }
    if (next.starts_at) next.starts_at = toLocalInput(next.starts_at)
    if (next.ends_at) next.ends_at = toLocalInput(next.ends_at)
    setForm(next); setFormError(''); setUploadFile(null); setVenueInteriorPhoto1(null); setVenueInteriorPhoto2(null); setModal(true)
  }
  const openTournamentMatchEdit = (match: Row) => { history.pushState({ section: 'matches' }, ''); setSection('matches'); setActiveTournamentId(''); setSearch(''); openEdit(match) }
  const setField = (key: string, value: any) => setForm(old => ({ ...old, [key]: value }))
  const venueMapUrl = (row: Row) => {
    const lat = String(row.latitude ?? '').trim()
    const lng = String(row.longitude ?? '').trim()
    if (lat && lng && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lat + ',' + lng)}`
    }
    return String(row.map_url || '').trim()
  }

  const fields = useMemo<Field[]>(() => {
    const venueOptions = venues.filter(v => canManageVenue(v.id)).map(v => ({ value: v.id, label: v.name }))
    const teamOptions = teams.filter(t => t.is_approved && t.is_active !== false).map(t => ({ value: t.id, label: t.name }))
    const tournamentOptions = tournaments.map(t => ({ value: t.id, label: t.name }))
    if (section === 'venues') return [
      { key: 'name', label: 'نام مجموعه', required: true },
      { key: 'venue_type', label: 'نوع مجموعه', type: 'select', options: [{ value: 'indoor', label: 'سالن فوتسال' }, { value: 'outdoor', label: 'زمین چمن' }, { value: 'both', label: 'هر دو' }] },
      { key: 'city', label: 'شهر / منطقه', placeholder: 'اسلام‌قلعه' },
      { key: 'address', label: 'آدرس دقیق' }, { key: 'capacity', label: 'گنجایش (نفر)', type: 'number' },
      { key: 'established_year', label: 'سال تأسیس', type: 'number' }, { key: 'owner_name', label: 'نام مالک' },
      { key: 'manager_name', label: 'نام مسئول مجموعه' }, { key: 'phone', label: 'شماره تماس مسئول' },
      { key: 'latitude', label: 'عرض جغرافیایی', type: 'number' },
      { key: 'longitude', label: 'طول جغرافیایی', type: 'number' }, { key: 'map_url', label: 'لینک گوگل‌مپ' },
      { key: 'description', label: 'توضیحات', type: 'textarea', wide: true }
    ]
    if (section === 'teams') return [
      { key: 'name', label: 'نام تیم', required: true, placeholder: 'نام تیم را بنویسید' },
      { key: 'manager_name', label: 'نام سرپرست (اختیاری)', placeholder: 'نام سرپرست تیم' }, { key: 'contact_phone', label: 'شماره تماس (اختیاری)', placeholder: 'شماره تماس سرپرست' },
      { key: 'description', label: 'توضیحات (اختیاری)', type: 'textarea', wide: true },
      ...(editing && canAdminSharedTeams ? [{ key: 'is_approved', label: 'وضعیت تأیید', type: 'select', options: [{ value: 'true', label: 'تأیید و انتشار' }, { value: 'false', label: 'در انتظار تأیید' }] }] : [])
    ]
    if (section === 'players') return [
      { key: 'team_id', label: 'تیم', type: 'select', options: teamOptions, required: true },
      { key: 'full_name', label: 'نام بازیکن', required: true, placeholder: 'نام و نام خانوادگی بازیکن' },
      { key: 'shirt_number', label: 'شماره پیراهن', type: 'number', placeholder: 'مثلاً ۱۰' }, { key: 'position', label: 'پُست بازیکن', type: 'select', options: [{value:'دروازه‌بان',label:'دروازه‌بان'},{value:'مدافع',label:'مدافع'},{value:'هافبک',label:'هافبک'},{value:'مهاجم',label:'مهاجم'}] }, { key: 'contract_end_date', label: 'تاریخ پایان / مدت قرارداد', type: 'date', placeholder: 'تاریخ پایان قرارداد (اختیاری)' }
    ]
    if (section === 'tournaments') return [
      { key: 'venue_id', label: 'مجموعه برگزارکننده', type: 'select', options: venueOptions, required: true },
      { key: 'name', label: 'نام لیگ یا جام', required: true },
      { key: 'tournament_type', label: 'نوع رقابت', type: 'select', options: [{ value: 'league', label: 'لیگ' }, { value: 'cup', label: 'جام حذفی' }, { value: 'friendly', label: 'دوستانه' }, { value: 'mixed', label: 'ترکیبی' }] },
      { key: 'format', label: 'ساختار مسابقات', type: 'select', options: [{ value: 'league', label: 'لیگ دوره‌ای' }, { value: 'knockout', label: 'حذفی' }, { value: 'groups', label: 'گروهی' }, { value: 'groups_knockout', label: 'گروهی و حذفی' }] },
      { key: 'starts_on', label: 'تاریخ آغاز', type: 'date' }, { key: 'ends_on', label: 'تاریخ پایان', type: 'date' },
      { key: 'status', label: 'وضعیت', type: 'select', options: [{ value: 'draft', label: 'پیش‌نویس' }, { value: 'published', label: 'منتشرشده' }, { value: 'ongoing', label: 'در جریان' }, { value: 'completed', label: 'پایان‌یافته' }] },
      { key: 'description', label: 'قوانین و توضیحات', type: 'textarea', wide: true }
    ]
    if (section === 'matches') return editing?.tournament_id && isTournamentDrawLocked(editing.tournament_id) ? [
      { key: 'match_date', label: 'تاریخ بازی', type: 'date', required: true },
      { key: 'match_time', label: 'ساعت بازی', type: 'match-time', required: true }
    ] : [
      { key: 'venue_id', label: 'مجموعه ورزشی', type: 'select', options: venueOptions, required: true },
      { key: 'home_team_id', label: 'تیم اول', type: 'select', options: teamOptions, required: true },
      { key: 'away_team_id', label: 'تیم دوم', type: 'select', options: teamOptions, required: true },
      { key: 'match_date', label: 'تاریخ بازی', type: 'date', required: true },
      { key: 'match_time', label: 'ساعت بازی (مدت: یک ساعت)', type: 'match-time', required: true },
      { key: 'tournament_id', label: 'رویداد / جام مجموعه (اختیاری)', type: 'select', options: [{ value: '', label: 'بدون رویداد' }, ...tournaments.filter(t => !form.venue_id || t.venue_id === form.venue_id).map(t => ({ value: t.id, label: t.name }))] },
      { key: 'notes', label: 'یادداشت (اختیاری)', type: 'textarea', wide: true }
    ]
    if (section === 'bookings') return [
      { key: 'venue_id', label: 'مجموعه', type: 'select', options: venueOptions, required: true },
      { key: 'court_name', label: 'نام زمین', required: true }, { key: 'title', label: 'عنوان رزرو' },
      { key: 'starts_at', label: 'شروع', type: 'datetime-local', required: true },
      { key: 'ends_at', label: 'پایان', type: 'datetime-local', required: true },
      { key: 'notes', label: 'توضیحات', type: 'textarea', wide: true }
    ]
    if (section === 'members') return [
      { key: 'venue_id', label: 'مجموعه ورزشی', type: 'select', options: venueOptions, required: true },
      { key: 'user_id', label: 'کاربر', type: 'select', options: profiles.map(p => ({ value: p.id, label: (p.full_name || 'بدون نام') + (p.phone ? ' · ' + p.phone : '') })), required: true },
      { key: 'role', label: 'سطح دسترسی', type: 'select', options: [{ value: 'owner', label: 'مالک مجموعه' }, { value: 'admin', label: 'مدیر مجموعه' }, { value: 'organizer', label: 'مسئول برگزاری تورنمنت' }, { value: 'staff', label: 'کارمند / ثبت مسابقه' }] }
    ]
    if (section === 'gallery') return [
      { key: 'venue_id', label: 'مجموعه', type: 'select', options: venueOptions, required: true },
      { key: 'match_id', label: 'مسابقه (اختیاری)', type: 'select', options: [{ value: '', label: 'بدون مسابقه' }, ...matches.map(m => ({ value: m.id, label: matchTitle(m, teams) }))] },
      { key: 'tournament_id', label: 'تورنمنت (اختیاری)', type: 'select', options: [{ value: '', label: 'بدون تورنمنت' }, ...tournamentOptions] },
      { key: 'caption', label: 'شرح تصویر' }
    ]
    return []
  }, [section, venues, teams, tournaments, matches, editing, profile, memberships, profiles, data.players, form.venue_id])

  function renderTournamentMatch(match: Row) { const home=teams.find(team=>team.id===match.home_team_id), away=teams.find(team=>team.id===match.away_team_id); return <div className="tournament-match-card"><div className="tournament-match-side">{home?.logo_url?<img src={home.logo_url}/>:<ShieldCheck/>}<b>{home?.name||'تیم میزبان'}</b></div><strong className="tournament-match-score">{match.status==='completed'?String(match.home_score??0)+' - '+String(match.away_score??0):'VS'}</strong><div className="tournament-match-side">{away?.logo_url?<img src={away.logo_url}/>:<ShieldCheck/>}<b>{away?.name||'تیم مهمان'}</b></div><small>{faDate(match.kickoff_at,language)} · {match.kickoff_at?new Date(match.kickoff_at).toLocaleTimeString('fa-AF',{hour:'2-digit',minute:'2-digit'}):'زمان نامشخص'} · {match.court_name||venueName(match.venue_id)}</small></div> }

  function matchTitle(m: Row, allTeams: Row[]) {
    const home = allTeams.find(t => t.id === m.home_team_id)?.name || 'تیم میزبان'
    const away = allTeams.find(t => t.id === m.away_team_id)?.name || 'تیم مهمان'
    return home + ' - ' + away
  }

  function isTournamentDrawLocked(tournamentId?: string) {
    if (!tournamentId) return false
    const tournament = tournaments.find(t => t.id === tournamentId)
    return tournament?.rules?.draw_locked === true || matches.some(match => match.tournament_id === tournamentId)
  }

  function getTournamentPlayerStats(tournamentId: string) {
    const teamIds = new Set((data.tournament_teams || []).filter((entry: Row) => entry.tournament_id === tournamentId).map((entry: Row) => entry.team_id))
    const tournamentMatches = matches.filter(match => match.tournament_id === tournamentId && match.status === 'completed')
    const eventPlayerIds = new Set(tournamentMatches.flatMap(match => Array.isArray(match.match_events) ? match.match_events.map((event: Row) => event.player_id) : []).filter(Boolean))
    return (data.players || []).filter((player: Row) => teamIds.has(player.team_id) || eventPlayerIds.has(player.id)).map((player: Row) => {
      let goals = 0, yellowCards = 0, redCards = 0
      for (const match of tournamentMatches) for (const event of (Array.isArray(match.match_events) ? match.match_events : [])) {
        if (event.player_id !== player.id) continue
        if (event.type === 'goal') goals += Number(event.count || 1)
        if (event.type === 'card' && event.card === 'yellow') yellowCards++
        if (event.type === 'card' && event.card === 'red') redCards++
      }
      return { player, goals, yellowCards, redCards }
    }).sort((a, b) => b.goals - a.goals || a.player.full_name.localeCompare(b.player.full_name, 'fa'))
  }

  function getPlayerTournamentStats(playerId: string) {
    return tournaments.map((tournament: Row) => {
      const tournamentMatches = matches.filter(match => match.tournament_id === tournament.id && match.status === 'completed')
      let goals = 0, yellowCards = 0, redCards = 0
      for (const match of tournamentMatches) for (const event of (Array.isArray(match.match_events) ? match.match_events : [])) {
        if (event.player_id !== playerId) continue
        if (event.type === 'goal') goals += Number(event.count || 1)
        if (event.type === 'card' && event.card === 'yellow') yellowCards++
        if (event.type === 'card' && event.card === 'red') redCards++
      }
      return { tournament, goals, yellowCards, redCards }
    }).filter(row => row.goals + row.yellowCards + row.redCards > 0)
  }

  function getStandings(tournamentId: string) {
    const entries: Row[] = (data.tournament_teams || []).filter((entry: Row) => entry.tournament_id === tournamentId)
    const completed = matches.filter(m => m.tournament_id === tournamentId && m.status === 'completed')
    return entries.map(entry => {
      const team = teams.find(t => t.id === entry.team_id)
      const played = completed.filter(m => m.home_team_id === entry.team_id || m.away_team_id === entry.team_id)
      let won = 0, drawn = 0, lost = 0, goalsFor = 0, goalsAgainst = 0
      for (const match of played) {
        const home = match.home_team_id === entry.team_id
        const scored = Number(home ? match.home_score ?? 0 : match.away_score ?? 0)
        const conceded = Number(home ? match.away_score ?? 0 : match.home_score ?? 0)
        goalsFor += scored; goalsAgainst += conceded
        if (scored > conceded) won++
        else if (scored === conceded) drawn++
        else lost++
      }
      return { id: entry.team_id, name: team?.name || 'تیم حذف‌شده', logo_url: team?.logo_url, group: entry.group_name || '—', played: played.length, won, drawn, lost, goalsFor, goalsAgainst, difference: goalsFor - goalsAgainst, points: won * 3 + drawn }
    }).sort((a, b) => b.points - a.points || b.difference - a.difference || b.goalsFor - a.goalsFor)
  }

  async function uploadMedia(file: File, venueId: string) {
    if (!supabase || !user) throw new Error('ابتدا وارد حساب شوید.')
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-')
    const path = venueId + '/' + crypto.randomUUID() + '-' + safeName
    const { error } = await supabase.storage.from('iq-sport-media').upload(path, file, { upsert: false, contentType: file.type })
    if (error) throw error
    return supabase.storage.from('iq-sport-media').getPublicUrl(path).data.publicUrl
  }

  async function saveForm(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !user) return
    setFormError('')
    setBusy(true)
    try {
      const table = tableFor[section]
      if (!table) throw new Error('بخش انتخاب‌شده معتبر نیست.')
      const lockedTournamentMatch = section === 'matches' && !!editing?.tournament_id && isTournamentDrawLocked(editing.tournament_id)
      const payload: Row = lockedTournamentMatch ? { match_date: form.match_date, match_time: form.match_time } : { ...form }
      for (const field of fields) if (field.type === 'number' && payload[field.key] !== '' && payload[field.key] !== undefined) payload[field.key] = Number(payload[field.key])
      for (const field of fields) if (field.type === 'datetime-local' && payload[field.key]) payload[field.key] = new Date(payload[field.key]).toISOString()
      if (payload.tournament_id === '') payload.tournament_id = null
      if (payload.match_id === '') payload.match_id = null
      if (section === 'venues') {
        if (!editing) payload.created_by = user.id
        const hasLat = String(payload.latitude ?? '').trim() !== ''
        const hasLng = String(payload.longitude ?? '').trim() !== ''
        if (hasLat !== hasLng) throw new Error('برای ثبت موقعیت، عرض و طول جغرافیایی را هر دو وارد کنید.')
        if (hasLat && hasLng) {
          const lat = Number(payload.latitude), lng = Number(payload.longitude)
          if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) throw new Error('مختصات جغرافیایی معتبر نیست.')
          if (!String(payload.map_url || '').trim()) payload.map_url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lat + ',' + lng)}`
        }
      }
      if (section === 'teams') {
        payload.created_by = editing?.created_by || user.id
        payload.venue_id = editing?.venue_id || null
        payload.is_approved = editing ? (canAdminSharedTeams ? payload.is_approved === true || payload.is_approved === 'true' : !!editing.is_approved) : false
      }
      if (section === 'matches') {
        if (lockedTournamentMatch) {
          if (!canManageVenue(editing?.venue_id)) throw new Error('دسترسی تغییر زمان این مسابقه را ندارید.')
          if (!payload.match_date || !payload.match_time) throw new Error('تاریخ و ساعت بازی را انتخاب کنید.')
          payload.kickoff_at = new Date(payload.match_date + 'T' + payload.match_time + ':00').toISOString()
          delete payload.match_date; delete payload.match_time
        } else {
          if (!canManageVenue(payload.venue_id)) throw new Error('دسترسی ثبت مسابقه برای این مجموعه فعال نیست.')
          if (payload.home_team_id === payload.away_team_id) throw new Error('تیم میزبان و مهمان باید متفاوت باشند.')
          const homeTeam = teams.find(t => t.id === payload.home_team_id && t.is_approved && t.is_active !== false)
          const awayTeam = teams.find(t => t.id === payload.away_team_id && t.is_approved && t.is_active !== false)
          if (!homeTeam || !awayTeam) throw new Error('فقط تیم‌های تأییدشده و فعال قابل انتخاب هستند.')
          if (!payload.match_date || !payload.match_time) throw new Error('تاریخ و ساعت بازی را انتخاب کنید.')
          if (!editing && payload.tournament_id && isTournamentDrawLocked(payload.tournament_id)) throw new Error('قرعه این تورنمنت قفل شده است؛ امکان افزودن یا تغییر مسابقه وجود ندارد.')
          if (!editing && ![shiftDateKey(0), shiftDateKey(1)].includes(payload.match_date)) throw new Error('ثبت مسابقه فقط برای امروز و فردا امکان‌پذیر است.')
          payload.kickoff_at = new Date(payload.match_date + 'T' + payload.match_time + ':00').toISOString()
          delete payload.match_date; delete payload.match_time
          payload.created_by = user.id; payload.status = editing?.status || 'scheduled'
          payload.court_name = payload.court_name || venues.find(v => v.id === payload.venue_id)?.name || null
          payload.match_events = Array.isArray(editing?.match_events) ? editing.match_events : []
          payload.home_score = editing?.home_score ?? null; payload.away_score = editing?.away_score ?? null
          payload.best_player_id = editing?.best_player_id || null
          payload.best_player_photo_url = editing?.best_player_photo_url || null
        }
      }
      if (section === 'tournaments') { payload.created_by = user.id; if (!payload.status) payload.status = 'draft' }
      if (section === 'bookings') { payload.booked_by = user.id; payload.status = 'pending' }
      if (section === 'gallery') {
        payload.uploaded_by = user.id
        payload.media_type = 'image'
        if (uploadFile) {
          if (!payload.venue_id) throw new Error('برای بارگذاری تصویر، مجموعه ورزشی را مشخص کنید.')
          // Upload first: gallery_items.media_url is NOT NULL, so the URL must
          // be present in the initial INSERT rather than added in a later UPDATE.
          payload.media_url = await uploadMedia(uploadFile, payload.venue_id)
        } else if (!payload.media_url) {
          throw new Error('لطفاً تصویر گالری را انتخاب کنید.')
        }
      }
      if (section === 'players') payload.is_active = true
      if (section === 'matches' && !lockedTournamentMatch && payload.home_team_id === payload.away_team_id) throw new Error('تیم میزبان و مهمان باید متفاوت باشند.')
      if (section === 'bookings') {
        if (new Date(payload.ends_at).getTime() <= new Date(payload.starts_at).getTime()) throw new Error('زمان پایان باید بعد از زمان شروع باشد.')
        let overlap = supabase.from('venue_bookings').select('id').eq('venue_id', payload.venue_id).eq('court_name', payload.court_name).in('status', ['pending', 'confirmed']).lt('starts_at', payload.ends_at).gt('ends_at', payload.starts_at)
        if (editing) overlap = overlap.neq('id', editing.id)
        const { data: conflicts, error: overlapError } = await overlap
        if (overlapError) throw overlapError
        if (conflicts?.length) throw new Error('این زمین در ساعت انتخاب‌شده قبلاً رزرو شده است.')
      }
      let result: any
      if (editing) result = await supabase.from(table).update(payload).eq('id', editing.id)
      else result = await supabase.from(table).insert(payload).select('*').single()
      if (result.error) throw result.error
      const saved = result.data || editing
      if (section === 'venues' && saved?.id && isAdmin && !editing) {
        const member = await supabase.from('venue_members').insert({ venue_id: saved.id, user_id: user.id, role: 'owner' })
        if (member.error) console.warn('venue owner membership', member.error)
      }
      if (uploadFile && saved?.id && ['venues','teams','players','tournaments','matches'].includes(section)) {
        const selectedTeam = section === 'players' ? teams.find(t => t.id === payload.team_id) : null
        const venueId = section === 'venues' ? saved.id : section === 'teams' ? (payload.venue_id || 'global-teams') : section === 'players' ? (selectedTeam ? (selectedTeam.venue_id || 'global-teams') : null) : payload.venue_id
        if (!venueId) throw new Error(section === 'players' ? 'ابتدا تیم بازیکن را انتخاب کنید.' : 'مجموعه ورزشی را مشخص کنید.')
        const url = await uploadMedia(uploadFile, venueId)
        const column = section === 'venues' ? 'logo_url' : section === 'teams' ? 'logo_url' : section === 'players' ? 'photo_url' : section === 'tournaments' ? 'banner_url' : section === 'matches' ? 'best_player_photo_url' : 'media_url'
        const updated = await supabase.from(table).update({ [column]: url }).eq('id', saved.id)
        if (updated.error) throw updated.error
      }
      if (section === 'venues' && saved?.id && (venueInteriorPhoto1 || venueInteriorPhoto2)) {
        const photoUpdates: Row = {}
        if (venueInteriorPhoto1) photoUpdates.interior_photo_1_url = await uploadMedia(venueInteriorPhoto1, saved.id)
        if (venueInteriorPhoto2) photoUpdates.interior_photo_2_url = await uploadMedia(venueInteriorPhoto2, saved.id)
        const photosSaved = await supabase.from('venues').update(photoUpdates).eq('id', saved.id)
        if (photosSaved.error) throw photosSaved.error
      }
      setModal(false); setUploadFile(null); setVenueInteriorPhoto1(null); setVenueInteriorPhoto2(null); setNotice('اطلاعات با موفقیت ذخیره شد.')
      await refresh()
    } catch (error: any) { setFormError(prettyError(error)) }
    finally { setBusy(false) }
  }

  function openResultEditor(row: Row) {
    setResultMatch(row)
    setResultForm({ home_score: Number(row.home_score ?? 0), away_score: Number(row.away_score ?? 0), match_events: Array.isArray(row.match_events) ? row.match_events : [], best_player_id: row.best_player_id || '', tournament_id: row.tournament_id || '' })
    setResultPhoto(null); setFormError(''); setResultModal(true)
  }

  async function saveMatchResult(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !user || !resultMatch) return
    if (!canManageVenue(resultMatch.venue_id)) { setFormError('دسترسی ثبت نتیجه این مسابقه را ندارید.'); return }
    setResultBusy(true); setFormError('')
    try {
      const homeScore = Number(resultForm.home_score), awayScore = Number(resultForm.away_score)
      if (!Number.isInteger(homeScore) || !Number.isInteger(awayScore) || homeScore < 0 || awayScore < 0) throw new Error('تعداد گل‌های هر دو تیم باید عدد صفر یا بیشتر باشد.')
      const validEvents = (Array.isArray(resultForm.match_events) ? resultForm.match_events : []).filter((ev: Row) => ev.type === 'goal' || ev.type === 'card')
      const homeGoals = validEvents.filter((ev: Row) => ev.type === 'goal' && ev.team_id === resultMatch.home_team_id).reduce((n: number, ev: Row) => n + Number(ev.count || 1), 0)
      const awayGoals = validEvents.filter((ev: Row) => ev.type === 'goal' && ev.team_id === resultMatch.away_team_id).reduce((n: number, ev: Row) => n + Number(ev.count || 1), 0)
      if (homeGoals > homeScore || awayGoals > awayScore) throw new Error('تعداد گل‌زنان ثبت‌شده نمی‌تواند از نتیجه نهایی بیشتر باشد.')
      const lockedTournamentId = resultMatch.tournament_id && isTournamentDrawLocked(resultMatch.tournament_id) ? resultMatch.tournament_id : (resultForm.tournament_id || null)
      const update: Row = { home_score: homeScore, away_score: awayScore, match_events: validEvents, best_player_id: resultForm.best_player_id || null, tournament_id: lockedTournamentId, status: 'completed' }
      if (resultPhoto) update.best_player_photo_url = await uploadMedia(resultPhoto, resultMatch.venue_id)
      const { error } = await supabase.from('matches').update(update).eq('id', resultMatch.id)
      if (error) throw error

      // Keep only the latest three completed friendly matches for both teams.
      // Tournament matches (any non-null tournament_id) are never considered or deleted.
      let removedFriendlyCount = 0
      if (!lockedTournamentId) {
        try {
          const { data: friendlyRows, error: friendlyError } = await supabase
            .from('matches').select('id, home_team_id, away_team_id, kickoff_at')
            .eq('status', 'completed').is('tournament_id', null)
            .order('kickoff_at', { ascending: false })
          if (friendlyError) throw friendlyError
          const rows = (friendlyRows || []) as Row[]
          const obsoleteIds = rows.filter(oldMatch => {
            if (oldMatch.id === resultMatch.id) return false
            const oldTime = new Date(oldMatch.kickoff_at || 0).getTime()
            if (!Number.isFinite(oldTime)) return false
            const newerForHome = rows.filter(candidate =>
              candidate.id !== oldMatch.id && new Date(candidate.kickoff_at || 0).getTime() > oldTime &&
              [candidate.home_team_id, candidate.away_team_id].includes(oldMatch.home_team_id)
            ).length
            const newerForAway = rows.filter(candidate =>
              candidate.id !== oldMatch.id && new Date(candidate.kickoff_at || 0).getTime() > oldTime &&
              [candidate.home_team_id, candidate.away_team_id].includes(oldMatch.away_team_id)
            ).length
            return newerForHome >= 3 && newerForAway >= 3
          }).map(oldMatch => oldMatch.id)
          if (obsoleteIds.length) {
            const { data: deletedRows, error: deleteError } = await supabase
              .from('matches').delete().in('id', obsoleteIds).select('id')
            if (deleteError) throw deleteError
            removedFriendlyCount = deletedRows?.length || 0
          }
        } catch (cleanupError) {
          console.warn('Friendly match history cleanup skipped:', cleanupError)
        }
      }
      setResultModal(false); setMatchDetail(null); setResultPhoto(null)
      setNotice(removedFriendlyCount
        ? 'نتیجه ثبت شد؛ ' + removedFriendlyCount + ' بازی دوستانه قدیمی پس از ثبت سه بازی جدیدتر پاک شد.'
        : 'نتیجه مسابقه با موفقیت ثبت شد.')
      await refresh()
    } catch (error: any) { setFormError(prettyError(error)) }
    finally { setResultBusy(false) }
  }

  async function deleteMatch(row: Row) {
    if (!supabase || !canManageVenue(row.venue_id)) return
    if (row.tournament_id && isTournamentDrawLocked(row.tournament_id)) { setNotice('مسابقهٔ قرعه‌کشی‌شده قابل حذف نیست؛ برای تغییر برنامه باید کل تورنمنت حذف شود.'); return }
    if (!confirm('آیا از حذف این مسابقه مطمئن هستید؟ این کار قابل بازگشت نیست.')) return
    const { error } = await supabase.from('matches').delete().eq('id', row.id)
    if (error) setNotice(prettyError(error))
    else { setMatchDetail(null); setNotice('مسابقه حذف شد.'); await refresh() }
  }

  async function openPlayerProfile(row: Row) {
    setPlayerProfile(row)
    setPlayerHistory([])
    setPlayerHistoryBusy(true)
    if (supabase) {
      const { data: history, error } = await supabase.from('player_transfers').select('*').eq('player_id', row.id).order('transferred_at', { ascending: true })
      if (!error) setPlayerHistory(history || [])
      else setNotice(prettyError(error))
    }
    setPlayerHistoryBusy(false)
  }

  function openTransfer(row: Row) {
    const from = teams.find(t => t.id === row.team_id)
    setTransferPlayer(row); setTransferToTeam(''); setTransferPublish(true)
    setTransferTitle(''); setTransferBody(from ? `بازیکن ${row.full_name} از تیم ${from.name} به تیم جدید پیوست.` : '')
    setTransferImage(null); setFormError('')
  }

  async function submitTransfer(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !transferPlayer || !transferToTeam) return
    setTransferBusy(true); setFormError('')
    try {
      const from = teams.find(t => t.id === transferPlayer.team_id)
      const to = teams.find(t => t.id === transferToTeam)
      if (!from || !to) throw new Error('تیم مبدأ یا مقصد معتبر نیست.')
      const title = transferTitle.trim() || `${transferPlayer.full_name} از تیم ${from.name} به ${to.name} پیوست.`
      const body = transferBody.trim() || `در تازه‌ترین نقل‌وانتقالات فوتبال اسلام‌قلعه، ${transferPlayer.full_name} پس از حضور در تیم ${from.name} به تیم ${to.name} پیوست. برای این بازیکن در تیم جدید آرزوی موفقیت داریم.`
      const imageUrl = transferImage ? await uploadMedia(transferImage, 'global-teams') : transferPlayer.photo_url || null
      const { error } = await supabase.rpc('transfer_player', { p_player_id: transferPlayer.id, p_to_team_id: transferToTeam, p_publish_news: transferPublish, p_news_title: title, p_news_body: body, p_image_url: imageUrl })
      if (error) throw error
      setTransferPlayer(null); setTransferImage(null)
      setNotice(transferPublish ? 'بازیکن منتقل شد و خبر همراه تصویر منتشر گردید.' : 'بازیکن با موفقیت به تیم جدید منتقل شد.')
      await refresh()
    } catch (error: any) { setFormError(prettyError(error)) }
    finally { setTransferBusy(false) }
  }

  async function removeRecord(row: Row) {
    if (!supabase) return
    if (section === 'matches' && row.tournament_id && isTournamentDrawLocked(row.tournament_id)) { setNotice('مسابقات قرعه‌کشی‌شده قابل حذف یا جابه‌جایی نیستند؛ برای تغییر قرعه باید کل تورنمنت حذف شود.'); return }
    if (section === 'tournaments') {
      if (!canManageVenue(row.venue_id)) return
      if (!confirm('با حذف کامل این تورنمنت، تمام مسابقات، جدول امتیازات، گلزنان و آمار وابسته به آن نیز حذف می‌شوند. ادامه می‌دهید؟')) return
      const { error: matchesError } = await supabase.from('matches').delete().eq('tournament_id', row.id)
      if (matchesError) { setNotice(prettyError(matchesError)); return }
      const { error: tournamentError } = await supabase.from('tournaments').delete().eq('id', row.id)
      if (tournamentError) setNotice(prettyError(tournamentError))
      else { setNotice('تورنمنت و تمام مسابقات و آمار وابسته به آن حذف شد.'); await refresh() }
      return
    }
    if (!confirm('آیا از حذف این مورد مطمئن هستید؟')) return
    const table = tableFor[section]
    if (!table) return
    const { error } = await supabase.from(table).delete().eq('id', row.id)
    if (error) setNotice(prettyError(error))
    else { setNotice('مورد حذف شد.'); await refresh() }
  }

  async function registerTournamentTeams(tournament: Row) {
    if (!supabase || !selectedTeams.length) { setNotice('ابتدا تیم‌ها را انتخاب کنید.'); return }
    if (isTournamentDrawLocked(tournament.id)) { setNotice('قرعه این تورنمنت ثبت و قفل شده است؛ برای تغییر تیم‌ها باید کل تورنمنت حذف و دوباره ساخته شود.'); return }
    setDrawBusy(tournament.id)
    const rows = selectedTeams.map((team_id, index) => ({ tournament_id: tournament.id, team_id, seed_number: index + 1, group_name: tournament.format === 'groups' || tournament.format === 'groups_knockout' ? (index % 2 === 0 ? 'A' : 'B') : null }))
    const { error } = await supabase.from('tournament_teams').upsert(rows, { onConflict: 'tournament_id,team_id', ignoreDuplicates: true })
    if (error) setNotice(prettyError(error))
    else { setNotice('تیم‌ها به تورنمنت افزوده شدند.'); await refresh() }
    setDrawBusy(null)
  }

  async function makeDraw(tournament: Row, manual = false) {
    if (!supabase) return
    if (isTournamentDrawLocked(tournament.id)) { setNotice('قرعه این تورنمنت قبلاً ثبت و قفل شده است؛ برای قرعه‌کشی دوباره باید کل تورنمنت حذف و از نو ساخته شود.'); return }
    setDrawBusy(tournament.id)
    try {
      const { data: entries, error } = await supabase.from('tournament_teams').select('team_id,group_name,seed_number').eq('tournament_id', tournament.id).order('seed_number')
      if (error) throw error
      const ids = (entries || []).map(e => e.team_id)
      if (ids.length < 2) throw new Error('برای قرعه‌کشی حداقل دو تیم ثبت کنید.')
      const { data: previousMatches, error: previousError } = await supabase.from('matches').select('id').eq('tournament_id', tournament.id).limit(1)
      if (previousError) throw previousError
      if (previousMatches?.length) throw new Error('برای این تورنمنت قبلاً مسابقه ساخته شده است؛ برای جلوگیری از بازی تکراری، قرعه‌کشی دوباره انجام نشد.')
      const shuffled = manual ? ids : [...ids].sort(() => Math.random() - 0.5)
      const fixtures: Row[] = []
      if (tournament.format === 'groups' || tournament.format === 'groups_knockout') {
        const assignment = manual
          ? Object.fromEntries((entries || []).map((entry: Row) => [entry.team_id, entry.group_name || 'A']))
          : Object.fromEntries(shuffled.map((teamId, index) => [teamId, index % 2 === 0 ? 'A' : 'B']))
        const groups = Object.entries(assignment).reduce((acc: Record<string,string[]>, [teamId, groupName]) => { const group = String(groupName); (acc[group] ||= []).push(String(teamId)); return acc }, {})
        for (const [groupName, groupIds] of Object.entries(groups)) {
          for (let i = 0; i < groupIds.length; i++) for (let j = i + 1; j < groupIds.length; j++) {
            fixtures.push({ venue_id: tournament.venue_id, tournament_id: tournament.id, home_team_id: groupIds[i], away_team_id: groupIds[j], group_name: groupName, round_name: 'مرحله گروهی', status: 'scheduled', created_by: user?.id })
          }
        }
      } else if (tournament.format === 'league') {
        for (let i = 0; i < shuffled.length; i++) for (let j = i + 1; j < shuffled.length; j++) {
          fixtures.push({ venue_id: tournament.venue_id, tournament_id: tournament.id, home_team_id: shuffled[i], away_team_id: shuffled[j], round_name: 'لیگ', status: 'scheduled', created_by: user?.id })
          fixtures.push({ venue_id: tournament.venue_id, tournament_id: tournament.id, home_team_id: shuffled[j], away_team_id: shuffled[i], round_name: 'برگشت', status: 'scheduled', created_by: user?.id })
        }
      } else {
        for (let i = 0; i + 1 < shuffled.length; i += 2) fixtures.push({
          venue_id: tournament.venue_id, tournament_id: tournament.id, home_team_id: shuffled[i], away_team_id: shuffled[i + 1],
          round_name: tournament.format === 'groups' ? 'مرحله گروهی' : 'مرحله حذفی', status: 'scheduled', created_by: user?.id
        })
      }
      const { error: insertError } = await supabase.from('matches').insert(fixtures)
      if (insertError) throw insertError
      const currentRules = tournament.rules && typeof tournament.rules === 'object' && !Array.isArray(tournament.rules) ? tournament.rules : {}
      const { error: lockError } = await supabase.from('tournaments').update({ status: 'ongoing', rules: { ...currentRules, draw_locked: true, draw_method: manual ? 'manual' : 'automatic', draw_locked_at: new Date().toISOString() } }).eq('id', tournament.id)
      if (lockError) throw lockError
      setNotice(manual ? 'قرعه‌کشی دستی ثبت و قفل شد؛ فقط تاریخ و ساعت مسابقات قابل تغییر است.' : 'قرعه‌کشی خودکار ثبت و قفل شد؛ فقط تاریخ و ساعت مسابقات قابل تغییر است.')
      await refresh()
    } catch (error: any) { setNotice(prettyError(error)) }
    finally { setDrawBusy(null) }
  }

  const currentRows = (data[tableFor[section] || ''] || []).filter(row => {
    if (section === 'matches' && matchVenueFilter && row.venue_id !== matchVenueFilter) return false
    if ((section === 'matches' || section === 'tournaments') && activeVenueFilterId && row.venue_id !== activeVenueFilterId) return false
    const q = search.trim().toLowerCase()
    if (!q) return true
    return Object.values(row).some(value => String(value ?? '').toLowerCase().includes(q))
  }).sort((a,b) => section === 'matches' ? Number(favoriteTeamIds.includes(b.home_team_id) || favoriteTeamIds.includes(b.away_team_id)) - Number(favoriteTeamIds.includes(a.home_team_id) || favoriteTeamIds.includes(a.away_team_id)) : 0)
  const allowedCreate = section === 'venues' ? isAdmin
    : section === 'teams' ? !!user
    : section === 'players' ? teams.some(t => t.created_by === user?.id || (t.is_approved && canManageSharedTeams))
    : section === 'tournaments' || section === 'matches' ? venues.some(v => canManageVenue(v.id))
    : section === 'bookings' ? !!user
    : section === 'gallery' ? venues.some(v => canManageVenue(v.id))
    : section === 'members' ? isAdmin
    : section === 'news' ? false
    : false

  async function toggleFavoriteTeam(teamId: string) {
    if (!supabase || !user) return
    const active = favoriteTeamIds.includes(teamId)
    const result = active ? await supabase.from('favorite_teams').delete().eq('user_id', user.id).eq('team_id', teamId) : await supabase.from('favorite_teams').insert({ user_id: user.id, team_id: teamId })
    if (result.error) { setNotice(prettyError(result.error)); return }
    setFavoriteTeamIds(old => active ? old.filter(id => id !== teamId) : [...old, teamId])
    setNotice(active ? 'تیم از علاقه‌مندی‌ها حذف شد.' : 'تیم به علاقه‌مندی‌ها اضافه شد؛ مسابقاتش بالاتر نمایش داده می‌شود.')
  }
  async function sendAnnouncement() {
    if (!supabase || !user || !isAdmin || !announcementTitle.trim() || !announcementBody.trim()) return
    setAnnouncementBusy(true)
    let recipientIds = profiles.filter(p => p.role !== 'super_admin').map(p => p.id)
    if (notificationAudience === 'team') {
      if (!notificationTeamId) { setAnnouncementBusy(false); setNotice('ابتدا تیم موردنظر را انتخاب کنید.'); return }
      const { data: followers, error: followerError } = await supabase.from('favorite_teams').select('user_id').eq('team_id', notificationTeamId)
      if (followerError) { setAnnouncementBusy(false); setNotice(prettyError(followerError)); return }
      recipientIds = [...new Set((followers || []).map((row: Row) => row.user_id))]
    }
    const recipients = recipientIds.map(userId => ({ user_id: userId, title: announcementTitle.trim(), body: announcementBody.trim(), kind: 'admin', created_by: user.id }))
    const { error } = recipients.length ? await supabase.from('user_notifications').insert(recipients) : { error: null }
    setAnnouncementBusy(false)
    if (error) { setNotice(prettyError(error)); return }
    setAnnouncementTitle(''); setAnnouncementBody('')
    setNotice(recipients.length ? ('اعلان برای '+recipients.length+' کاربر ثبت شد و در صف ارسال قرار گرفت.') : 'برای این تیم هنوز طرفداری ثبت نشده است.')
  }

  async function generateSubscriptionCode() {
    if (!supabase || !user || !isSuper) return
    const bytes = new Uint8Array(8)
    crypto.getRandomValues(bytes)
    const code = 'IQ' + Array.from(bytes, b => b.toString(16).padStart(2,'0')).join('').toUpperCase()
    const { error } = await supabase.rpc('admin_create_subscription_code', { p_code: code, p_months: Number(codeDuration) })
    if (error) { setNotice(prettyError(error)); return }
    setLastGeneratedCode(code)
    setNotice('کد تمدید ساخته شد؛ آن را فقط یک‌بار به کاربر بده.')
  }

  async function redeemMySubscriptionCode() {
    if (!supabase || !user || !redeemCode.trim()) return
    setRedeemBusy(true)
    const { data: result, error } = await supabase.rpc('redeem_subscription_code', { p_code: redeemCode.trim() })
    setRedeemBusy(false)
    if (error) { setNotice(error.message.includes('code_invalid_or_used') ? 'کد نامعتبر است یا قبلاً استفاده شده.' : prettyError(error)); return }
    setRedeemCode('')
    setProfile((old: Row | null) => old ? { ...old, subscription_ends_at: result.subscription_ends_at, subscription_status: 'active', subscription_plan: result.months + '_months' } : old)
    setNotice('اشتراک شما با موفقیت '+result.months+' ماه تمدید شد.')
  }
  async function markNotificationRead(item: Row) {
    if (!supabase || !user) return
    const now = new Date().toISOString()
    await supabase.from('user_notifications').update({ read_at: now }).eq('id', item.id).eq('user_id', user.id)
    setNotifications(old => old.map(n => n.id === item.id ? { ...n, read_at: now } : n))
  }

  async function expireSubscription(target: Row) {
    if (!supabase || !isSuper || !window.confirm('اعتبار این کاربر لغو شود؟')) return
    const now = new Date().toISOString()
    const { error } = await supabase.from('profiles').update({ subscription_ends_at: now, subscription_status: 'expired' }).eq('id', target.id)
    if (error) { setNotice(prettyError(error)); return }
    setProfiles(old => old.map(p => p.id === target.id ? { ...p, subscription_ends_at: now, subscription_status: 'expired' } : p))
    setNotice('اعتبار کاربر لغو شد.')
  }
  function openSettingsPage(page: string) { history.pushState({ settingsPage: page }, ''); setSettingsPage(page); if (page === 'profile') setProfileNameDraft(profile?.full_name || '') }

  function openSection(next: Section, venueId = '') { history.pushState({ section: next, venueId }, ''); setSection(next); setActiveVenueFilterId(venueId); setActiveTournamentId(''); setActiveTournamentTab('table'); setSearch(''); setMobileNav(false); setNotice(''); if (next === 'settings') setSettingsPage('menu') }

  if (!authReady) return <main className="auth-layout" dir={english ? 'ltr' : 'rtl'}><section className="form-panel"><div className="form-wrap"><div className="mobile-brand"><div className="auth-logo-orbit small"><img src="/iconi.png" alt="نشان IQ SPORT" /></div><b>IQ SPORT</b></div><p className="form-sub">در حال بررسی حساب کاربری...</p></div></section></main>

  if (!session) return <main className="auth-layout" dir={english ? 'ltr' : 'rtl'}><Localized enabled={english} language={language}>
    <section className="visual-panel">
      <div className="visual-brand"><div className="auth-logo-orbit"><img src="/iconi.png" alt="نشان IQ SPORT" /></div><div><b>IQ SPORT</b><span>ISLAM QALA</span></div></div>
      <div className="visual-copy"><span className="eyebrow">سامانه هوشمند ورزش</span><h1>بازی‌ها را<br /><em>حرفه‌ای مدیریت کن.</em></h1><p>از برنامه مسابقات تا جدول لیگ و آمار تیم‌ها؛ همه‌چیز در یک جایگاه.</p></div>
      <div className="visual-foot"><ShieldCheck size={17} /> دسترسی امن و جداگانه برای هر حساب</div>
    </section>
    <section className="form-panel"><div className="form-wrap">
      <div className="mobile-brand"><div className="auth-logo-orbit small"><img src="/iconi.png" alt="نشان IQ SPORT" /></div><b>IQ SPORT</b></div>
      <span className="eyebrow">به خانواده فوتبال اسلام‌قلعه بپیوندید</span>
      <h2>{mode === 'login' ? 'خوش آمدید' : 'ساخت حساب جدید'}</h2>
      <p className="form-sub">{mode === 'login' ? 'برای ادامه، وارد حساب خود شوید.' : 'اطلاعات خود را برای ایجاد حساب وارد کنید.'}</p>
      <div className="mode-switch"><button className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setMessage('') }}>ورود</button><button className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setMessage('') }}>ثبت‌نام</button></div>
      <a className="google-auth-btn" href="https://qfknyttn9fq31gnc.public.blob.vercel-storage.com/IQ-SPORT.apk" target="_blank" rel="noopener noreferrer" download="IQ-SPORT.apk">دانلود مستقیم برنامه اندروید (APK)</a>
      <button type="button" className="google-auth-btn" onClick={() => void signInWithGoogle()} disabled={busy}>
        <svg className="google-brand-mark" viewBox="0 0 24 24" role="img" aria-label="Google" focusable="false">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.05 5.05 0 0 1-2.2 3.31v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.09z"/>
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.25 1.06-3.71 1.06-2.86 0-5.28-1.93-6.15-4.53H2.18v2.84A11 11 0 0 0 12 23z"/>
          <path fill="#FBBC05" d="M5.85 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.43.35-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.78.43 3.46 1.18 4.94l3.67-2.84z"/>
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.1 14.97 1 12 1A11 11 0 0 0 2.18 7.06L5.85 9.9C6.72 7.3 9.14 5.38 12 5.38z"/>
        </svg><span>ادامه با حساب گوگل</span>
      </button>
      <div className="auth-divider"><span>یا با ایمیل و رمز عبور</span></div>
      <form onSubmit={submitAuth}>
        {mode === 'register' && <label>نام و نام خانوادگی<div className="input-wrap"><UserRound size={18} /><input value={fullName} onChange={e => setFullName(e.target.value)} placeholder="نام کامل" required /></div></label>}
        <label>آدرس ایمیل<div className="input-wrap"><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="example@gmail.com" autoComplete="email" required /></div></label>
        <label>رمز عبور<div className="input-wrap"><ShieldCheck size={18} /><input type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="حداقل ۸ حرف یا عدد" required minLength={8} /><button type="button" className="show-password" onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'پنهان' : 'نمایش'}</button></div></label>
        {message && <div className="message" role="status">{message}</div>}
        <button className="submit" disabled={busy}>{busy ? 'لطفاً صبر کنید...' : mode === 'login' ? 'ورود به سامانه' : 'ایجاد حساب'}<ArrowLeft size={18} /></button>
      </form>
      <p className="security-note"><ShieldCheck size={16} /> اطلاعات هر حساب با دسترسی‌های امن نگهداری می‌شود.</p>
      <p className="sms-note">می‌توانید با حساب گوگل یا ایمیل و رمز عبور وارد شوید.</p>
    </div></section>
  </Localized></main>

  if (googlePasswordSetup && session?.user) return <main className="auth-layout" dir={english ? 'ltr' : 'rtl'}>
    <section className="form-panel"><div className="form-wrap">
      <div className="mobile-brand"><div className="auth-logo-orbit small"><img src="/iconi.png" alt="IQ SPORT"/></div><b>IQ SPORT</b></div>
      <span className="eyebrow">حساب گوگل تأیید شد</span><h2>ساخت رمز ورود</h2>
      <p className="form-sub">ایمیل گوگل شما ثبت شد. برای ورودهای بعدی با ایمیل و رمز عبور، یک رمز امن بسازید.</p>
      <label>Gmail انتخاب‌شده<div className="input-wrap"><input value={session.user.email || ''} readOnly dir="ltr"/></div></label>
      <form onSubmit={saveGooglePassword}>
        <label>رمز عبور جدید<div className="input-wrap"><ShieldCheck size={18}/><input type={showPassword ? 'text' : 'password'} value={password} onChange={e=>setPassword(e.target.value)} minLength={8} placeholder="حداقل ۸ حرف یا عدد" required/><button type="button" className="show-password" onClick={()=>setShowPassword(!showPassword)}>{showPassword?'پنهان':'نمایش'}</button></div></label>
        <label>تکرار رمز عبور<div className="input-wrap"><ShieldCheck size={18}/><input type="password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} minLength={8} placeholder="رمز عبور را دوباره وارد کنید" required/></div></label>
        {message && <div className="message" role="status">{message}</div>}
        <button className="submit" disabled={busy}>{busy?'در حال ذخیره...':'ذخیره رمز و ورود به برنامه'}<ArrowLeft size={18}/></button>
      </form>
      <p className="sms-note">رمز عبور خود را با هیچ‌کس شریک نسازید.</p>
    </div></section></main>

  if (pinEnabled && pinHash && !pinUnlocked && session) return <main className="auth-layout pin-lock-screen" dir={language==='en'?'ltr':'rtl'}><section className="form-panel"><div className="form-wrap"><div className="mobile-brand"><div className="auth-logo-orbit small"><img src="/iconi.png" alt="IQ SPORT"/></div><b>IQ SPORT</b></div><div className="pin-lock-card"><ShieldCheck size={42}/><h2>قفل امنیتی برنامه</h2><p>برای ورود، رمز چهاررقمی خود را وارد کنید.</p><input autoFocus inputMode="numeric" type="password" maxLength={4} value={pinEntry} onChange={async e=>{const value=e.target.value.replace(/\D/g,'').slice(0,4);setPinEntry(value);if(value.length===4){const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));const hash=Array.from(new Uint8Array(digest)).map(v=>v.toString(16).padStart(2,'0')).join('');if(hash===pinHash){setPinUnlocked(true);setPinEntry('')}else{setPinEntry('');setNotice('رمز چهاررقمی نادرست است.')}}}} placeholder="••••" onKeyDown={async e=>{if(e.key==='Enter'&&pinEntry.length===4){const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(pinEntry));const hash=Array.from(new Uint8Array(digest)).map(v=>v.toString(16).padStart(2,'0')).join('');if(hash===pinHash){setPinUnlocked(true);setPinEntry('')}else{setPinEntry('');setNotice('رمز چهاررقمی نادرست است.')}}}}/><button className="primary-btn" disabled={pinEntry.length!==4} onClick={async()=>{const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(pinEntry));const hash=Array.from(new Uint8Array(digest)).map(v=>v.toString(16).padStart(2,'0')).join('');if(hash===pinHash){setPinUnlocked(true);setPinEntry('')}else{setPinEntry('');setNotice('رمز چهاررقمی نادرست است.')}}}>باز کردن برنامه</button><button className="outline-btn" onClick={()=>void supabase?.auth.signOut()}>خروج از حساب</button>{notice&&<p className="pin-error">{notice}</p>}</div></div></section></main>

  const subscriptionExpired = !!profile && profile.role !== 'super_admin' && profile.role !== 'admin' && !!profile.subscription_ends_at && new Date(profile.subscription_ends_at).getTime() <= Date.now()
  if (subscriptionExpired) return <main className="auth-layout" dir={english ? 'ltr' : 'rtl'}><section className="form-panel"><div className="form-wrap"><div className="mobile-brand"><div className="auth-logo-orbit small"><img src="/iconi.png" alt="IQ SPORT"/></div><b>IQ SPORT</b></div><div className="subscription-expired-screen"><CreditCard size={42}/><h2>اعتبار حساب شما به پایان رسیده است</h2><p>دوره آزمایشی ۱۵ روزه شما تمام شده است. برای ادامه استفاده از IQ SPORT، کد تمدید را از مدیر سامانه دریافت و وارد کنید.</p><label>کد تمدید اشتراک<div className="input-wrap"><input value={redeemCode} onChange={e=>setRedeemCode(e.target.value.toUpperCase())} placeholder="کد یک‌بارمصرف" dir="ltr" autoCapitalize="characters"/></div></label><button className="primary-btn" disabled={redeemBusy || redeemCode.trim().length<8} onClick={()=>void redeemMySubscriptionCode()}>{redeemBusy?'در حال بررسی...':'ثبت کد و تمدید اشتراک'}<CreditCard size={17}/></button><button className="expired-signout" onClick={()=>void supabase?.auth.signOut()}><LogOut size={17}/> خروج از حساب</button>{notice && <div className="message" role="status">{notice}</div>}</div></div></section></main>

  const managedVenues = venues.filter(v => isAdmin || memberships.some(m => m.venue_id === v.id))
  const sideNav: Section[] = ['overview', ...(managedVenues.length ? ['myVenue' as Section] : []), 'venues','teams','players','matches','tournaments','gallery','news', ...(isAdmin ? ['members' as Section] : []), 'settings']
  const count = (key: string) => (data[key] || []).length
  const venueName = (id: string) => venues.find(v => v.id === id)?.name || 'مجموعه'
  const profileName = (id: string) => profiles.find(p => p.id === id)?.full_name || 'کاربر'
  const teamName = (id: string) => teams.find(t => t.id === id)?.name || 'تیم'
  const statusLabel: Record<string,string> = { scheduled:'برنامه‌ریزی‌شده', live:'زنده', completed:'پایان‌یافته', postponed:'به‌تعویق', cancelled:'لغوشده', draft:'پیش‌نویس', published:'منتشرشده', ongoing:'در جریان', pending:'در انتظار', confirmed:'تأییدشده' }

  const renderRecord = (row: Row): ReactNode => {
    if (section === 'venues') return <><div className="record-main"><div className="record-logo">{row.logo_url ? <img src={row.logo_url} /> : <Building2 />}</div><div><b>{row.name}</b><span><MapPin size={13} /> {row.address || row.city || 'اسلام‌قلعه'} · {row.venue_type === 'outdoor' ? 'زمین چمن' : row.venue_type === 'both' ? 'سالن و چمن' : 'سالن فوتسال'} · {row.manager_name || 'بدون مدیر'}</span>{venueMapUrl(row) && <a className="venue-map-icon-link" onClick={e=>e.stopPropagation()} href={venueMapUrl(row)} target="_blank" rel="noopener noreferrer" aria-label="بازکردن موقعیت مجموعه در Google Maps" title="نمایش موقعیت در نقشه"><MapPin size={19}/></a>}</div></div><span className="record-meta">{row.phone || 'بدون شماره'}</span></>
    if (section === 'teams') return <div className="team-record-premium"><div className="team-record-crest">{row.logo_url?<img src={row.logo_url} alt={row.name}/>:<ShieldCheck/>}</div><div className="team-record-bottom"><div><b>{row.name}</b><small>{row.venue_id?venueName(row.venue_id):'تیم مستقل'} · {(data.players||[]).filter((p:Row)=>p.team_id===row.id).length} بازیکن</small><span className="team-open-hint">{row.is_approved?'تیم تأییدشده':'در انتظار تأیید'} · مشاهده صفحه کامل باشگاه</span></div><button type="button" className={'team-record-star '+(favoriteTeamIds.includes(row.id)?'active':'')} aria-label={favoriteTeamIds.includes(row.id)?'حذف از علاقه‌مندی':'افزودن به علاقه‌مندی'} onClick={e=>{e.stopPropagation();void toggleFavoriteTeam(row.id)}}><Heart size={19} fill={favoriteTeamIds.includes(row.id)?'currentColor':'none'} strokeWidth={favoriteTeamIds.includes(row.id)?2.8:2}/></button></div></div>
    if (section === 'players') return <><div className="record-main"><div className="record-logo">{row.photo_url ? <img src={row.photo_url} /> : <UserRound />}</div><div><b>{row.full_name}</b><span>{row.player_code || 'کد در حال تولید'} · {teamName(row.team_id)} · {row.position || 'بازیکن'}</span><small className="player-open-hint">مشاهده پرونده و سوابق بازیکن</small></div></div><span className="number-chip">#{row.shirt_number ?? '—'}</span></>
    if (section === 'news') return <div className="record-main"><div className="record-logo">{row.image_url ? <img src={row.image_url} alt={row.title}/> : <Newspaper />}</div><div><b>{row.title}</b><span>{row.category === 'player_transfer' ? 'نقل‌وانتقال بازیکن' : 'خبر ورزشی'} · {faDate(row.created_at, language)}</span></div><span className="news-open-hint">مشاهده خبر کامل</span></div>
    if (section === 'matches') { const h=teams.find(t=>t.id===row.home_team_id), a=teams.find(t=>t.id===row.away_team_id); const linkedTournament=tournaments.find(t=>t.id===row.tournament_id); const friendly=!linkedTournament||linkedTournament.tournament_type==='friendly'; const timeLabel=formatMatchTimeRange(row.kickoff_at,language); return <div className="match-record-pro"><div className="match-pro-teams"><div className="match-pro-team"><div className="match-pro-logo">{h?.logo_url?<img src={h.logo_url}/>:<ShieldCheck/>}</div><b>{h?.name||'تیم میزبان'}</b></div><div className="match-pro-center"><strong>{row.status==='completed'||row.status==='live'?(String(row.home_score??0)+' : '+String(row.away_score??0)):'VS'}</strong><span className="pill">{statusLabel[row.status]||row.status}</span></div><div className="match-pro-team"><div className="match-pro-logo">{a?.logo_url?<img src={a.logo_url}/>:<ShieldCheck/>}</div><b>{a?.name||'تیم مهمان'}</b></div></div><div className="match-pro-kind"><Trophy size={14}/>{friendly?tr('دوستانه','Friendly','دوستانه'):linkedTournament?.name}</div><div className="match-pro-meta"><span><CalendarDays size={14}/>{faDate(row.kickoff_at,language)}</span><span><Clock size={14}/>{timeLabel}</span><span><MapPin size={14}/>{row.court_name||venueName(row.venue_id)}</span></div></div> }
    if (section === 'tournaments') return <><div className="record-main"><div className="record-logo trophy"><Trophy /></div><div><b>{row.name}</b><span>{venueName(row.venue_id)} · {row.tournament_type === 'cup' ? 'جام' : row.tournament_type === 'league' ? 'لیگ' : 'رقابت'}</span></div></div><span className="pill">{statusLabel[row.status] || row.status}</span></>
    if (section === 'members') return <><div className="record-main"><div className="record-logo"><Users/></div><div><b>{profileName(row.user_id)}</b><span>{venueName(row.venue_id)} · {row.role === 'owner' ? 'مالک مجموعه' : row.role === 'admin' ? 'مدیر مجموعه' : row.role === 'organizer' ? 'مسئول تورنمنت' : 'کارمند'}</span></div></div><span className="pill good">فعال</span></>
    if (section === 'bookings') return <><div className="record-main"><div className="record-logo"><CalendarCheck /></div><div><b>{row.title || row.court_name}</b><span>{venueName(row.venue_id)} · {row.court_name}</span></div></div><span className="record-meta">{faDate(row.starts_at, language)} تا {faDate(row.ends_at, language)}</span></>
    return <><div className="record-main"><div className="record-logo">{row.media_url ? <img src={row.media_url} /> : <Camera />}</div><div><b>{row.caption || 'تصویر مسابقه'}</b><span>{venueName(row.venue_id)} · {row.match_id ? 'تصویر مسابقه' : 'گالری مجموعه'}</span></div></div>{row.media_url && <a href={row.media_url} target="_blank" rel="noreferrer" className="text-link">نمایش تصویر</a>}</>
  }

  const sectionSubtitle: Record<Section,string> = {
    overview:'نمای کلی فعالیت‌های ورزشی اسلام‌قلعه',
    myVenue:'مسابقات و تورنمنت‌های هر مجموعه را جداگانه مدیریت کنید.',
    venues:'سالن‌های فوتسال و زمین‌های چمن را مدیریت کنید.',
    teams:'تیم‌ها، نشان رسمی و وضعیت تأیید آن‌ها.',
    players:'فهرست بازیکنان، شماره پیراهن و پُست بازی.',
    matches:'برنامه مسابقات، زمان برگزاری و ثبت نتیجه.',
    tournaments:'ساخت لیگ و جام، ثبت تیم‌ها و قرعه‌کشی.',
    bookings:'رزرو و مدیریت ساعت‌های استفاده از زمین.',
    gallery:'تصاویر مسابقات و مجموعه‌های ورزشی.', news:'خبرها و نقل‌وانتقالات فوتبال اسلام‌قلعه.', members:'مدیران و مسئولان هر مجموعه و سطح دسترسی آن‌ها.', settings:'تنظیمات سامانه و راه‌های ارتباط با پشتیبانی.'
  }

  return <main lang={language === 'ps' ? 'ps' : language === 'en' ? 'en' : 'fa'} data-theme={theme} data-icons={iconStyle} dir={language === 'en' ? 'ltr' : 'rtl'} className={(dark ? 'dashboard dark' : 'dashboard') + (english ? ' english' : '')}><Localized enabled={english} language={language}>
    <aside className={'sidebar ' + (mobileNav ? 'open' : '')}>
      <div className="side-brand"><div className="side-logo"><img src="/iconi.png" alt="IQ SPORT"/></div><div><b>IQ SPORT</b><small>ISLAM QALA</small></div><button className="close-nav" onClick={() => setMobileNav(false)}><X/></button></div>
      <div className="side-caption">مدیریت سامانه</div>
      <nav>{sideNav.map(key => { const Icon = icons[key]; return <button key={key} className={section === key ? 'nav-item active' : 'nav-item'} onClick={() => openSection(key)}><Icon size={19}/><span>{displayLabels[key]}</span>{key === 'teams' && <small>{count('teams')}</small>}</button> })}</nav>
      <div className="side-bottom"><div className="user-mini"><div className="avatar">{(profile?.full_name || 'ک').slice(0,1)}</div><div><b>{profile?.full_name || 'کاربر'}</b><small>{isSuper ? 'مدیر کل سامانه' : isAdmin ? 'مدیر سامانه' : 'حساب کاربری'}</small></div></div><button className="side-logout" onClick={() => supabase?.auth.signOut()}><LogOut size={17}/> خروج از حساب</button></div>
    </aside>
    {mobileNav && <button className="nav-scrim" onClick={() => setMobileNav(false)} aria-label="بستن فهرست"/>}
    <section className="main-area">
      <header className="dash-topbar"><button className="menu-btn" onClick={() => setMobileNav(true)}><Menu/></button><div className="crumb"><span>IQ SPORT</span><b>/</b>{displayLabels[section]}</div><div className="top-date" dir="rtl">{solarToday()}</div><div className="top-actions"><button className="icon-btn website-top-icon" title="وب‌سایت IQ SPORT" onClick={()=>window.open('https://khaanbaari-art.github.io/-IQ-SPORT-WEB/','_blank','noopener,noreferrer')}><ExternalLink size={20}/></button><button className="icon-btn subscription-top-icon" title="اعلانات" onClick={() => setShowNotifications(true)}><Bell size={21}/>{notifications.some(n=>!n.read_at)&&<i className="notification-dot"/>}</button><button className="icon-btn subscription-top-icon" title="اعتبار اشتراک" onClick={() => setShowSubscriptionCard(true)}><CreditCard size={21}/></button><button className="icon-btn" title={tr('تازه‌سازی','Refresh')} onClick={refresh}><RefreshCw size={21}/></button><button className="icon-btn" title={tr('تغییر حالت','Toggle appearance')} onClick={() => setDark(!dark)}>{dark ? <Sun size={21}/> : <Moon size={21}/>}</button><div className="top-avatar">{(profile?.full_name || 'ک').slice(0,1)}</div></div></header>
      <div className="page-content">
        {notice && <div className="toast-overlay" role="status" aria-live="polite"><div className="toast-note"><Check size={19}/><span>{notice}</span><button aria-label="بستن پیام" onClick={() => setNotice('')}><X size={17}/></button></div></div>}
        {updateNoticeEnabled && <button type="button" className="app-update-banner" onClick={()=>window.open('https://wa.me/93791884210?text='+encodeURIComponent('سلام، درباره به‌روزرسانی جدید IQ SPORT پیام می‌دهم.'),'_blank','noopener,noreferrer')}><span className="app-update-icon"><Bell size={20}/></span><span><b>به‌روزرسانی جدید منتشر شد</b><small>برای دریافت نسخه جدید و راهنمای نصب لمس کنید</small></span><ExternalLink size={18}/></button>}
        <div className="page-heading"><div><span className="eyebrow">سامانه هوشمند فوتبال اسلام‌قلعه</span><h1>{displayLabels[section]}</h1><p>{sectionSubtitle[section]}</p></div>{section !== 'overview' && allowedCreate && <button className="primary-btn" onClick={openCreate}><Plus size={18}/> ثبت مورد جدید</button>}</div>

        {section === 'settings' ? <div className="settings-area">
          {settingsPage === 'menu' ? <div className="settings-grid settings-menu">
            {isAdmin && <button className="settings-card settings-option" onClick={() => openSettingsPage('notifications')}><div className="settings-icon"><Bell size={28}/></div><div><h3>ارسال اعلانات</h3><p>ارسال پیام عمومی برای کاربران</p></div><ChevronLeft/></button>}
            {isAdmin && <button className="settings-card settings-option" onClick={() => openSettingsPage('update-notice')}><div className="settings-icon"><Bell size={28}/></div><div><h3>اعلان به‌روزرسانی برنامه</h3><p>فعال یا غیرفعال کردن پیام نسخه جدید برای کاربران</p></div><ChevronLeft/></button>}
            {isSuper && <button className="settings-card settings-option" onClick={() => openSettingsPage('subscriptions')}><div className="settings-icon"><CreditCard size={28}/></div><div><h3>مدیریت مدت اعتبار کاربران</h3><p>تمدید، مشاهده و لغو اعتبار حساب‌ها</p></div><ChevronLeft/></button>}
            <button className="settings-card settings-option" onClick={() => openSettingsPage('profile')}><div className="settings-icon"><UserCircle size={28}/></div><div><h3>پروفایل</h3><p>تغییر نام کاربری و رمز ورود حساب</p></div><ChevronLeft/></button>
            <button className="settings-card settings-option" onClick={() => openSettingsPage('security')}><div className="settings-icon"><ShieldCheck size={28}/></div><div><h3>امنیت</h3><p>قفل چهاررقمی برای ورود به برنامه</p></div><ChevronLeft/></button>
            <button className="settings-card settings-option" onClick={() => openSettingsPage('themes')}><div className="settings-icon"><Palette size={28}/></div><div><h3>{tr('تم‌ها و رنگ‌بندی','Themes & colors')}</h3><p>{tr('انتخاب از میان هشت رنگ سیستم','Choose from eight system colors')}</p></div><ChevronLeft/></button>
            <button className="settings-card settings-option" onClick={() => openSettingsPage('icons')}><div className="settings-icon"><LayoutGrid size={28}/></div><div><h3>{tr('مدل آیکون‌ها','Icon styles')}</h3><p>{tr('تغییر ظاهر آیکون‌های سراسر برنامه','Change icons across the app')}</p></div><ChevronLeft/></button>
            <button className="settings-card settings-option" onClick={() => openSettingsPage('language')}><div className="settings-icon"><Languages size={28}/></div><div><h3>{tr('زبان برنامه','App language')}</h3><p>{tr('فارسی، انگلیسی و پشتو','Persian, English and Pashto','فارسي، انګلیسي او پښتو')}</p></div><ChevronLeft/></button>
            <button className="settings-card settings-option" onClick={() => openSettingsPage('support')}><div className="settings-icon"><MessageCircle size={28}/></div><div><h3>{tr('ارتباط با سازنده','Contact developer')}</h3><p dir="ltr">0791884210</p></div><ChevronLeft/></button>
          </div> : <div className="settings-detail panel">
            <button className="settings-back" onClick={() => setSettingsPage('menu')}><ArrowLeft size={19}/>{tr('بازگشت به تنظیمات','Back to settings')}</button>
            {settingsPage === 'notifications' && isAdmin && <><div className="settings-detail-title"><Bell/><div><h2>مدیریت اعلانات</h2><p>ارسال پیام به همه کاربران یا طرفداران یک تیم؛ ارسال از صف اعلان‌ها انجام می‌شود.</p></div></div><div className="announcement-form"><label>گروه دریافت‌کنندگان<select value={notificationAudience} onChange={e=>setNotificationAudience(e.target.value as 'all'|'team')}><option value="all">همه کاربران</option><option value="team">طرفداران یک تیم</option></select></label>{notificationAudience==='team' && <label>تیم موردنظر<select value={notificationTeamId} onChange={e=>setNotificationTeamId(e.target.value)}><option value="">انتخاب تیم</option>{teams.map(team=><option key={team.id} value={team.id}>{team.name}</option>)}</select></label>}<label>عنوان اعلان<input value={announcementTitle} onChange={e=>setAnnouncementTitle(e.target.value)} placeholder="عنوان پیام"/></label><label>متن اعلان<textarea rows={5} value={announcementBody} onChange={e=>setAnnouncementBody(e.target.value)} placeholder="متن پیام را بنویسید"/></label><button className="primary-btn" disabled={announcementBusy || !announcementTitle.trim() || !announcementBody.trim() || (notificationAudience==='team'&&!notificationTeamId)} onClick={()=>void sendAnnouncement()}>{announcementBusy?'در حال ثبت...':'ثبت و ارسال اعلان'}<Send size={17}/></button></div><div className="settings-detail-title"><History/><div><h2>تاریخچه اعلان‌ها</h2><p>آخرین اعلان‌های ثبت‌شده در سامانه.</p></div></div><div className="notification-list">{notificationHistory.length?notificationHistory.slice(0,30).map(item=><article className="notification-item" key={item.id}><b>{item.title}</b><p>{item.body}</p><small>{faDate(item.created_at,language)}</small></article>):<div className="empty-state">اعلانی ثبت نشده است.</div>}</div></>}
            {settingsPage === 'subscriptions' && isSuper && <><div className="settings-detail-title"><CreditCard/><div><h2>مدیریت اشتراک کاربران و کدهای تمدید</h2><p>ساخت کد یک‌بارمصرف برای تمدید توسط خود کاربر</p></div></div><div className="announcement-form"><label>مدت اعتبار کد<select value={codeDuration} onChange={e=>setCodeDuration(e.target.value)}><option value="1">۱ ماه</option><option value="2">۲ ماه</option><option value="3">۳ ماه</option><option value="6">۶ ماه</option><option value="9">۹ ماه</option><option value="12">۱ سال</option></select></label><button className="primary-btn" onClick={()=>void generateSubscriptionCode()}>ساخت کد یک‌بارمصرف <CreditCard size={17}/></button>{lastGeneratedCode&&<div className="subscription-code-result"><small>کد تازه‌ساخته‌شده؛ این کد را کپی و به کاربر بده:</small><strong dir="ltr">{lastGeneratedCode}</strong><button className="outline-btn" onClick={()=>{void navigator.clipboard?.writeText(lastGeneratedCode);setNotice('کد کپی شد.')}}>کپی کد</button></div>}</div><div className="subscription-admin-list">{profiles.filter(p=>p.role!=='super_admin').map(p=><article className="subscription-admin-row" key={p.id}><div><b>{p.full_name || 'کاربر بدون نام'}</b><small>{p.phone || p.id}</small><span>{p.subscription_ends_at ? 'اعتبار تا: '+faDate(p.subscription_ends_at,language) : 'بدون تاریخ انقضا / حساب قدیمی'}</span></div><span className={'pill '+(p.subscription_ends_at && new Date(p.subscription_ends_at).getTime()<Date.now()?'wait':'good')}>{p.subscription_ends_at ? (new Date(p.subscription_ends_at).getTime()<Date.now()?'منقضی':'فعال') : 'قدیمی'}</span><div className="subscription-row-actions"><button className="icon-btn" title="لغو اعتبار" onClick={()=>void expireSubscription(p)}><Trash2 size={16}/></button></div></article>)}</div></>}
            {settingsPage === 'profile' && <><div className="settings-detail-title"><UserCircle/><div><h2>پروفایل کاربر</h2><p>مدیریت نام نمایشی و رمز ورود حساب</p></div></div><div className="profile-settings-form"><label>نام کاربری / نام نمایشی<input value={profileNameDraft} onChange={e=>setProfileNameDraft(e.target.value)} maxLength={80} placeholder="نام خود را وارد کنید"/></label><button className="primary-btn" disabled={profileBusy || !profileNameDraft.trim() || profileNameDraft.trim()===profile?.full_name} onClick={async()=>{if(!supabase||!user)return;setProfileBusy(true);const {error}=await supabase.from('profiles').update({full_name:profileNameDraft.trim()}).eq('id',user.id);if(error)setNotice(prettyError(error));else{setProfile({...profile,full_name:profileNameDraft.trim()});setNotice('نام کاربری با موفقیت تغییر کرد.')}setProfileBusy(false)}}>{profileBusy?'در حال ذخیره...':'ذخیره نام کاربری'}</button><div className="profile-account-email"><b>ایمیل حساب</b><span>{user?.email||user?.phone||'—'}</span></div><h3>تغییر رمز ورود حساب</h3><label>رمز جدید<input type="password" autoComplete="new-password" minLength={8} value={newAccountPassword} onChange={e=>setNewAccountPassword(e.target.value)} placeholder="حداقل ۸ حرف یا عدد"/></label><label>تکرار رمز جدید<input type="password" autoComplete="new-password" minLength={8} value={confirmAccountPassword} onChange={e=>setConfirmAccountPassword(e.target.value)} placeholder="رمز جدید را دوباره وارد کنید"/></label><button className="primary-btn" disabled={profileBusy||newAccountPassword.length<8||newAccountPassword!==confirmAccountPassword} onClick={async()=>{if(!supabase)return;setProfileBusy(true);const {error}=await supabase.auth.updateUser({password:newAccountPassword});if(error)setNotice(prettyError(error));else{setNewAccountPassword('');setConfirmAccountPassword('');setNotice('رمز ورود حساب با موفقیت تغییر کرد.')}setProfileBusy(false)}}>تغییر رمز ورود</button><button className="outline-btn" onClick={()=>void supabase?.auth.signOut()}><LogOut size={17}/> خروج از حساب</button></div></>}
            {settingsPage === 'security' && <><div className="settings-detail-title"><ShieldCheck/><div><h2>امنیت برنامه</h2><p>برای باز شدن برنامه روی همین دستگاه، قفل چهاررقمی تعیین کنید.</p></div></div><div className="security-settings"><div className="security-toggle-row"><div><b>قفل چهاررقمی صفحه برنامه</b><small>این قفل فقط روی همین دستگاه فعال می‌شود و جایگزین رمز حساب نیست.</small></div><button className={pinEnabled?'toggle-switch on':'toggle-switch'} role="switch" aria-checked={pinEnabled} onClick={()=>{if(pinEnabled){localStorage.setItem('iq-pin-enabled','false');setPinEnabled(false);setPinUnlocked(true);setNotice('قفل چهاررقمی خاموش شد.')}else if(pinHash){localStorage.setItem('iq-pin-enabled','true');setPinEnabled(true);setPinUnlocked(false);setPinEntry('');setNotice('قفل چهاررقمی فعال شد.')}else setNotice('ابتدا رمز چهاررقمی را تعیین کنید.')}}><i/></button></div><label>رمز چهاررقمی جدید<input inputMode="numeric" type="password" maxLength={4} value={pinNew} onChange={e=>setPinNew(e.target.value.replace(/\D/g,'').slice(0,4))} placeholder="۴ رقم"/></label><label>تکرار رمز چهاررقمی<input inputMode="numeric" type="password" maxLength={4} value={pinConfirm} onChange={e=>setPinConfirm(e.target.value.replace(/\D/g,'').slice(0,4))} placeholder="تکرار ۴ رقم"/></label><button className="primary-btn" disabled={pinNew.length!==4||pinConfirm.length!==4||pinNew!==pinConfirm} onClick={async()=>{const bytes=new TextEncoder().encode(pinNew);const digest=await crypto.subtle.digest('SHA-256',bytes);const hash=Array.from(new Uint8Array(digest)).map(v=>v.toString(16).padStart(2,'0')).join('');localStorage.setItem('iq-pin-hash',hash);localStorage.setItem('iq-pin-enabled','true');setPinHash(hash);setPinEnabled(true);setPinUnlocked(true);setPinNew('');setPinConfirm('');setNotice('قفل چهاررقمی فعال شد.')}}>ذخیره و فعال‌سازی قفل</button><p>در صورت فراموشی رمز چهاررقمی، از رمز اصلی حساب برای ورود مجدد استفاده کنید؛ با خروج و ورود دوباره، قفل محلی پاک نمی‌شود مگر از تنظیمات همین دستگاه خاموش شود.</p></div></>}
            {settingsPage === 'themes' && <><div className="settings-detail-title"><Palette/><div><h2>{tr('انتخاب تم رنگی','Choose a color theme')}</h2><p>{tr('هشت رنگ برای ظاهر سراسر برنامه','Eight colors for the entire app')}</p></div></div><div className="theme-choices">{[{id:'emerald',name:'زمردی',color:'#167454'},{id:'blue',name:'آبی',color:'#2876c7'},{id:'violet',name:'بنفش',color:'#7855b5'},{id:'rose',name:'گلبهی',color:'#c65d78'},{id:'orange',name:'نارنجی',color:'#cf762d'},{id:'teal',name:'فیروزه‌ای',color:'#168c91'},{id:'slate',name:'خاکستری',color:'#526477'},{id:'gold',name:'طلایی',color:'#a98232'}].map(t=><button key={t.id} className={'theme-choice '+(theme===t.id?'selected':'')} onClick={()=>setTheme(t.id)}><i style={{background:t.color}}/><span>{english?({emerald:'Emerald',blue:'Blue',violet:'Violet',rose:'Rose',orange:'Orange',teal:'Teal',slate:'Slate',gold:'Gold'} as Record<string,string>)[t.id]:t.name}</span>{theme===t.id&&<Check/>}</button>)}</div></>}
            {settingsPage === 'icons' && <><div className="settings-detail-title"><LayoutGrid/><div><h2>{tr('مدل آیکون‌ها','Icon style')}</h2><p>{tr('ظاهر یکپارچه آیکون‌های سیستم را انتخاب کنید','Choose a consistent icon appearance')}</p></div></div><div className="icon-choices">{[{id:'rounded',name:'گرد و مدرن',desc:'Rounded'},{id:'sharp',name:'ساده و تیز',desc:'Sharp'},{id:'bold',name:'ضخیم و برجسته',desc:'Bold'}].map(i=><button key={i.id} className={'icon-choice '+(iconStyle===i.id?'selected':'')} onClick={()=>setIconStyle(i.id)}><Monitor/><span>{english?i.desc:i.name}</span>{iconStyle===i.id&&<Check/>}</button>)}</div></>}
            {settingsPage === 'language' && <><div className="settings-detail-title"><Languages/><div><h2>{tr('زبان برنامه','App language')}</h2><p>{tr('زبان موردنظر را انتخاب کنید','Select your preferred language')}</p></div></div><div className="icon-choices"><button className={'icon-choice '+(language==='fa'?'selected':'')} onClick={()=>setLanguage('fa')}><span>فارسی</span>{language==='fa'&&<Check/>}</button><button className={'icon-choice '+(language==='en'?'selected':'')} onClick={()=>setLanguage('en')}><span>English</span>{language==='en'&&<Check/>}</button><button className={'icon-choice '+(language==='ps'?'selected':'')} onClick={()=>setLanguage('ps')}><span>پښتو</span>{language==='ps'&&<Check/>}</button></div><p className="language-note">{tr('زبان برنامه ذخیره می‌شود و در بخش‌های مختلف اعمال می‌گردد.','Your language choice is saved and applied across the app.','ستاسو د ژبې ټاکنه خوندي کېږي او د اپ په بېلابېلو برخو کې پلي کېږي.')}</p></>}
            {settingsPage === 'update-notice' && isAdmin && <><div className="settings-detail-title"><Bell/><div><h2>مدیریت اعلان به‌روزرسانی</h2><p>با فعال‌سازی، پیام انتشار نسخه جدید در صفحه همه کاربران نمایش داده می‌شود و با لمس آن مستقیماً به واتساپ سازنده می‌روند.</p></div></div><div className="security-toggle-row update-notice-toggle"><div><b>نمایش اعلان «به‌روزرسانی جدید منتشر شد»</b><small>وضعیت فعلی: {updateNoticeEnabled?'فعال':'غیرفعال'}</small></div><button className={updateNoticeEnabled?'toggle-switch on':'toggle-switch'} role="switch" aria-checked={updateNoticeEnabled} disabled={updateNoticeBusy} onClick={()=>void saveUpdateNotice(!updateNoticeEnabled)}><i/></button></div></>}
            {settingsPage === 'support' && <><div className="settings-detail-title"><MessageCircle/><div><h2>{tr('ارتباط با سازنده','Contact developer')}</h2><p>{tr('برای پشتیبانی و پیشنهادها پیام بفرستید','Send a message for support or suggestions')}</p></div></div><b className="settings-phone" dir="ltr">0791884210</b><a className="whatsapp-link" href="https://wa.me/93791884210" target="_blank" rel="noreferrer">{tr('گفت‌وگو در واتساپ','Chat on WhatsApp')} <ExternalLink size={18}/></a></>}
          </div>}
        </div> : section === 'myVenue' ? <>
          {managedVenues.length ? <div className="my-venues-grid">{managedVenues.map(venue => {
            const venueMatches = matches.filter(match => match.venue_id === venue.id).sort((a,b) => new Date(a.kickoff_at || 0).getTime() - new Date(b.kickoff_at || 0).getTime())
            const venueTournaments = tournaments.filter(tournament => tournament.venue_id === venue.id)
            const venueRole = memberships.find(m => m.venue_id === venue.id)?.role
            return <article className="my-venue-card panel" key={venue.id}>
              <div className="my-venue-card-head"><div className="my-venue-mark">{venue.logo_url ? <img src={venue.logo_url} alt={venue.name}/> : <Building2 size={25}/>}</div><div><h2>{venue.name}</h2><span>{venue.venue_type === 'outdoor' ? 'زمین چمن' : venue.venue_type === 'both' ? 'سالن و چمن' : 'سالن فوتسال'} · {venueRole === 'owner' ? 'مالک مجموعه' : venueRole === 'admin' ? 'مدیر مجموعه' : venueRole === 'organizer' ? 'مسئول برگزاری' : venueRole === 'staff' ? 'کارمند مجموعه' : 'مدیر کل سامانه'}</span></div></div>
              <div className="my-venue-stats"><div><b>{venueMatches.length}</b><span>مسابقه</span></div><div><b>{venueTournaments.length}</b><span>تورنمنت</span></div></div>
              <div className="my-venue-match-groups"><section><h3><Volleyball size={16}/> بازی‌های دوستانه</h3>{venueMatches.filter(m=>{const t=tournaments.find(x=>x.id===m.tournament_id);return !t||t.tournament_type==='friendly'}).length?venueMatches.filter(m=>{const t=tournaments.find(x=>x.id===m.tournament_id);return !t||t.tournament_type==='friendly'}).map(m=><button key={m.id} className="venue-match-mini" onClick={()=>setMatchDetail(m)}><b>{teamName(m.home_team_id)} - {teamName(m.away_team_id)}</b><small>{faDate(m.kickoff_at,language)}</small></button>):<p>بازی دوستانه‌ای ثبت نشده است.</p>}</section><section><h3><Trophy size={16}/> بازی‌های تورنمنتی</h3>{venueMatches.filter(m=>!!m.tournament_id&&tournaments.some(t=>t.id===m.tournament_id&&t.tournament_type!=='friendly')).length?venueMatches.filter(m=>!!m.tournament_id&&tournaments.some(t=>t.id===m.tournament_id&&t.tournament_type!=='friendly')).map(m=><button key={m.id} className="venue-match-mini" onClick={()=>setMatchDetail(m)}><b>{teamName(m.home_team_id)} - {teamName(m.away_team_id)}</b><small>{tournaments.find(t=>t.id===m.tournament_id)?.name} · {faDate(m.kickoff_at,language)}</small></button>):<p>بازی تورنمنتی ثبت نشده است.</p>}</section></div>
              <div className="my-venue-actions my-venue-create-actions"><button className="outline-btn" onClick={() => openVenueMatch(venue)}><Plus size={16}/> ایجاد مسابقه</button><button className="outline-btn" onClick={() => openVenueTournament(venue)}><Trophy size={16}/> ایجاد تورنمنت</button></div>
              <section className="venue-current-tournaments"><h3><Trophy size={16}/> تورنمنت‌های جاری مجموعه</h3>{venueTournaments.filter(tournament => tournament.status === 'ongoing').length ? venueTournaments.filter(tournament => tournament.status === 'ongoing').map(tournament => <button key={tournament.id} className="venue-current-tournament" onClick={() => { history.pushState({ section: 'tournaments', venueId: venue.id, tournamentId: tournament.id }, ''); setSection('tournaments'); setActiveVenueFilterId(venue.id); setActiveTournamentId(tournament.id); setActiveTournamentTab('table'); setSearch('') }}><span className="venue-current-trophy"><Trophy size={18}/></span><span><b>{tournament.name}</b><small>{statusLabel[tournament.status] || 'در جریان'}</small></span><ChevronLeft size={17}/></button>) : <p className="venue-current-empty">هنوز تورنمنت جاری وجود ندارد.</p>}</section>
            </article>
          })}</div> : <div className="empty-state large-empty"><div className="empty-icon"><Building2/></div><b>هنوز مدیریتی برای شما ثبت نشده است</b><span>پس از اینکه مدیر کل دسترسی یک مجموعه را به حساب شما بدهد، آن مجموعه در این بخش نمایش داده می‌شود.</span></div>}
        </> : section === 'overview' ? <>
          <div className="home-image-only">
            <img src="https://d2ol7oe51mr4n9.cloudfront.net/user_3NJTM0MhMXUNSjuZL3Svjk5xM8e/8274a322-2da3-4022-8500-6d9f38c0e2f7.png" alt="زمین چمن و سالن فوتسال IQ SPORT" loading="eager"/>
          </div>
          <section className="home-fixtures panel">
            <div className="home-section-heading"><div><span className="eyebrow">برنامه روزانه IQ SPORT</span><h2>برنامه مسابقات چهار روز</h2></div><CalendarDays size={23}/></div>
            <div className="home-day-tabs" role="tablist" aria-label="روز مسابقات">
              {([{id:'yesterday',label:'دیروز',offset:-1},{id:'today',label:'امروز',offset:0},{id:'tomorrow',label:'فردا',offset:1},{id:'dayAfterTomorrow',label:'پس‌فردا',offset:2}] as const).map(day=>{const d=new Date();d.setDate(d.getDate()+day.offset);return <button key={day.id} role="tab" aria-selected={homeMatchDay===day.id} className={homeMatchDay===day.id?'active':''} onClick={()=>setHomeMatchDay(day.id)}><b>{day.label}</b><small>{solarToday(d)}</small></button>})}
            </div>
            {homeDayMatches.length ? <div className="home-fixture-list">{homeDayMatches.map(match=>{const h=teams.find(t=>t.id===match.home_team_id),a=teams.find(t=>t.id===match.away_team_id);return <button className="home-fixture-card" key={match.id} onClick={()=>setMatchDetail(match)}><div className="home-fixture-team"><span className="home-team-badge">{h?.logo_url?<img src={h.logo_url}/>:<ShieldCheck/>}</span><b>{h?.name||'تیم میزبان'}</b></div><div className="home-fixture-center"><strong>{match.status==='completed'||match.status==='live'?String(match.home_score??0)+' : '+String(match.away_score??0):'VS'}</strong><small>{formatMatchTimeRange(match.kickoff_at,language)}</small><span className="pill">{statusLabel[match.status]||match.status}</span><small className="home-fixture-kind">{(()=>{const tournament=tournaments.find(t=>t.id===match.tournament_id);return !tournament||tournament.tournament_type==='friendly'?tr('دوستانه','Friendly','دوستانه'):tournament.name})()}</small></div><div className="home-fixture-team"><span className="home-team-badge">{a?.logo_url?<img src={a.logo_url}/>:<ShieldCheck/>}</span><b>{a?.name||'تیم مهمان'}</b></div><div className="home-fixture-venue"><MapPin size={14}/>{match.court_name||venueName(match.venue_id)}</div></button>})}</div> : <div className="home-fixture-empty"><CalendarDays size={28}/><b>برای {homeMatchDay==='yesterday'?'دیروز':homeMatchDay==='today'?'امروز':homeMatchDay==='tomorrow'?'فردا':'پس‌فردا'} مسابقه‌ای ثبت نشده است.</b><span>بازی‌های ثبت‌شده توسط همه چمن‌ها و سالن‌ها در این قسمت نمایش داده می‌شوند.</span></div>}
          </section>

        </> : <>
          {activeVenueFilterId && (section === 'matches' || section === 'tournaments') && <div className="venue-scope-bar"><span><Building2 size={16}/> نمایش اطلاعات مجموعه: <b>{venueName(activeVenueFilterId)}</b></span><button className="outline-btn" onClick={() => openSection(section)}>نمایش همه مجموعه‌ها</button></div>}
          {!(section === 'tournaments' && activeTournamentId) && <div className="toolbar">{section === 'matches' && <label className="match-venue-filter"><Building2 size={16}/><select value={matchVenueFilter} onChange={e=>setMatchVenueFilter(e.target.value)}><option value="">همه مجموعه‌ها</option>{venues.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></label>}<div className="search-box"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="جستجو در این بخش..."/></div><span className="result-count">{currentRows.length} مورد</span></div>}
          {section === 'tournaments' && activeTournamentId && (()=>{const t=sectionTournaments.find(item=>item.id===activeTournamentId);if(!t)return <div className="empty-state">این تورنمنت در دسترس نیست.<button className="outline-btn" onClick={()=>setActiveTournamentId('')}>بازگشت</button></div>;const entries=(data.tournament_teams||[]).filter((e:Row)=>e.tournament_id===t.id);const related=matches.filter(m=>m.tournament_id===t.id).sort((a,b)=>new Date(a.kickoff_at||0).getTime()-new Date(b.kickoff_at||0).getTime());const upcoming=related.filter(m=>m.status!=='completed'&&m.status!=='cancelled');const finished=related.filter(m=>m.status==='completed').sort((a,b)=>new Date(b.kickoff_at||0).getTime()-new Date(a.kickoff_at||0).getTime());const table=getStandings(t.id);const stats=getTournamentPlayerStats(t.id);return <section className="tournament-detail-page"><button className="tournament-back-link" onClick={()=>setActiveTournamentId('')}><ArrowRight size={18}/> بازگشت به لیگ‌ها و جام‌ها</button><header className="tournament-detail-hero"><span className="tournament-detail-mark"><Trophy size={28}/></span><div><h2>{t.name}</h2><p>{venueName(t.venue_id)} · {entries.length} تیم · {related.length} مسابقه</p></div><span className="pill">{statusLabel[t.status]||t.status}</span></header><nav className="tournament-detail-tabs"><button className={activeTournamentTab==='table'?'active':''} onClick={()=>setActiveTournamentTab('table')}><Medal size={17}/> جدول</button><button className={activeTournamentTab==='fixtures'?'active':''} onClick={()=>setActiveTournamentTab('fixtures')}><CalendarDays size={17}/> مسابقات</button><button className={activeTournamentTab==='finished'?'active':''} onClick={()=>setActiveTournamentTab('finished')}><CheckCircle2 size={17}/> پایان‌یافته</button><button className={activeTournamentTab==='players'?'active':''} onClick={()=>setActiveTournamentTab('players')}><Users size={17}/> بازیکنان</button></nav>{activeTournamentTab==='table'&&<div className="panel tournament-detail-panel"><div className="panel-head"><div><h3>جدول رده‌بندی</h3><p>آمار براساس نتایج همین تورنمنت</p></div><Medal/></div><div className="table-scroll"><table className="standings-table tournament-full-table"><thead><tr><th>#</th><th>نام</th><th>بازی</th><th>برد</th><th>مساوی</th><th>باخت</th><th>گل</th><th>تفاضل +/-</th><th>ام</th></tr></thead><tbody>{table.map((row,index)=><tr key={row.id}><td className="standings-rank-cell"><span className={'standings-rank-badge '+(index===0?'first':index===1?'second':index===2?'third':'')}>{index+1}</span></td><td><div className="standings-team-cell"><span className="standings-team-logo">{row.logo_url?<img src={row.logo_url} alt={row.name}/>:<ShieldCheck size={18}/>}</span><span className="standings-team-name"><b>{row.name}</b>{row.group!=='—'&&<small>گروه {row.group}</small>}</span></div></td><td>{row.played}</td><td>{row.won}</td><td>{row.drawn}</td><td>{row.lost}</td><td className="goals-cell">{row.goalsFor}:{row.goalsAgainst}</td><td className={row.difference>0?'goal-difference positive':row.difference<0?'goal-difference negative':'goal-difference'}>{row.difference>0?'+':''}{row.difference}</td><td className="points">{row.points}</td></tr>)}</tbody></table></div>{!table.length&&<p className="tournament-stats-empty">هنوز تیمی برای این تورنمنت ثبت نشده است.</p>}</div>}{activeTournamentTab==='fixtures'&&<div className="panel tournament-detail-panel"><div className="panel-head"><div><h3>مسابقات پیش‌رو</h3><p>بازی‌های نزدیک‌تر در ابتدای فهرست</p></div><CalendarDays/></div>{canManageVenue(t.venue_id)&&<div className="tournament-management-box"><b>ثبت تیم‌ها و قرعه‌کشی</b><div className="team-picker">{teams.filter(team=>team.is_approved||team.created_by===user?.id||canManageSharedTeams).map(team=><label key={team.id}><input type="checkbox" checked={selectedTeams.includes(team.id)} onChange={e=>setSelectedTeams(old=>e.target.checked?[...old,team.id]:old.filter(id=>id!==team.id))}/>{team.name}</label>)}</div>{isTournamentDrawLocked(t.id)?<span className="draw-locked-note"><ShieldCheck size={16}/> قرعه ثبت و قفل شده است؛ فقط زمان بازی‌ها قابل تغییر است.</span>:<div className="draw-actions"><button className="outline-btn" disabled={drawBusy===t.id} onClick={()=>void registerTournamentTeams(t)}><Users size={16}/> ثبت تیم‌ها</button><button className="outline-btn" disabled={drawBusy===t.id} onClick={()=>void makeDraw(t,false)}><Shuffle size={16}/> قرعه‌کشی خودکار</button><button className="outline-btn" disabled={drawBusy===t.id} onClick={()=>void makeDraw(t,true)}><ListOrdered size={16}/> قرعه‌کشی دستی</button></div>}</div>}{upcoming.length?upcoming.map(match=><div className="tournament-match-row" key={match.id}><button type="button" className="tournament-match-open" onClick={()=>setMatchDetail(match)}>{renderTournamentMatch(match)}</button>{canManageVenue(t.venue_id)&&<button type="button" className="tournament-match-edit" title="تعیین تاریخ و ساعت بازی" onClick={()=>openTournamentMatchEdit(match)}><Pencil size={16}/> تنظیم زمان</button>}</div>):<p className="tournament-stats-empty">مسابقه پیش‌رویی ثبت نشده است.</p>}</div>}{activeTournamentTab==='finished'&&<div className="panel tournament-detail-panel"><div className="panel-head"><div><h3>بازی‌های پایان‌یافته</h3><p>نتایج ثبت‌شده در این رقابت</p></div><CheckCircle2/></div>{finished.length?finished.map(match=><article className="tournament-match-row" key={match.id} onClick={()=>setMatchDetail(match)}>{renderTournamentMatch(match)}</article>):<p className="tournament-stats-empty">هنوز مسابقه‌ای پایان نیافته است.</p>}</div>}{activeTournamentTab==='players'&&<div className="panel tournament-detail-panel"><div className="panel-head"><div><h3>آمار بازیکنان</h3><p>گلزنان برتر و کارت‌های ثبت‌شده</p></div><Users/></div>{stats.length?<div className="tournament-player-stats-list">{stats.map((item,index)=><div className="tournament-player-stats-row" key={item.player.id}><span className="scorer-rank">{index+1}</span><span className="scorer-avatar">{item.player.photo_url?<img src={item.player.photo_url}/>:<UserRound size={18}/>}</span><span className="scorer-name"><b>{item.player.full_name}</b><small>{teamName(item.player.team_id)}</small></span><strong>{item.goals} گل</strong><em>زرد: {item.yellowCards}</em><em>قرمز: {item.redCards}</em></div>)}</div>:<p className="tournament-stats-empty">پس از ثبت گل‌ها و کارت‌ها، آمار اینجا نمایش داده می‌شود.</p>}</div>}</section>})()}
          {section === 'tournaments' && !activeTournamentId && sectionTournaments.length===0 && <div className="empty-state large-empty"><div className="empty-icon"><Trophy/></div><b>هنوز لیگی یا جامی ثبت نشده است</b><span>هر مجموعه می‌تواند لیگ و جام اختصاصی خودش را ایجاد کند.</span>{allowedCreate&&<button className="primary-btn" onClick={openCreate}><Plus size={17}/> ایجاد اولین تورنمنت</button>}</div>}
          {section === 'tournaments' && !activeTournamentId && <div className="tournament-card-grid">{sectionTournaments.map(t=><div className="tournament-entry-wrap" key={t.id}><button type="button" className="tournament-entry-card" onClick={()=>{history.pushState({tournament:t.id},'');setActiveTournamentId(t.id);setActiveTournamentTab('table');setSelectedTeams((data.tournament_teams||[]).filter((e:Row)=>e.tournament_id===t.id).map((e:Row)=>e.team_id))}}><span className="tournament-entry-icon"><Trophy size={25}/></span><span className="tournament-entry-main"><b>{t.name}</b><small>{venueName(t.venue_id)} · {t.tournament_type==='cup'?'جام':t.tournament_type==='league'?'لیگ':'رقابت'}</small><small>{(data.tournament_teams||[]).filter((e:Row)=>e.tournament_id===t.id).length} تیم · {matches.filter(m=>m.tournament_id===t.id).length} مسابقه</small></span><span className="pill">{statusLabel[t.status]||t.status}</span><ChevronLeft size={20}/></button>{canAdminVenue(t.venue_id)&&<button type="button" className="tournament-delete-btn" title="حذف لیگ یا جام" aria-label="حذف لیگ یا جام" onClick={()=>void removeRecord(t)}><Trash2 size={17}/></button>}</div>)}</div>}
          {section !== 'tournaments' && <>{loading ? <div className="loading-state"><RefreshCw className="spin"/> در حال دریافت اطلاعات...</div> : currentRows.length ? <div className="records-list">{currentRows.map(row=><article className={"record-card " + (section === "teams" ? "team-record-card " : "") + (section === "players" ? "player-record-card" : "") + (section === "venues" ? " venue-record-card" : "") + (section === "news" ? " news-record-card" : "") + (section === "matches" ? " match-record-card" : "")} key={row.id} onClick={section === "players" ? () => void openPlayerProfile(row) : section === "teams" ? () => setTeamDetail(row) : section === "venues" ? () => setVenueDetail(row) : section === "news" ? () => setNewsDetail(row) : section === "matches" ? () => setMatchDetail(row) : undefined}><div className="record-content">{renderRecord(row)}</div><div className="record-actions">{section === 'venues' && canManageVenue(row.id) && <button title="ثبت و اشتراک‌گذاری بازی" aria-label="ثبت و اشتراک‌گذاری بازی" onClick={e=>{e.stopPropagation();openVenueMatch(row)}}><Trophy size={17}/><Plus size={13}/></button>}{section === 'players' && canManageSharedTeams && <button title="انتقال بازیکن" onClick={e=>{e.stopPropagation();openTransfer(row)}}><ArrowLeft size={16}/></button>}{(section === 'bookings' ? row.booked_by === user?.id || canManageVenue(row.venue_id) : section === 'teams' ? (row.created_by === user?.id && !row.is_approved) || canAdminSharedTeams : section === 'gallery' ? canManageVenue(row.venue_id) : section === 'players' ? (teams.find(t=>t.id===row.team_id)?.created_by===user?.id || canManageSharedTeams) : section === 'venues' ? canAdminVenue(row.id)  : section === 'members' ? canAdminVenue(row.venue_id) : section === 'news' ? (isAdmin || row.created_by === user?.id) : canManageVenue(row.venue_id)) && <><button title="ویرایش" onClick={e=>{e.stopPropagation();openEdit(row)}}><Pencil size={16}/></button>{!(section === 'matches' && row.tournament_id && isTournamentDrawLocked(row.tournament_id)) && <button title="حذف" onClick={e=>{e.stopPropagation();void removeRecord(row)}}><Trash2 size={16}/></button>}</>}</div></article>)}</div> : <div className="empty-state large-empty"><div className="empty-icon">{(() => {const Icon=icons[section];return <Icon/>})()}</div><b>هنوز اطلاعاتی ثبت نشده است</b><span>با افزودن مورد جدید، اطلاعات این بخش در سامانه نمایش داده می‌شود.</span>{allowedCreate && <button className="primary-btn" onClick={openCreate}><Plus size={17}/> ثبت اولین مورد</button>}</div>}
        </>}
        </>}
      </div>
    </section>

    {showNotifications && <div className="modal-backdrop" onClick={e=>{if(e.target===e.currentTarget)setShowNotifications(false)}}><section className="edit-modal notification-modal"><div className="modal-head"><div><span className="eyebrow">IQ SPORT</span><h2>اعلانات</h2></div><button className="icon-btn" onClick={()=>setShowNotifications(false)}><X/></button></div><div className="notification-list">{notifications.length?notifications.map(item=><article className={'notification-item '+(!item.read_at?'unread':'')} key={item.id} onClick={()=>void markNotificationRead(item)}><b>{item.title}</b><p>{item.body}</p><small>{faDate(item.created_at,language)}{item.kind==='match_reminder'?' · یادآوری مسابقه':''}</small></article>):<div className="empty-state">اعلانی برای نمایش وجود ندارد.</div>}</div></section></div>}
    {showSubscriptionCard && <div className="modal-backdrop" onClick={e=>{if(e.target===e.currentTarget)setShowSubscriptionCard(false)}}><section className="edit-modal subscription-card-modal"><div className="modal-head"><div><span className="eyebrow">IQ SPORT</span><h2>اعتبار حساب کاربری</h2></div><button className="icon-btn" onClick={()=>setShowSubscriptionCard(false)}><X/></button></div><div className="subscription-card-body"><CreditCard size={34}/><b>{profile?.subscription_status==='trial'?'دوره آزمایشی ۱۵ روزه':profile?.subscription_status==='active'?'اشتراک فعال':'وضعیت اعتبار'}</b><strong>{profile?.subscription_ends_at ? faDate(profile.subscription_ends_at,language) : (isSuper?'بدون محدودیت':'حساب قدیمی / بدون تاریخ انقضا')}</strong><span>{profile?.subscription_ends_at ? (new Date(profile.subscription_ends_at).getTime()>Date.now() ? Math.ceil((new Date(profile.subscription_ends_at).getTime()-Date.now())/86400000)+' روز باقی‌مانده' : 'اعتبار به پایان رسیده است') : '—'}</span></div><div className="announcement-form subscription-redeem-form"><label>کد تمدید اشتراک<input value={redeemCode} onChange={e=>setRedeemCode(e.target.value.toUpperCase())} placeholder="کد یک‌بارمصرف را وارد کنید" dir="ltr"/></label><button className="primary-btn" disabled={redeemBusy || redeemCode.trim().length<8} onClick={()=>void redeemMySubscriptionCode()}>{redeemBusy?'در حال بررسی...':'ثبت کد و تمدید اشتراک'}<CreditCard size={17}/></button></div></section></div>}
    {matchDetail && <div className="modal-backdrop match-detail-backdrop"><article className="edit-modal match-detail-modal match-detail-page"><div className="modal-head"><div><span className="eyebrow">مسابقه IQ SPORT</span><h2>جزئیات مسابقه</h2></div><button type="button" className="icon-btn" onClick={()=>setMatchDetail(null)}><X/></button></div><div className="match-detail-scoreboard"><div className="match-detail-team"><div className="match-detail-logo">{teams.find(t=>t.id===matchDetail.home_team_id)?.logo_url?<img src={teams.find(t=>t.id===matchDetail.home_team_id)?.logo_url}/>:<ShieldCheck/>}</div><b>{teams.find(t=>t.id===matchDetail.home_team_id)?.name||'تیم میزبان'}</b></div><div className="match-detail-center"><strong>{matchDetail.status==='completed'||matchDetail.status==='live'?(String(matchDetail.home_score??0)+' : '+String(matchDetail.away_score??0)):'VS'}</strong>{matchDetail.status!=='completed' && matchDetail.kickoff_at && new Date(matchDetail.kickoff_at).getTime()>clockNow && <div className="match-countdown"><span>شروع مسابقه تا</span><b>{(()=>{const total=Math.floor((new Date(matchDetail.kickoff_at).getTime()-clockNow)/1000);const hours=Math.floor(total/3600);const minutes=Math.floor((total%3600)/60);const seconds=total%60;return [hours,minutes,seconds].map(value=>String(value).padStart(2,'0')).join(':')})()}</b></div>}</div><div className="match-detail-team"><div className="match-detail-logo">{teams.find(t=>t.id===matchDetail.away_team_id)?.logo_url?<img src={teams.find(t=>t.id===matchDetail.away_team_id)?.logo_url}/>:<ShieldCheck/>}</div><b>{teams.find(t=>t.id===matchDetail.away_team_id)?.name||'تیم مهمان'}</b></div></div><div className="match-detail-meta"><span><CalendarDays/> {faDate(matchDetail.kickoff_at,language)}</span><span><Clock/> {formatMatchTimeRange(matchDetail.kickoff_at,language)}</span><button type="button" className="match-venue-link" onClick={()=>{const linkedVenue=venues.find(v=>v.id===matchDetail.venue_id);if(linkedVenue){history.pushState({venue:linkedVenue.id},'');setVenueDetail(linkedVenue)}}}><MapPin/> <span>{matchDetail.court_name||venueName(matchDetail.venue_id)}</span><ChevronLeft size={15}/></button><span className="pill">{statusLabel[matchDetail.status]||matchDetail.status}</span></div>{(()=>{const linkedTournament=tournaments.find(t=>t.id===matchDetail.tournament_id);if(!linkedTournament||linkedTournament.tournament_type==='friendly')return <div className="match-detail-kind friendly"><Trophy size={17}/><span>{tr('نوع مسابقه: دوستانه','Match type: Friendly','د سیالۍ ډول: دوستانه')}</span></div>;return <button type="button" className="match-detail-kind tournament-link" onClick={()=>{history.pushState({tournament:linkedTournament.id},'');setSection('tournaments');setActiveVenueFilterId(linkedTournament.venue_id);setActiveTournamentId(linkedTournament.id);setActiveTournamentTab('table');setSelectedTeams((data.tournament_teams||[]).filter((entry:Row)=>entry.tournament_id===linkedTournament.id).map((entry:Row)=>entry.team_id));setMatchDetail(null);setSearch('')}}><Trophy size={18}/><span><small>{tr('تورنمنت مسابقه','Tournament','ټورنمنټ')}</small><b>{linkedTournament.name}</b></span><ChevronLeft size={19}/></button>})()}{matchDetail.status==='completed' && <><h3>گل‌زنان مسابقه</h3>{(matchDetail.match_events||[]).filter((ev:Row)=>ev.type==='goal').map((ev:Row,i:number)=><p key={i}>{ev.player_name} · {teamName(ev.team_id)} · {ev.minute?('دقیقه '+ev.minute):''} {ev.count>1?('('+ev.count+' گل)'):''}</p>)}<h3>کارت‌های بازیکنان</h3>{(matchDetail.match_events||[]).filter((ev:Row)=>ev.type==='card').map((ev:Row,i:number)=><p key={i}>{ev.card==='red'?'کارت قرمز':'کارت زرد'} · {ev.player_name} · {teamName(ev.team_id)}</p>)}{matchDetail.best_player_id&&<div className="best-player-view"><h3>بهترین بازیکن مسابقه</h3>{matchDetail.best_player_photo_url&&<img src={matchDetail.best_player_photo_url}/>}<b>{(data.players||[]).find((p:Row)=>p.id===matchDetail.best_player_id)?.full_name||'بازیکن منتخب'}</b></div>}</>}<section className="match-prediction-panel"><div className="match-prediction-heading"><div><span className="eyebrow">MATCH PREDICTION</span><h3>پیش‌بینی نتیجه مسابقه</h3></div><b>{matchPredictions.length.toLocaleString('fa-AF')} شرکت‌کننده</b></div>{(()=>{const total=matchPredictions.length;const count=(key:string)=>matchPredictions.filter(row=>row.prediction===key).length;const pct=(key:string)=>total?Math.round(count(key)*100/total):0;const mine=matchPredictions.find(row=>row.user_id===user?.id);const closed=matchDetail.status==='completed'||matchDetail.status==='live'||new Date(matchDetail.kickoff_at).getTime()<=Date.now();return <><div className="prediction-bars"><div><span>{teams.find(t=>t.id===matchDetail.home_team_id)?.name||'میزبان'} <b>{pct('home')}٪</b></span><i><em style={{width:pct('home')+'%'}}/></i></div><div><span>مساوی <b>{pct('draw')}٪</b></span><i><em style={{width:pct('draw')+'%'}}/></i></div><div><span>{teams.find(t=>t.id===matchDetail.away_team_id)?.name||'مهمان'} <b>{pct('away')}٪</b></span><i><em style={{width:pct('away')+'%'}}/></i></div></div>{mine?<div className="prediction-locked"><CheckCircle2 size={18}/> پیش‌بینی شما ثبت شده است: {mine.prediction==='home'?(teams.find(t=>t.id===matchDetail.home_team_id)?.name||'میزبان'):mine.prediction==='away'?(teams.find(t=>t.id===matchDetail.away_team_id)?.name||'مهمان'):'مساوی'}؛ امکان تغییر یا لغو وجود ندارد.</div>:closed?<p className="team-detail-empty">مهلت ثبت پیش‌بینی به پایان رسیده است.</p>:!user?<p className="team-detail-empty">برای پیش‌بینی ابتدا وارد حساب کاربری شوید.</p>:<div className="prediction-options"><button disabled={predictionBusy} onClick={()=>void submitMatchPrediction('home')}>{teams.find(t=>t.id===matchDetail.home_team_id)?.name||'تیم میزبان'}</button><button disabled={predictionBusy} onClick={()=>void submitMatchPrediction('draw')}>مساوی</button><button disabled={predictionBusy} onClick={()=>void submitMatchPrediction('away')}>{teams.find(t=>t.id===matchDetail.away_team_id)?.name||'تیم مهمان'}</button></div>}</>})()}</section>{matchDetail.status!=='completed'&&<p>این مسابقه هنوز پایان نیافته است؛ زمان و محل برگزاری را در بالا ببینید.</p>}{canManageVenue(matchDetail.venue_id)&&<div className="modal-actions"><button className="primary-btn" onClick={()=>openResultEditor(matchDetail)}><Pencil size={16}/> ثبت / ویرایش نتیجه مسابقه</button>{!(matchDetail.tournament_id && isTournamentDrawLocked(matchDetail.tournament_id)) && <button className="outline-btn danger-btn" onClick={()=>void deleteMatch(matchDetail)}><Trash2 size={16}/> حذف مسابقه</button>}</div>}<div className="modal-actions"><button className="outline-btn" onClick={()=>setMatchDetail(null)}>بازگشت به مسابقات</button></div></article></div>}
    {resultModal && resultMatch && <div className="modal-backdrop" onClick={e=>{if(e.target===e.currentTarget&&!resultBusy)setResultModal(false)}}><form className="edit-modal" onSubmit={saveMatchResult}>
      <div className="modal-head"><div><span className="eyebrow">گزارش مسابقه</span><h2>ثبت نتیجه و رویدادها</h2><p>{matchTitle(resultMatch, teams)}</p></div><button type="button" className="icon-btn" onClick={()=>setResultModal(false)}><X/></button></div>
      <div className="form-grid"><label>گل {teams.find(t=>t.id===resultMatch.home_team_id)?.name || 'تیم اول'}<input type="number" min="0" step="1" required value={resultForm.home_score} onChange={e=>setResultForm(old=>({...old,home_score:e.target.value}))}/></label><label>گل {teams.find(t=>t.id===resultMatch.away_team_id)?.name || 'تیم دوم'}<input type="number" min="0" step="1" required value={resultForm.away_score} onChange={e=>setResultForm(old=>({...old,away_score:e.target.value}))}/></label>
      {resultMatch.tournament_id && isTournamentDrawLocked(resultMatch.tournament_id) ? <label className="wide">تورنمنت<select value={resultMatch.tournament_id} disabled><option value={resultMatch.tournament_id}>{tournaments.find(t=>t.id===resultMatch.tournament_id)?.name || "تورنمنت ثبت‌شده"}</option></select></label> : <label className="wide">رویداد / جام مجموعه (اختیاری)<select value={resultForm.tournament_id} onChange={e=>setResultForm(old=>({...old,tournament_id:e.target.value}))}><option value="">بدون رویداد</option>{tournaments.filter(t=>t.venue_id===resultMatch.venue_id).map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>}
      <label className="wide">بهترین بازیکن<select value={resultForm.best_player_id} onChange={e=>setResultForm(old=>({...old,best_player_id:e.target.value}))}><option value="">انتخاب بازیکن</option>{(data.players||[]).filter((p:Row)=>[resultMatch.home_team_id,resultMatch.away_team_id].includes(p.team_id)).map((p:Row)=><option key={p.id} value={p.id}>{p.full_name} · {teamName(p.team_id)}</option>)}</select></label>
      <div className="wide match-event-editor"><h3>گل‌زنان و کارت‌ها</h3>{(resultForm.match_events||[]).map((ev:Row,i:number)=><div className="match-event-row" key={i}><span>{ev.type==='goal'?'گل':'کارت'} · {ev.player_name} · {teamName(ev.team_id)} {ev.type==='goal'?'· '+(ev.count||1)+' گل':('· '+(ev.card==='red'?'قرمز':'زرد'))}</span><button type="button" onClick={()=>setResultForm(old=>({...old,match_events:old.match_events.filter((_:Row,j:number)=>j!==i)}))}><Trash2 size={15}/></button></div>)}
      <div className="form-grid"><label>نوع رویداد<select id="result-event-type"><option value="goal">گل</option><option value="card">کارت</option></select></label><label>بازیکن<select id="result-event-player"><option value="">انتخاب بازیکن</option>{(data.players||[]).filter((p:Row)=>[resultMatch.home_team_id,resultMatch.away_team_id].includes(p.team_id)).map((p:Row)=><option key={p.id} value={p.id}>{p.full_name} · {teamName(p.team_id)}</option>)}</select></label><label>دقیقه (اختیاری)<input id="result-event-minute" type="number" min="0" max="150"/></label><label>تعداد گل<input id="result-event-count" type="number" min="1" max="10" defaultValue="1"/></label><label>نوع کارت<select id="result-event-card"><option value="yellow">زرد</option><option value="red">قرمز</option></select></label></div>
      <button type="button" className="outline-btn" onClick={()=>{const type=(document.getElementById('result-event-type') as HTMLSelectElement).value;const playerId=(document.getElementById('result-event-player') as HTMLSelectElement).value;const player=(data.players||[]).find((p:Row)=>p.id===playerId);if(!player){setFormError('بازیکن را انتخاب کنید.');return}const minute=(document.getElementById('result-event-minute') as HTMLInputElement).value;const count=Number((document.getElementById('result-event-count') as HTMLInputElement).value||1);const card=(document.getElementById('result-event-card') as HTMLSelectElement).value;setResultForm(old=>({...old,match_events:[...(old.match_events||[]),{type,player_id:player.id,player_name:player.full_name,team_id:player.team_id,minute:minute?Number(minute):null,count:type==='goal'?count:1,card:type==='card'?card:null}]}));setFormError('')}}><Plus size={15}/> افزودن رویداد</button></div>
      <label className="wide upload-field"><span>عکس بهترین بازیکن (اختیاری)</span><div><ImagePlus/><input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setResultPhoto(e.target.files?.[0]||null)}/></div>{resultPhoto&&<small>{resultPhoto.name}</small>}</label></div>
      {formError&&<div className="message">{formError}</div>}<div className="form-hint">با ذخیره نتیجه، وضعیت مسابقه به‌صورت خودکار «پایان‌یافته» می‌شود.</div>
      <div className="modal-actions"><button type="button" className="outline-btn" disabled={resultBusy} onClick={()=>setResultModal(false)}>انصراف</button><button className="primary-btn" disabled={resultBusy}>{resultBusy?'در حال ثبت...':'ثبت نتیجه و پایان مسابقه'}<Check size={17}/></button></div>
    </form></div>}
    {venueDetail && <div className="venue-detail-page"><section className="venue-detail-modal">
      <div className="modal-head"><div><span className="eyebrow">صفحه اختصاصی مجموعه</span><h2>{venueDetail.name}</h2></div><button type="button" className="icon-btn" onClick={()=>setVenueDetail(null)}><X/></button></div>
      {venueDetail.cover_url && <img className="venue-detail-cover" src={venueDetail.cover_url} alt={venueDetail.name}/>}
      <div className="venue-detail-type"><Building2 size={17}/>{venueDetail.venue_type==='outdoor'?'زمین چمن':venueDetail.venue_type==='both'?'سالن و چمن':'سالن فوتسال'}</div>
      <div className="venue-detail-photos">{[venueDetail.interior_photo_1_url,venueDetail.interior_photo_2_url].filter(Boolean).map((url:string,index:number)=><img key={index} src={url} alt={'نمای داخلی مجموعه '+(index+1)}/>)}</div>
      <div className="venue-detail-facts">
        <div><small>گنجایش</small><b>{venueDetail.capacity?Number(venueDetail.capacity).toLocaleString('fa-AF')+' نفر':'ثبت نشده'}</b></div>
        <div><small>سال تأسیس</small><b>{venueDetail.established_year||'ثبت نشده'}</b></div>
        <div><small>مالک</small><b>{venueDetail.owner_name||'ثبت نشده'}</b></div>
        <div><small>مسئول مجموعه</small><b>{venueDetail.manager_name||'ثبت نشده'}</b></div>
        <div><small>شماره تماس مسئول</small><b dir="ltr">{venueDetail.phone||'ثبت نشده'}</b></div>
        <div><small>آدرس</small><b>{venueDetail.address||venueDetail.city||'ثبت نشده'}</b></div>
      </div>
      {venueDetail.description && <div className="venue-detail-description"><b>درباره مجموعه</b><p>{venueDetail.description}</p></div>}
      <div className="venue-detail-actions">{venueMapUrl(venueDetail)&&<a className="outline-btn" href={venueMapUrl(venueDetail)} target="_blank" rel="noopener noreferrer"><MapPin size={17}/> بازکردن نقشه</a>}{canAdminVenue(venueDetail.id)&&<button className="primary-btn" onClick={()=>{const selected=venueDetail;setVenueDetail(null);openEdit(selected)}}><Pencil size={17}/> ویرایش مشخصات مجموعه</button>}</div>
    </section></div>}
    {newsDetail && <div className="modal-backdrop player-profile-backdrop" onClick={e=>{if(e.target===e.currentTarget)setNewsDetail(null)}}><article className="edit-modal news-detail-modal">
      <div className="modal-head"><div><span className="eyebrow">خبر ورزشی IQ SPORT</span><h2>{newsDetail.title}</h2></div><button type="button" className="icon-btn" onClick={()=>setNewsDetail(null)}><X/></button></div>
      {newsDetail.image_url && <img className="news-detail-image" src={newsDetail.image_url} alt={newsDetail.title}/>}
      <div className="news-detail-meta">{newsDetail.category === 'player_transfer' ? 'نقل‌وانتقال بازیکن' : 'خبر ورزشی'} · {faDate(newsDetail.created_at, language)}</div>
      <div className="news-detail-body">{newsDetail.body || newsDetail.title}</div>
      <div className="modal-actions"><button type="button" className="outline-btn" onClick={()=>setNewsDetail(null)}>بازگشت به اخبار</button></div>
    </article></div>}
    {teamDetail && <div className="modal-backdrop team-fullscreen-backdrop" onClick={e=>{if(e.target===e.currentTarget)setTeamDetail(null)}}><section className="edit-modal team-detail-modal team-fullscreen-page">
      <div className="team-page-topbar"><button type="button" className="icon-btn" onClick={()=>setTeamDetail(null)}><X/></button><span>پرونده رسمی باشگاه</span><button type="button" className={'team-favorite-action '+(favoriteTeamIds.includes(teamDetail.id)?'active':'')} onClick={()=>void toggleFavoriteTeam(teamDetail.id)}><Star size={18} fill={favoriteTeamIds.includes(teamDetail.id)?'currentColor':'none'}/>{favoriteTeamIds.includes(teamDetail.id)?'مورد علاقه':'افزودن به علاقه‌مندی'}</button></div>
      <div className="team-profile-cover"><div className="team-profile-cover-glow"/><div className="team-profile-crest">{teamDetail.logo_url?<img src={teamDetail.logo_url} alt={teamDetail.name}/>:<ShieldCheck size={48}/>}</div><div className="team-profile-title"><span className="eyebrow">IQ SPORT · CLUB PROFILE</span><h1>{teamDetail.name}</h1><p>{teamDetail.venue_id ? venueName(teamDetail.venue_id) : 'تیم مشترک همه مجموعه‌ها'}</p><span className={'pill '+(teamDetail.is_approved?'good':'wait')}>{teamDetail.is_approved?'تأییدشده':'در انتظار تأیید'}</span></div></div>
      <div className="team-profile-content">
        <div className="team-profile-leadership"><article className="team-leader-card"><div className="team-leader-avatar">{teamDetail.owner_photo_url?<img src={teamDetail.owner_photo_url} alt={teamDetail.owner_name||teamDetail.owner}/>:<UserRound size={27}/>}</div><div><small>مالک باشگاه</small><b>{teamDetail.owner_name||teamDetail.owner||'اطلاعات ثبت نشده'}</b>{teamDetail.owner_phone&&<span dir="ltr">{teamDetail.owner_phone}</span>}</div></article><article className="team-leader-card"><div className="team-leader-avatar">{teamDetail.coach_photo_url?<img src={teamDetail.coach_photo_url} alt={teamDetail.coach_name||teamDetail.coach}/>:<UserRound size={27}/>}</div><div><small>مربی تیم</small><b>{teamDetail.coach_name||teamDetail.coach||'اطلاعات ثبت نشده'}</b>{teamDetail.coach_phone&&<span dir="ltr">{teamDetail.coach_phone}</span>}</div></article></div>
        <section className="team-fan-panel"><div><span className="eyebrow">TEAM FANS</span><h3>هواداران باشگاه</h3><b className="team-fan-count">{teamFollowers.length.toLocaleString('fa-AF')} هوادار</b></div><button type="button" className={'primary-btn team-follow-btn '+(teamFollowers.some(row=>row.user_id===user?.id)?'following':'')} disabled={!user||followBusy} onClick={()=>void toggleTeamFollow()}>{followBusy?'لطفاً صبر کنید...':teamFollowers.some(row=>row.user_id===user?.id)?'لغو دنبال کردن':'دنبال کردن تیم'}<Users size={17}/></button></section>
      <div className="team-profile-summary"><div><small>تعداد بازیکنان</small><b>{(data.players||[]).filter((player:Row)=>player.team_id===teamDetail.id).length}</b></div><div><small>مسابقات آینده</small><b>{(data.matches||[]).filter((m:Row)=>(m.home_team_id===teamDetail.id||m.away_team_id===teamDetail.id)&&m.status!=='completed'&&m.status!=='cancelled'&&new Date(m.kickoff_at).getTime()>=Date.now()).length}</b></div><div><small>وضعیت باشگاه</small><b>{teamDetail.is_approved?'فعال':'در انتظار تأیید'}</b></div></div>
        {teamDetail.description&&<section className="team-profile-about"><h3>درباره باشگاه</h3><p>{teamDetail.description}</p></section>}
        <section className="team-profile-section team-recent-results"><div className="team-profile-section-head"><div><span>LAST MATCHES</span><h3>نتایج سه بازی گذشته</h3></div><History size={21}/></div>{(data.matches||[]).filter((m:Row)=>(m.home_team_id===teamDetail.id||m.away_team_id===teamDetail.id)&&m.status==='completed').sort((a:Row,b:Row)=>new Date(b.kickoff_at).getTime()-new Date(a.kickoff_at).getTime()).slice(0,3).map((m:Row)=>{const isHome=m.home_team_id===teamDetail.id;const scored=Number(isHome?m.home_score:m.away_score);const conceded=Number(isHome?m.away_score:m.home_score);const outcome=scored>conceded?'win':scored<conceded?'loss':'draw';const opponent=teams.find(t=>t.id===(isHome?m.away_team_id:m.home_team_id));return <button type="button" className="team-result-row" key={m.id} onClick={()=>{setTeamDetail(null);setMatchDetail(m)}}><span className={'team-result-status '+outcome}>{outcome==='win'?'برد':outcome==='loss'?'باخت':'مساوی'}</span><span className="team-result-opponent">{opponent?.logo_url?<img src={opponent.logo_url} alt=""/>:<ShieldCheck/>}<b>{opponent?.name||'حریف'}</b></span><strong className={'team-result-score '+outcome}>{isHome?m.home_score+' - '+m.away_score:m.away_score+' - '+m.home_score}</strong><small>{faDate(m.kickoff_at,language)}</small></button>})}{!(data.matches||[]).some((m:Row)=>(m.home_team_id===teamDetail.id||m.away_team_id===teamDetail.id)&&m.status==='completed')&&<p className="team-detail-empty">هنوز نتیجه‌ای برای مسابقات این تیم ثبت نشده است.</p>}</section>
        <section className="team-profile-section"><div className="team-profile-section-head"><div><span>UPCOMING</span><h3>بازی‌های نزدیک</h3></div><CalendarDays size={21}/></div>{(data.matches||[]).filter((m:Row)=>(m.home_team_id===teamDetail.id||m.away_team_id===teamDetail.id)&&m.status!=='completed'&&m.status!=='cancelled'&&new Date(m.kickoff_at).getTime()>=Date.now()).sort((a:Row,b:Row)=>new Date(a.kickoff_at).getTime()-new Date(b.kickoff_at).getTime()).slice(0,8).map((m:Row)=>{const home=teams.find(t=>t.id===m.home_team_id),away=teams.find(t=>t.id===m.away_team_id);const linked=tournaments.find(t=>t.id===m.tournament_id);return <button type="button" className="team-upcoming-match" key={m.id} onClick={()=>{setTeamDetail(null);setMatchDetail(m)}}><div className="team-upcoming-side">{home?.logo_url?<img src={home.logo_url} alt=""/>:<ShieldCheck/>}<b>{home?.name||'تیم میزبان'}</b></div><div className="team-upcoming-center"><strong>VS</strong><small>{faDate(m.kickoff_at,language)}</small><small>{linked?.name||'دوستانه'}</small></div><div className="team-upcoming-side">{away?.logo_url?<img src={away.logo_url} alt=""/>:<ShieldCheck/>}<b>{away?.name||'تیم مهمان'}</b></div></button>})}{!(data.matches||[]).some((m:Row)=>(m.home_team_id===teamDetail.id||m.away_team_id===teamDetail.id)&&m.status!=='completed'&&m.status!=='cancelled'&&new Date(m.kickoff_at).getTime()>=Date.now())&&<p className="team-detail-empty">مسابقه آینده‌ای برای این تیم ثبت نشده است.</p>}</section>
        <section className="team-profile-section"><div className="team-profile-section-head"><div><span>SQUAD</span><h3>بازیکنان و قراردادها</h3></div><Users size={21}/></div><div className="team-detail-roster">{(data.players||[]).filter((player:Row)=>player.team_id===teamDetail.id).map((player:Row)=>{const end=player.contract_end_date||player.contract_until||player.contract_end_at;const days=end?Math.ceil((new Date(end).getTime()-Date.now())/86400000):null;return <button type="button" className="team-detail-player team-contract-player" key={player.id} onClick={()=>{setTeamDetail(null);void openPlayerProfile(player)}}><span className="team-detail-player-photo">{player.photo_url?<img src={player.photo_url} alt={player.full_name}/>:<UserRound size={19}/>}</span><span><b>{player.full_name}</b><small>{player.position||'بازیکن'} · #{player.shirt_number??'—'}</small><small className={days!==null&&days<=30?'contract-warning':'contract-remaining'}>{days===null?'مدت قرارداد ثبت نشده':days<0?'قرارداد پایان یافته':days===0?'پایان قرارداد امروز':'باقی‌مانده قرارداد: '+days+' روز'}</small></span><ChevronLeft size={17}/></button>})}{!(data.players||[]).some((player:Row)=>player.team_id===teamDetail.id)&&<p className="team-detail-empty">هنوز بازیکنی برای این تیم ثبت نشده است.</p>}</div></section>
        <section className="team-profile-section team-profile-contact"><h3>اطلاعات تماس و مدیریت</h3><div><small>سرپرست</small><b>{teamDetail.manager_name||'ثبت نشده'}</b></div><div><small>شماره تماس</small><b dir="ltr">{teamDetail.contact_phone||'ثبت نشده'}</b></div></section>
      </div>
    </section></div>}
    {playerProfile && <div className="modal-backdrop player-profile-backdrop" onClick={e=>{if(e.target===e.currentTarget)setPlayerProfile(null)}}><section className="edit-modal player-profile-modal">
      <div className="modal-head"><div><span className="eyebrow">پرونده اختصاصی بازیکن</span><h2>مشخصات بازیکن</h2></div><button type="button" className="icon-btn" onClick={()=>setPlayerProfile(null)}><X/></button></div>
      <div className="player-profile-hero">
        <div className="player-profile-photo">{playerProfile.photo_url ? <img src={playerProfile.photo_url} alt={playerProfile.full_name}/> : <UserRound size={34}/>}</div>
        <div><h3>{playerProfile.full_name}</h3><span className="player-code-badge">{playerProfile.player_code || 'کد اختصاصی ثبت نشده'}</span><span>{teamName(playerProfile.team_id)} · {playerProfile.position || 'بازیکن'}</span></div>
      </div>
      <div className="player-profile-stats">
        <div><small>شماره پیراهن</small><b>#{playerProfile.shirt_number ?? '—'}</b></div>
        <div><small>تاریخ تولد</small><b>{playerProfile.date_of_birth ? faDate(playerProfile.date_of_birth, language) : 'ثبت نشده'}</b></div>
        <div><small>عضویت در سامانه</small><b>{faDate(playerProfile.created_at, language)}</b></div>
      </div>
      {(() => { const stats = getPlayerTournamentStats(playerProfile.id); const total = stats.reduce((sum, item) => ({ goals: sum.goals + item.goals, yellowCards: sum.yellowCards + item.yellowCards, redCards: sum.redCards + item.redCards }), { goals: 0, yellowCards: 0, redCards: 0 }); return <div className="player-history-section player-tournament-stats"><div className="player-history-heading"><Trophy size={18}/><h3>آمار رسمی بازیکن در تورنمنت‌ها</h3></div><div className="player-tournament-total player-stats-dashboard"><div className="player-stat-card tournament"><small>تورنمنت‌ها</small><b>{stats.length}</b></div><div className="player-stat-card goals"><small>مجموع گل‌ها</small><b>{total.goals}</b></div><div className="player-stat-card yellow"><small>کارت زرد</small><b>{total.yellowCards}</b></div><div className="player-stat-card red"><small>کارت قرمز</small><b>{total.redCards}</b></div></div>{stats.length ? <div className="player-tournament-list">{stats.map(item=><div className="player-tournament-row" key={item.tournament.id}><b>{item.tournament.name}</b><span>{item.goals} گل</span><span>زرد: {item.yellowCards}</span><span>قرمز: {item.redCards}</span></div>)}</div> : <p className="player-history-empty">هنوز آمار گل یا کارتی برای این بازیکن در تورنمنت‌ها ثبت نشده است.</p>}</div> })()}
      <div className="player-history-section"><div className="player-history-heading"><History size={18}/><h3>تاریخچه تیم‌ها و نقل‌وانتقالات</h3></div>
        {playerHistoryBusy ? <div className="loading-state"><RefreshCw className="spin"/> در حال دریافت سوابق...</div> : <div className="player-history-timeline">
          <div className="player-history-item"><span className="player-history-dot"/><div><b>{teams.find(t=>t.id===playerHistory[0]?.from_team_id)?.name || teamName(playerProfile.team_id)}</b><small>{playerHistory.length ? 'تیم قبلی / شروع سوابق ثبت‌شده' : 'تیم فعلی یا نخستین تیم ثبت‌شده'}</small><time>{faDate(playerProfile.created_at, language)}</time></div></div>
          {playerHistory.map(h=><div className="player-history-item" key={h.id}><span className="player-history-dot"/><div><b>{teams.find(t=>t.id===h.to_team_id)?.name || 'تیم ثبت‌شده'}</b><small>پیوستن به تیم · {teams.find(t=>t.id===h.from_team_id)?.name || 'تیم قبلی'}</small><time>{faDate(h.transferred_at, language)}</time></div></div>)}
          {!playerHistory.length && <p className="player-history-empty">هنوز انتقالی برای این بازیکن ثبت نشده است. تاریخ عضویت اولیه از زمان ثبت بازیکن نمایش داده شده است.</p>}
        </div>}
      </div>
      <div className="modal-actions"><button className="primary-btn" onClick={()=>setPlayerProfile(null)}>بستن پرونده</button></div>
    </section></div>}
    {transferPlayer && <div className="modal-backdrop" onClick={e=>{if(e.target===e.currentTarget && !transferBusy)setTransferPlayer(null)}}><form className="edit-modal" onSubmit={submitTransfer}>
      <div className="modal-head"><div><span className="eyebrow">مدیریت بازیکنان</span><h2>انتقال بازیکن</h2></div><button type="button" className="icon-btn" onClick={()=>setTransferPlayer(null)}><X/></button></div>
      <div className="form-grid">
        <div className="wide record-main"><div className="record-logo">{transferPlayer.photo_url ? <img src={transferPlayer.photo_url}/> : <UserRound/>}</div><div><b>{transferPlayer.full_name}</b><span>{transferPlayer.player_code || 'بدون کد'} · تیم فعلی: {teamName(transferPlayer.team_id)}</span></div></div>
        <label className="wide">تیم مقصد<select required value={transferToTeam} onChange={e=>{const id=e.target.value;setTransferToTeam(id);const to=teams.find(t=>t.id===id);const from=teams.find(t=>t.id===transferPlayer.team_id);if(to&&from){setTransferTitle(`${transferPlayer.full_name} از تیم ${from.name} به ${to.name} پیوست.`);setTransferBody(`در تازه‌ترین نقل‌وانتقالات فوتبال اسلام‌قلعه، ${transferPlayer.full_name} پس از حضور در تیم ${from.name} به تیم ${to.name} پیوست. برای این بازیکن در تیم جدید آرزوی موفقیت داریم.`)}}}><option value="">انتخاب تیم مقصد</option>{teams.filter(t=>t.id!==transferPlayer.team_id && t.is_active!==false && (t.is_approved || canManageSharedTeams)).map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        <label className="wide upload-field"><span>عکس خبر (اختیاری؛ در صورت انتخاب‌نکردن، عکس بازیکن استفاده می‌شود)</span><div><ImagePlus/><input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setTransferImage(e.target.files?.[0] || null)}/></div>{transferImage && <small>{transferImage.name}</small>}</label>
        <label className="wide"><span><input type="checkbox" checked={transferPublish} onChange={e=>setTransferPublish(e.target.checked)}/> انتشار خبر در بخش اخبار</span></label>
        {transferPublish && <><label className="wide">عنوان خبر<input value={transferTitle} onChange={e=>setTransferTitle(e.target.value)} placeholder="عنوان خبر"/></label><label className="wide">متن خبر<textarea value={transferBody} onChange={e=>setTransferBody(e.target.value)} rows={4}/></label></>}
      </div>
      {formError && <div className="message">{formError}</div>}
      <div className="modal-actions"><button type="button" className="outline-btn" disabled={transferBusy} onClick={()=>setTransferPlayer(null)}>انصراف</button><button className="primary-btn" disabled={transferBusy || !transferToTeam}>{transferBusy?'در حال انتقال...':'تأیید انتقال'}<Check size={17}/></button></div>
    </form></div>}
    {modal && <div className="modal-backdrop" onClick={e=>{if(e.target===e.currentTarget)setModal(false)}}><form className="edit-modal" onSubmit={saveForm}>
      <div className="modal-head"><div><span className="eyebrow">مدیریت اطلاعات</span><h2>{editing ? 'ویرایش' : 'ثبت'} {labels[section]}</h2></div><button type="button" className="icon-btn" onClick={()=>setModal(false)}><X/></button></div>
      <div className="form-grid">{fields.map(field=><label key={field.key} className={field.wide?'wide':''}>{field.label}{field.type==='textarea' ? <textarea value={form[field.key] ?? ''} onChange={e=>setField(field.key,e.target.value)} placeholder={field.placeholder || ''}/> : field.type==='select' ? <select required={field.required} value={form[field.key] ?? ''} onChange={e=>setField(field.key,e.target.value)}><option value="">{field.placeholder || 'انتخاب کنید'}</option>{field.options?.map(o=><option value={o.value} key={o.value}>{o.label}</option>)}</select> : field.type==='match-time' ? <select required value={form[field.key] ?? '19:00'} onChange={e=>setField(field.key,e.target.value)}>{matchTimeSlots.map(slot=><option key={slot.value} value={slot.value}>{slot.label}</option>)}</select> : <input required={field.required} type={field.type || 'text'} value={form[field.key] ?? ''} onChange={e=>setField(field.key,e.target.value)} placeholder={field.placeholder || ''}/>}</label>)}
        {['venues','teams','players','gallery','tournaments'].includes(section) && <label className="wide upload-field"><span>{section==='venues'?'لوگوی مجموعه (اختیاری)':'تصویر / لوگو'}</span><div><ImagePlus/><input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setUploadFile(e.target.files?.[0] || null)}/></div>{uploadFile && <small>{uploadFile.name}</small>}</label>}
        {section==='venues' && <div className="wide venue-photo-upload-grid">
          <label className="upload-field"><span>عکس نمای داخلی اول (اختیاری)</span><div><ImagePlus/><input type="file" accept="image/*" onChange={e=>setVenueInteriorPhoto1(e.target.files?.[0]||null)}/></div>{venueInteriorPhoto1&&<small>{venueInteriorPhoto1.name}</small>}{!venueInteriorPhoto1&&form.interior_photo_1_url&&<small>عکس قبلی ثبت شده است</small>}</label>
          <label className="upload-field"><span>عکس نمای داخلی دوم (اختیاری)</span><div><ImagePlus/><input type="file" accept="image/*" onChange={e=>setVenueInteriorPhoto2(e.target.files?.[0]||null)}/></div>{venueInteriorPhoto2&&<small>{venueInteriorPhoto2.name}</small>}{!venueInteriorPhoto2&&form.interior_photo_2_url&&<small>عکس قبلی ثبت شده است</small>}</label>
        </div>}
      </div>
      {section === 'matches' && <div className="form-hint wide">با انتخاب ساعت شروع، زمان بازی به‌صورت خودکار یک ساعت در نظر گرفته می‌شود. فقط تیم‌های تأییدشده در فهرست نمایش داده می‌شوند.</div>}
      {section === 'venues' && (form.latitude || form.longitude) && <div className="form-hint"><a className="text-link" href={venueMapUrl(form)} target="_blank" rel="noopener noreferrer">باز کردن این مختصات در گوگل‌مپ</a><small>پس از ذخیره، موقعیت مجموعه نیز به‌صورت خودکار به نقشه وصل می‌شود.</small></div>}
      {section==='teams' && !editing && <p className="form-hint">تیم یک‌بار در سامانه ثبت می‌شود و پس از تأیید مدیر، تمام مجموعه‌ها می‌توانند از آن استفاده کنند.</p>}
      {formError && <div className="message">{formError}</div>}
      <div className="modal-actions"><button type="button" className="outline-btn" onClick={()=>setModal(false)}>انصراف</button><button className="primary-btn" disabled={busy}>{busy?'در حال ذخیره...':'ذخیره اطلاعات'}<Check size={17}/></button></div>
    </form></div>}
  </Localized></main>
}
