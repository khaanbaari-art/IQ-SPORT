import { useEffect, useState, type FormEvent } from 'react'
import { Activity, ArrowLeft, Eye, EyeOff, LockKeyhole, Phone, ShieldCheck, Trophy, UserRound } from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import { normalizeAfghanPhone, supabase } from './lib/supabase'

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setMessage('')
    if (!supabase) {
      setMessage('تنظیمات اتصال به سرور هنوز تکمیل نشده است.')
      return
    }
    if (password.length < 8) {
      setMessage('رمز عبور باید حداقل ۸ حرف یا عدد داشته باشد.')
      return
    }
    setBusy(true)
    const normalizedPhone = normalizeAfghanPhone(phone)
    const result = mode === 'register'
      ? await supabase.auth.signUp({ phone: normalizedPhone, password, options: { data: { full_name: fullName.trim() } } })
      : await supabase.auth.signInWithPassword({ phone: normalizedPhone, password })
    setBusy(false)
    if (result.error) {
      setMessage(result.error.message.includes('Phone provider is not enabled')
        ? 'ورود با شماره در تنظیمات احراز هویت سرور هنوز فعال نشده است.'
        : result.error.message)
      return
    }
    if (mode === 'register' && !result.data.session) {
      setMessage('حساب ثبت شد؛ برای ورود، تنظیم تأیید شماره در سرور باید بدون پیامک باشد.')
      setMode('login')
      return
    }
    setMessage(mode === 'register' ? 'حساب شما ساخته شد.' : 'با موفقیت وارد شدید.')
  }

  if (session) {
    return <main className="app-shell">
      <header className="topbar"><div className="brand-mark"><Trophy size={25} /></div><div><b>IQ SPORT</b><small>سامانه فوتبال اسلام‌قلعه</small></div><button className="logout" onClick={() => supabase?.auth.signOut()}>خروج</button></header>
      <section className="welcome"><span className="eyebrow">خوش آمدید</span><h1>فوتبال اسلام‌قلعه،<br /><em>یک‌جا و هوشمند</em></h1><p>مدیریت مسابقات، مجموعه‌ها، تیم‌ها و تورنمنت‌ها در یک سامانه.</p></section>
      <section className="quick-grid">
        <article><Activity /><b>مسابقات</b><span>برنامه و نتایج بازی‌ها</span></article>
        <article><Trophy /><b>تورنمنت‌ها</b><span>لیگ‌ها و جام‌ها</span></article>
        <article><UserRound /><b>تیم‌ها و بازیکنان</b><span>اطلاعات و فهرست تیم‌ها</span></article>
      </section>
      <p className="notice">بخش‌های مدیریتی و اطلاعات زنده در مراحل بعدی توسعه فعال می‌شوند.</p>
    </main>
  }

  return <main className="auth-layout">
    <section className="visual-panel">
      <div className="visual-brand"><div className="brand-mark large"><Trophy size={31} /></div><div><b>IQ SPORT</b><span>ISLAM QALA</span></div></div>
      <div className="visual-copy"><span className="eyebrow">سامانه هوشمند ورزش</span><h1>بازی‌ها را<br /><em>حرفه‌ای مدیریت کن.</em></h1><p>از برنامه مسابقات تا جدول لیگ و آمار تیم‌ها؛ همه‌چیز در یک جایگاه.</p></div>
      <div className="visual-foot"><ShieldCheck size={17} /> دسترسی امن و جداگانه برای هر حساب</div>
    </section>
    <section className="form-panel">
      <div className="form-wrap">
        <div className="mobile-brand"><div className="brand-mark"><Trophy /></div><b>IQ SPORT</b></div>
        <span className="eyebrow">به خانواده فوتبال اسلام‌قلعه بپیوندید</span>
        <h2>{mode === 'login' ? 'خوش آمدید' : 'ساخت حساب جدید'}</h2>
        <p className="form-sub">{mode === 'login' ? 'برای ادامه، وارد حساب خود شوید.' : 'اطلاعات خود را برای ایجاد حساب وارد کنید.'}</p>
        <div className="mode-switch"><button className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setMessage('') }}>ورود</button><button className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setMessage('') }}>ثبت‌نام</button></div>
        <form onSubmit={submit}>
          {mode === 'register' && <label>نام و نام خانوادگی<div className="input-wrap"><UserRound size={18} /><input value={fullName} onChange={e => setFullName(e.target.value)} placeholder="نام کامل" required /></div></label>}
          <label>شماره تماس<div className="input-wrap"><Phone size={18} /><span className="country-code">+93</span><input value={phone} onChange={e => setPhone(e.target.value)} placeholder="079 188 4210" inputMode="tel" required /></div></label>
          <label>رمز عبور<div className="input-wrap"><LockKeyhole size={18} /><input type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="حداقل ۸ حرف یا عدد" required minLength={8} /><button type="button" className="show-password" onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>
          {message && <div className="message" role="status">{message}</div>}
          <button className="submit" disabled={busy}>{busy ? 'لطفاً صبر کنید...' : mode === 'login' ? 'ورود به سامانه' : 'ایجاد حساب'}<ArrowLeft size={18} /></button>
        </form>
        <p className="security-note"><ShieldCheck size={16} /> اطلاعات هر حساب با دسترسی‌های امن نگهداری می‌شود.</p>
        <p className="sms-note">در نسخه فعلی ورود با شماره و رمز عبور انجام می‌شود؛ تأیید پیامکی فعلاً فعال نیست.</p>
      </div>
    </section>
  </main>
}
