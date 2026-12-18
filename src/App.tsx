import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import {
  ArrowLeft, CalendarDays, Check, Home, ImagePlus, LogOut, Menu, Moon, Pencil, Plus, Search,
  ShieldCheck, Sun, Trophy, Users, Volleyball, X, MapPin, Phone, Trash2, UserRound,
  CalendarCheck, Building2, RefreshCw, Shuffle, ListOrdered, Camera, Medal, Settings, MessageCircle, ExternalLink
} from 'lucide-react'
import type { Session, User } from '@supabase/supabase-js'
import { normalizeAfghanPhone, supabase } from './lib/supabase'

type Row = Record<string, any>
type Section = 'overview' | 'venues' | 'teams' | 'players' | 'matches' | 'tournaments' | 'bookings' | 'gallery' | 'members' | 'settings'
type Field = { key: string; label: string; type?: string; required?: boolean; options?: { value: string; label: string }[]; placeholder?: string; wide?: boolean }

const labels: Record<Section, string> = {
  overview: 'نمای کلی', venues: 'مجموعه‌های ورزشی', teams: 'تیم‌ها', players: 'بازیکنان',
  matches: 'مسابقات', tournaments: 'لیگ‌ها و جام‌ها', bookings: 'رزرو زمین', gallery: 'گالری تصاویر', members: 'مدیریت دسترسی‌ها', settings: 'تنظیمات'
}
const icons: Record<Section, any> = {
  overview: Home, venues: Building2, teams: ShieldCheck, players: Users, matches: Volleyball,
  tournaments: Trophy, bookings: CalendarCheck, gallery: Camera, members: Users, settings: Settings
}
const tableFor: Partial<Record<Section, string>> = {
  venues: 'venues', teams: 'teams', players: 'players', matches: 'matches',
  tournaments: 'tournaments', bookings: 'venue_bookings', gallery: 'gallery_items'
}
const faDate = (value?: string) => value ? new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'medium', timeStyle: value.includes('T') ? 'short' : undefined }).format(new Date(value)) : '—'
const toLocalInput = (value?: string) => value ? new Date(value).toISOString().slice(0, 16) : ''
const prettyError = (error: any) => {
  const message = error?.message || 'خطایی رخ داد. دوباره تلاش کنید.'
  if (message.includes('row-level security')) return 'دسترسی لازم برای این کار را ندارید. مدیر مجموعه باید دسترسی شما را فعال کند.'
  if (message.includes('duplicate key')) return 'این مورد قبلاً ثبت شده است.'
  return message
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [profile, setProfile] = useState<Row | null>(null)
  const [section, setSection] = useState<Section>('overview')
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
  const [mobileNav, setMobileNav] = useState(false)
  const [selectedTeams, setSelectedTeams] = useState<string[]>([])
  const [drawBusy, setDrawBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [selectedRecord, setSelectedRecord] = useState<{ section: Section; row: Row } | null>(null)

  const user = session?.user ?? null
  const isSuper = profile?.role === 'super_admin'
  const canManageVenue = (venueId?: string) => !!venueId && (isSuper || memberships.some(m => m.venue_id === venueId && ['owner', 'admin', 'organizer', 'staff'].includes(m.role)))
  const canAdminVenue = (venueId?: string) => !!venueId && (isSuper || memberships.some(m => m.venue_id === venueId && ['owner', 'admin'].includes(m.role)))
  const venues = data.venues || []
  const teams = data.teams || []
  const matches = data.matches || []
  const tournaments = data.tournaments || []
  const players = data.players || []

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data: auth }) => setSession(auth.session))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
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
    const membershipRequest = currentProfile?.role === 'super_admin'
      ? supabase.from('venue_members').select('*')
      : supabase.from('venue_members').select('*').eq('user_id', currentUser.id)
    const profileRequest = currentProfile?.role === 'super_admin'
      ? supabase.from('profiles').select('id,full_name,phone,role').order('full_name')
      : supabase.from('profiles').select('id,full_name,phone,role').eq('id', currentUser.id)
    const [v, t, p, tr, ma, b, g, vm, tt, pr] = await Promise.all([
      supabase.from('venues').select('*').order('created_at', { ascending: false }),
      supabase.from('teams').select('*').order('created_at', { ascending: false }),
      supabase.from('players').select('*').order('created_at', { ascending: false }),
      supabase.from('tournaments').select('*').order('created_at', { ascending: false }),
      supabase.from('matches').select('*').order('kickoff_at', { ascending: true }),
      supabase.from('venue_bookings').select('*').order('starts_at', { ascending: true }),
      supabase.from('gallery_items').select('*').order('created_at', { ascending: false }),
      membershipRequest,
      supabase.from('tournament_teams').select('*').order('registered_at', { ascending: true }),
      profileRequest
    ])
    setData({
      venues: v.data || [], teams: t.data || [], players: p.data || [],
      tournaments: tr.data || [], matches: ma.data || [], venue_bookings: b.data || [], gallery_items: g.data || [], tournament_teams: tt.data || [], venue_members: vm.data || []
    })
    setMemberships(vm.data || [])
    setProfiles(pr.data || [])
    setLoading(false)
  }, [])

  useEffect(() => { if (user) void loadAll(user) }, [user, loadAll])

  async function submitAuth(event: FormEvent) {
    event.preventDefault()
    setMessage('')
    if (!supabase) { setMessage('اتصال سرور تنظیم نشده است.'); return }
    if (password.length < 8) { setMessage('رمز عبور باید حداقل ۸ حرف یا عدد داشته باشد.'); return }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setMessage('یک آدرس ایمیل معتبر وارد کنید.'); return }
    if (mode === 'register' && fullName.trim().length < 3) { setMessage('نام کامل را وارد کنید.'); return }
    setBusy(true)
    const normalizedPhone = phone.trim() ? normalizeAfghanPhone(phone) : null
    const result = mode === 'register'
      ? await supabase.auth.signUp({ email: email.trim().toLowerCase(), password, options: { data: { full_name: fullName.trim(), phone: normalizedPhone } } })
      : await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })
    if (result.error) {
      setBusy(false)
      setMessage(result.error.message.includes('Email not confirmed') ? 'ایمیل خود را از طریق لینک تأیید ارسال‌شده بررسی کنید.' : result.error.message)
      return
    }
    if (mode === 'register' && result.data.user && result.data.session) {
      const saved = await supabase.from('profiles').upsert({
        id: result.data.user.id, full_name: fullName.trim(), phone: normalizedPhone, role: 'user'
      }, { onConflict: 'id' })
      if (saved.error) setMessage('حساب ساخته شد، اما تکمیل مشخصات حساب نیاز به بررسی مدیر دارد.')
      else setMessage('حساب شما با موفقیت ساخته شد.')
    } else if (mode === 'register' && !result.data.session) {
      setMessage('حساب ثبت شد. لطفاً صندوق ایمیل خود را برای دریافت لینک تأیید بررسی کنید.')
    } else setMessage('با موفقیت وارد شدید.')
    setBusy(false)
  }

  const refresh = async () => { if (user) await loadAll(user) }

  const openCreate = () => {
    setEditing(null); setForm(section === 'tournaments' ? { qualifiers_per_group: 2 } : section === 'matches' ? { goal_scorers: [] } : {}); setFormError(''); setUploadFile(null); setModal(true)
  }
  const openEdit = (row: Row) => {
    setEditing(row)
    const existingScorers = Array.isArray(row.match_events) ? row.match_events.filter((event: Row) => event.type === 'goal' && event.player_id).map((event: Row) => ({ player_id: event.player_id, team_id: event.team_id, goals: Number(event.count || 1) })) : []
    const next = { ...row, ...(section === 'tournaments' ? { qualifiers_per_group: row.rules?.qualifiers_per_group ?? 2 } : {}), ...(section === 'matches' ? { goal_scorers: existingScorers } : {}) }
    if (next.kickoff_at) next.kickoff_at = toLocalInput(next.kickoff_at)
    if (next.starts_at) next.starts_at = toLocalInput(next.starts_at)
    if (next.ends_at) next.ends_at = toLocalInput(next.ends_at)
    setForm(next); setFormError(''); setUploadFile(null); setModal(true)
  }
  const setField = (key: string, value: any) => setForm(old => ({ ...old, [key]: value }))
  const addGoalScorer = () => setForm(old => ({ ...old, goal_scorers: [...(old.goal_scorers || []), { player_id: '', team_id: '', goals: 1 }] }))
  const updateGoalScorer = (index: number, key: string, value: any) => setForm(old => ({ ...old, goal_scorers: (old.goal_scorers || []).map((item: Row, i: number) => i === index ? { ...item, [key]: value, ...(key === 'player_id' ? { team_id: players.find(p => p.id === value)?.team_id || '' } : {}) } : item) }))
  const removeGoalScorer = (index: number) => setForm(old => ({ ...old, goal_scorers: (old.goal_scorers || []).filter((_: Row, i: number) => i !== index) }))

  const fields = useMemo<Field[]>(() => {
    const venueOptions = venues.map(v => ({ value: v.id, label: v.name }))
    const teamOptions = teams.map(t => ({ value: t.id, label: t.name }))
    const tournamentOptions = tournaments.map(t => ({ value: t.id, label: t.name }))
    if (section === 'venues') return [
      { key: 'name', label: 'نام مجموعه', required: true },
      { key: 'venue_type', label: 'نوع مجموعه', type: 'select', options: [{ value: 'indoor', label: 'سالن فوتسال' }, { value: 'outdoor', label: 'زمین چمن' }, { value: 'both', label: 'هر دو' }] },
      { key: 'city', label: 'شهر / منطقه', placeholder: 'اسلام‌قلعه' },
      { key: 'address', label: 'آدرس دقیق' }, { key: 'manager_name', label: 'نام مدیر مجموعه' },
      { key: 'phone', label: 'شماره تماس' }, { key: 'latitude', label: 'عرض جغرافیایی', type: 'number' },
      { key: 'longitude', label: 'طول جغرافیایی', type: 'number' }, { key: 'map_url', label: 'لینک گوگل‌مپ' },
      { key: 'description', label: 'توضیحات', type: 'textarea', wide: true }
    ]
    if (section === 'teams') return [
      { key: 'venue_id', label: 'مجموعه ورزشی', type: 'select', options: venueOptions, required: true },
      { key: 'name', label: 'نام تیم', required: true }, { key: 'short_name', label: 'نام کوتاه' },
      { key: 'manager_name', label: 'نام سرپرست' }, { key: 'contact_phone', label: 'شماره تماس' },
      { key: 'description', label: 'توضیحات تیم', type: 'textarea', wide: true },
      ...(editing && canManageVenue(editing.venue_id) ? [{ key: 'is_approved', label: 'وضعیت تأیید', type: 'select', options: [{ value: 'true', label: 'تأیید و انتشار' }, { value: 'false', label: 'در انتظار تأیید' }] }] : [])
    ]
    if (section === 'players') return [
      { key: 'team_id', label: 'تیم', type: 'select', options: teamOptions, required: true },
      { key: 'full_name', label: 'نام بازیکن', required: true },
      { key: 'shirt_number', label: 'شماره پیراهن', type: 'number' }, { key: 'position', label: 'پُست بازیکن' }
    ]
    if (section === 'tournaments') return [
      { key: 'venue_id', label: 'مجموعه برگزارکننده', type: 'select', options: venueOptions, required: true },
      { key: 'name', label: 'نام لیگ یا جام', required: true },
      { key: 'tournament_type', label: 'نوع رقابت', type: 'select', options: [{ value: 'league', label: 'لیگ' }, { value: 'cup', label: 'جام حذفی' }, { value: 'friendly', label: 'دوستانه' }, { value: 'mixed', label: 'ترکیبی' }] },
      { key: 'format', label: 'ساختار مسابقات', type: 'select', options: [{ value: 'league', label: 'لیگ دوره‌ای' }, { value: 'knockout', label: 'حذفی' }, { value: 'groups', label: 'گروهی' }, { value: 'groups_knockout', label: 'گروهی و حذفی' }] },
      { key: 'qualifiers_per_group', label: 'تعداد تیم‌های صعودکننده از هر گروه', type: 'number', placeholder: 'مثلاً ۲' },
      { key: 'starts_on', label: 'تاریخ آغاز', type: 'date' }, { key: 'ends_on', label: 'تاریخ پایان', type: 'date' },
      { key: 'status', label: 'وضعیت', type: 'select', options: [{ value: 'draft', label: 'پیش‌نویس' }, { value: 'published', label: 'منتشرشده' }, { value: 'ongoing', label: 'در جریان' }, { value: 'completed', label: 'پایان‌یافته' }] },
      { key: 'description', label: 'قوانین و توضیحات', type: 'textarea', wide: true }
    ]
    if (section === 'matches') return [
      { key: 'venue_id', label: 'مجموعه ورزشی', type: 'select', options: venueOptions, required: true },
      { key: 'tournament_id', label: 'تورنمنت (اختیاری)', type: 'select', options: [{ value: '', label: 'بدون تورنمنت' }, ...tournamentOptions] },
      { key: 'home_team_id', label: 'تیم میزبان', type: 'select', options: teamOptions, required: true },
      { key: 'away_team_id', label: 'تیم مهمان', type: 'select', options: teamOptions, required: true },
      { key: 'kickoff_at', label: 'تاریخ و ساعت', type: 'datetime-local' },
      { key: 'court_name', label: 'نام زمین / سالن' }, { key: 'round_name', label: 'مرحله / هفته' },
      { key: 'status', label: 'وضعیت', type: 'select', options: [{ value: 'scheduled', label: 'برنامه‌ریزی‌شده' }, { value: 'live', label: 'زنده' }, { value: 'completed', label: 'تمام‌شده' }, { value: 'postponed', label: 'به‌تعویق‌افتاده' }, { value: 'cancelled', label: 'لغوشده' }] },
      { key: 'home_score', label: 'گل میزبان', type: 'number' }, { key: 'away_score', label: 'گل مهمان', type: 'number' },
      { key: 'notes', label: 'یادداشت', type: 'textarea', wide: true }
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
  }, [section, venues, teams, tournaments, matches, editing, profile, memberships, profiles])

  function matchTitle(m: Row, allTeams: Row[]) {
    const home = allTeams.find(t => t.id === m.home_team_id)?.name || 'تیم میزبان'
    const away = allTeams.find(t => t.id === m.away_team_id)?.name || 'تیم مهمان'
    return home + ' - ' + away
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
      const payload: Row = { ...form }
      if (section === 'matches' && editing) {
        // تیم‌های بازی ثبت‌شده ثابت می‌مانند؛ فقط زمان و جزئیات مسابقه قابل ویرایش است.
        payload.home_team_id = editing.home_team_id
        payload.away_team_id = editing.away_team_id
      }
      if (section === 'matches') {
        const scorers = (form.goal_scorers || []).filter((item: Row) => item.player_id && Number(item.goals) > 0)
        if (payload.status === 'completed' && scorers.length) {
          const homeGoals = scorers.filter((item: Row) => item.team_id === payload.home_team_id).reduce((sum: number, item: Row) => sum + Number(item.goals), 0)
          const awayGoals = scorers.filter((item: Row) => item.team_id === payload.away_team_id).reduce((sum: number, item: Row) => sum + Number(item.goals), 0)
          if (homeGoals !== Number(payload.home_score || 0) || awayGoals !== Number(payload.away_score || 0)) throw new Error('مجموع گل‌های ثبت‌شده بازیکنان باید با نتیجه مسابقه برابر باشد.')
        }
        payload.match_events = scorers.map((item: Row) => ({ type: 'goal', player_id: item.player_id, team_id: item.team_id, count: Number(item.goals) }))
        delete payload.goal_scorers
      }
      for (const field of fields) if (field.type === 'number' && payload[field.key] !== '' && payload[field.key] !== undefined) payload[field.key] = Number(payload[field.key])
      for (const field of fields) if (field.type === 'datetime-local' && payload[field.key]) payload[field.key] = new Date(payload[field.key]).toISOString()
      if (payload.tournament_id === '') payload.tournament_id = null
      if (payload.match_id === '') payload.match_id = null
      if (section === 'venues') payload.created_by = user.id
      if (section === 'teams') {
        payload.created_by = editing?.created_by || user.id
        payload.is_approved = editing ? payload.is_approved === true || payload.is_approved === 'true' : canManageVenue(payload.venue_id)
      }
      if (section === 'matches') payload.created_by = user.id
      if (section === 'tournaments') {
        payload.created_by = user.id
        if (!payload.status) payload.status = 'draft'
        const groupFormat = payload.format === 'groups' || payload.format === 'groups_knockout'
        const qualifiers = Number(payload.qualifiers_per_group ?? 2)
        if (groupFormat && (!Number.isInteger(qualifiers) || qualifiers < 1 || qualifiers > 16)) throw new Error('تعداد تیم‌های صعودکننده باید عدد صحیح بین ۱ تا ۱۶ باشد.')
        payload.rules = { ...(payload.rules || {}), qualifiers_per_group: groupFormat ? qualifiers : null }
        delete payload.qualifiers_per_group
      }
      if (section === 'bookings') { payload.booked_by = user.id; payload.status = 'pending' }
      if (section === 'gallery') { payload.uploaded_by = user.id; payload.media_type = 'image' }
      if (section === 'players') payload.is_active = true
      if (section === 'matches' && payload.home_team_id === payload.away_team_id) throw new Error('تیم میزبان و مهمان باید متفاوت باشند.')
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
      if (section === 'venues' && saved?.id && isSuper && !editing) {
        const member = await supabase.from('venue_members').insert({ venue_id: saved.id, user_id: user.id, role: 'owner' })
        if (member.error) console.warn('venue owner membership', member.error)
      }
      if (uploadFile && saved?.id && ['venues','teams','players','gallery','tournaments'].includes(section)) {
        const venueId = section === 'venues' ? saved.id : section === 'teams' ? payload.venue_id : section === 'players' ? teams.find(t => t.id === payload.team_id)?.venue_id : payload.venue_id
        if (!venueId) throw new Error('برای بارگذاری تصویر، مجموعه ورزشی را مشخص کنید.')
        const url = await uploadMedia(uploadFile, venueId)
        const column = section === 'venues' ? 'logo_url' : section === 'teams' ? 'logo_url' : section === 'players' ? 'photo_url' : section === 'tournaments' ? 'banner_url' : 'media_url'
        const updated = await supabase.from(table).update({ [column]: url }).eq('id', saved.id)
        if (updated.error) throw updated.error
      }
      setModal(false); setUploadFile(null); setNotice('اطلاعات با موفقیت ذخیره شد.')
      await refresh()
    } catch (error: any) { setFormError(prettyError(error)) }
    finally { setBusy(false) }
  }

  async function removeRecord(row: Row) {
    if (!supabase) return
    if (!confirm('آیا از حذف این مورد مطمئن هستید؟')) return
    const table = tableFor[section]
    if (!table) return
    const { error } = await supabase.from(table).delete().eq('id', row.id)
    if (error) setNotice(prettyError(error))
    else { setNotice('مورد حذف شد.'); await refresh() }
  }

  async function registerTournamentTeams(tournament: Row) {
    if (!supabase || !selectedTeams.length) { setNotice('ابتدا تیم‌ها را انتخاب کنید.'); return }
    setDrawBusy(tournament.id)
    const rows = selectedTeams.map((team_id, index) => ({ tournament_id: tournament.id, team_id, seed_number: index + 1, group_name: tournament.format === 'groups' || tournament.format === 'groups_knockout' ? (index % 2 === 0 ? 'A' : 'B') : null }))
    const { error } = await supabase.from('tournament_teams').upsert(rows, { onConflict: 'tournament_id,team_id', ignoreDuplicates: true })
    if (error) setNotice(prettyError(error))
    else { setNotice('تیم‌ها به تورنمنت افزوده شدند.'); await refresh() }
    setDrawBusy(null)
  }

  async function makeDraw(tournament: Row, manual = false) {
    if (!supabase) return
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
      await supabase.from('tournaments').update({ status: 'ongoing' }).eq('id', tournament.id)
      setNotice(manual ? 'قرعه‌کشی انجام شد و همه بازی‌ها به‌صورت خودکار ثبت شدند.' : 'قرعه‌کشی خودکار انجام شد و همه مسابقه‌ها ساخته و ثبت شدند.')
      await refresh()
    } catch (error: any) { setNotice(prettyError(error)) }
    finally { setDrawBusy(null) }
  }

  const getTopScorers = (tournamentId: string) => {
    const totals: Record<string, number> = {}
    matches.filter(m => m.tournament_id === tournamentId && m.status === 'completed').forEach(match => {
      ;(Array.isArray(match.match_events) ? match.match_events : []).filter((event: Row) => event.type === 'goal' && event.player_id).forEach((event: Row) => { totals[event.player_id] = (totals[event.player_id] || 0) + Number(event.count || 1) })
    })
    return Object.entries(totals).map(([playerId, goals]) => ({ player: players.find(p => p.id === playerId), goals })).filter(item => item.player).sort((a, b) => b.goals - a.goals).slice(0, 10)
  }
  const currentRows = (data[tableFor[section] || ''] || []).filter(row => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return Object.values(row).some(value => String(value ?? '').toLowerCase().includes(q))
  })
  const allowedCreate = section === 'venues' ? isSuper
    : section === 'teams' ? venues.length > 0
    : section === 'players' ? teams.some(t => canManageVenue(t.venue_id))
    : section === 'tournaments' || section === 'matches' ? venues.some(v => canManageVenue(v.id))
    : section === 'bookings' ? !!user
    : section === 'gallery' ? venues.some(v => canManageVenue(v.id))
    : section === 'members' ? isSuper
    : false

  function openSection(next: Section) { setSection(next); setSelectedRecord(null); setSearch(''); setMobileNav(false); setNotice('') }

  if (!session) return <main className="auth-layout">
    <section className="visual-panel">
      <div className="visual-brand"><div className="auth-logo-orbit"><img src="/iq-sport-icon.svg" alt="نشان IQ SPORT" /></div><div><b>IQ SPORT</b><span>ISLAM QALA</span></div></div>
      <div className="visual-copy"><span className="eyebrow">سامانه هوشمند ورزش</span><h1>بازی‌ها را<br /><em>حرفه‌ای مدیریت کن.</em></h1><p>از برنامه مسابقات تا جدول لیگ و آمار تیم‌ها؛ همه‌چیز در یک جایگاه.</p></div>
      <div className="visual-foot"><ShieldCheck size={17} /> دسترسی امن و جداگانه برای هر حساب</div>
    </section>
    <section className="form-panel"><div className="form-wrap">
      <div className="mobile-brand"><div className="auth-logo-orbit small"><img src="/iq-sport-icon.svg" alt="نشان IQ SPORT" /></div><b>IQ SPORT</b></div>
      <span className="eyebrow">به خانواده فوتبال اسلام‌قلعه بپیوندید</span>
      <h2>{mode === 'login' ? 'خوش آمدید' : 'ساخت حساب جدید'}</h2>
      <p className="form-sub">{mode === 'login' ? 'برای ادامه، وارد حساب خود شوید.' : 'اطلاعات خود را برای ایجاد حساب وارد کنید.'}</p>
      <div className="mode-switch"><button className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setMessage('') }}>ورود</button><button className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setMessage('') }}>ثبت‌نام</button></div>
      <form onSubmit={submitAuth}>
        {mode === 'register' && <label>نام و نام خانوادگی<div className="input-wrap"><UserRound size={18} /><input value={fullName} onChange={e => setFullName(e.target.value)} placeholder="نام کامل" required /></div></label>}
        <label>آدرس ایمیل<div className="input-wrap"><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="example@gmail.com" autoComplete="email" required /></div></label>
        {mode === 'register' && <label>شماره تماس (اختیاری)<div className="input-wrap"><Phone size={18} /><span className="country-code">+93</span><input value={phone} onChange={e => setPhone(e.target.value)} placeholder="791 884 210" inputMode="tel" /></div></label>}
        <label>رمز عبور<div className="input-wrap"><ShieldCheck size={18} /><input type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="حداقل ۸ حرف یا عدد" required minLength={8} /><button type="button" className="show-password" onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'پنهان' : 'نمایش'}</button></div></label>
        {message && <div className="message" role="status">{message}</div>}
        <button className="submit" disabled={busy}>{busy ? 'لطفاً صبر کنید...' : mode === 'login' ? 'ورود به سامانه' : 'ایجاد حساب'}<ArrowLeft size={18} /></button>
      </form>
      <p className="security-note"><ShieldCheck size={16} /> اطلاعات هر حساب با دسترسی‌های امن نگهداری می‌شود.</p>
      <p className="sms-note">ورود و ثبت‌نام با ایمیل و رمز عبور انجام می‌شود؛ شماره تماس اختیاری است.</p>
    </div></section>
  </main>

  const sideNav: Section[] = ['overview','venues','teams','players','matches','tournaments','bookings','gallery', ...(isSuper ? ['members' as Section] : []), 'settings']
  const count = (key: string) => (data[key] || []).length
  const venueName = (id: string) => venues.find(v => v.id === id)?.name || 'مجموعه'
  const profileName = (id: string) => profiles.find(p => p.id === id)?.full_name || 'کاربر'
  const teamName = (id: string) => teams.find(t => t.id === id)?.name || 'تیم'
  const statusLabel: Record<string,string> = { scheduled:'برنامه‌ریزی‌شده', live:'زنده', completed:'پایان‌یافته', postponed:'به‌تعویق', cancelled:'لغوشده', draft:'پیش‌نویس', published:'منتشرشده', ongoing:'در جریان', pending:'در انتظار', confirmed:'تأییدشده' }

  const renderRecord = (row: Row): ReactNode => {
    if (section === 'venues') return <><div className="record-main"><div className="record-logo">{row.logo_url ? <img src={row.logo_url} /> : <Building2 />}</div><div><b>{row.name}</b><span><MapPin size={13} /> {row.address || row.city || 'اسلام‌قلعه'} · {row.venue_type === 'outdoor' ? 'زمین چمن' : row.venue_type === 'both' ? 'سالن و چمن' : 'سالن فوتسال'} · {row.manager_name || 'بدون مدیر'}</span>{row.map_url && <a className="text-link" href={row.map_url} target="_blank" rel="noreferrer">مشاهده موقعیت روی نقشه</a>}</div></div><span className="record-meta">{row.phone || 'بدون شماره'}</span></>
    if (section === 'teams') return <><div className="record-main"><div className="record-logo">{row.logo_url ? <img src={row.logo_url} /> : <ShieldCheck />}</div><div><b>{row.name}</b><span>{venueName(row.venue_id)} · {row.manager_name || 'بدون سرپرست'}</span></div></div><span className={'pill ' + (row.is_approved ? 'good' : 'wait')}>{row.is_approved ? 'تأییدشده' : 'در انتظار تأیید'}</span></>
    if (section === 'players') return <><div className="record-main"><div className="record-logo">{row.photo_url ? <img src={row.photo_url} /> : <UserRound />}</div><div><b>{row.full_name}</b><span>{teamName(row.team_id)} · {row.position || 'بازیکن'} </span></div></div><span className="number-chip">#{row.shirt_number ?? '—'}</span></>
    if (section === 'matches') return <div className="match-record"><div className="match-team"><b>{teamName(row.home_team_id)}</b><span>میزبان</span></div><div className="score">{row.status === 'completed' || row.status === 'live' ? `${row.home_score ?? 0} : ${row.away_score ?? 0}` : 'VS'}</div><div className="match-team"><b>{teamName(row.away_team_id)}</b><span>مهمان</span></div><div className="match-info"><span><CalendarDays size={13}/>{faDate(row.kickoff_at)}</span><span className={'pill ' + (row.status === 'live' ? 'live' : '')}>{statusLabel[row.status] || row.status}</span><small>{venueName(row.venue_id)}</small></div></div>
    if (section === 'tournaments') return <><div className="record-main"><div className="record-logo trophy"><Trophy /></div><div><b>{row.name}</b><span>{venueName(row.venue_id)} · {row.tournament_type === 'cup' ? 'جام' : row.tournament_type === 'league' ? 'لیگ' : 'رقابت'}</span></div></div><span className="pill">{statusLabel[row.status] || row.status}</span></>
    if (section === 'members') return <><div className="record-main"><div className="record-logo"><Users/></div><div><b>{profileName(row.user_id)}</b><span>{venueName(row.venue_id)} · {row.role === 'owner' ? 'مالک مجموعه' : row.role === 'admin' ? 'مدیر مجموعه' : row.role === 'organizer' ? 'مسئول تورنمنت' : 'کارمند'}</span></div></div><span className="pill good">فعال</span></>
    if (section === 'bookings') return <><div className="record-main"><div className="record-logo"><CalendarCheck /></div><div><b>{row.title || row.court_name}</b><span>{venueName(row.venue_id)} · {row.court_name}</span></div></div><span className="record-meta">{faDate(row.starts_at)} تا {faDate(row.ends_at)}</span></>
    return <><div className="record-main"><div className="record-logo">{row.media_url ? <img src={row.media_url} /> : <Camera />}</div><div><b>{row.caption || 'تصویر مسابقه'}</b><span>{venueName(row.venue_id)} · {row.match_id ? 'تصویر مسابقه' : 'گالری مجموعه'}</span></div></div>{row.media_url && <a href={row.media_url} target="_blank" rel="noreferrer" className="text-link">نمایش تصویر</a>}</>
  }

  const sectionSubtitle: Record<Section,string> = {
    overview:'نمای کلی فعالیت‌های ورزشی اسلام‌قلعه',
    venues:'سالن‌های فوتسال و زمین‌های چمن را مدیریت کنید.',
    teams:'تیم‌ها، نشان رسمی و وضعیت تأیید آن‌ها.',
    players:'فهرست بازیکنان، شماره پیراهن و پُست بازی.',
    matches:'برنامه مسابقات، زمان برگزاری و ثبت نتیجه.',
    tournaments:'ساخت لیگ و جام، ثبت تیم‌ها و قرعه‌کشی.',
    bookings:'رزرو و مدیریت ساعت‌های استفاده از زمین.',
    gallery:'تصاویر مسابقات و مجموعه‌های ورزشی.', members:'مدیران و مسئولان هر مجموعه و سطح دسترسی آن‌ها.', settings:'تنظیمات سامانه و راه‌های ارتباط با پشتیبانی.'
  }

  return <main className={dark ? 'dashboard dark' : 'dashboard'}>
    <aside className={'sidebar ' + (mobileNav ? 'open' : '')}>
      <div className="side-brand"><div className="side-logo"><img src="/iq-sport-icon.svg" alt="IQ SPORT"/></div><div><b>IQ SPORT</b><small>ISLAM QALA</small></div><button className="close-nav" onClick={() => setMobileNav(false)}><X/></button></div>
      <div className="side-caption">مدیریت سامانه</div>
      <nav>{sideNav.map(key => { const Icon = icons[key]; return <button key={key} className={section === key ? 'nav-item active' : 'nav-item'} onClick={() => openSection(key)}><Icon size={19}/><span>{labels[key]}</span>{key === 'teams' && <small>{count('teams')}</small>}</button> })}</nav>
      <div className="side-bottom"><div className="user-mini"><div className="avatar">{(profile?.full_name || 'ک').slice(0,1)}</div><div><b>{profile?.full_name || 'کاربر'}</b><small>{isSuper ? 'مدیر کل سامانه' : 'حساب کاربری'}</small></div></div><button className="side-logout" onClick={() => supabase?.auth.signOut()}><LogOut size={17}/> خروج از حساب</button></div>
    </aside>
    {mobileNav && <button className="nav-scrim" onClick={() => setMobileNav(false)} aria-label="بستن فهرست"/>}
    <section className="main-area">
      <header className="dash-topbar"><button className="menu-btn" onClick={() => setMobileNav(true)}><Menu/></button><div className="crumb"><span>IQ SPORT</span><b>/</b>{labels[section]}</div><div className="top-actions"><button className="icon-btn" title="تازه‌سازی" onClick={refresh}><RefreshCw size={18}/></button><button className="icon-btn" title="تغییر حالت" onClick={() => setDark(!dark)}>{dark ? <Sun size={18}/> : <Moon size={18}/>}</button><div className="top-avatar">{(profile?.full_name || 'ک').slice(0,1)}</div></div></header>
      <div className="page-content">
        {notice && <div className="toast-note"><Check size={16}/>{notice}<button onClick={() => setNotice('')}><X size={15}/></button></div>}
        <div className="page-heading"><div><span className="eyebrow">سامانه هوشمند فوتبال اسلام‌قلعه</span><h1>{selectedRecord ? 'جزئیات ' + labels[selectedRecord.section] : labels[section]}</h1><p>{selectedRecord ? 'برای مشاهده اطلاعات کامل و ارتباط با بخش‌های مرتبط، کارت‌ها را لمس کنید.' : sectionSubtitle[section]}</p></div>{!selectedRecord && section !== 'overview' && allowedCreate && <button className="primary-btn" onClick={openCreate}><Plus size={18}/> ثبت مورد جدید</button>}</div>

        {selectedRecord ? <div className="detail-view"><div className="detail-toolbar"><button className="outline-btn" onClick={()=>setSelectedRecord(null)}><ArrowLeft size={16}/> بازگشت به فهرست</button><span>{labels[selectedRecord.section]}</span></div><div className="panel detail-hero">{selectedRecord.section==='players' ? <><div className="detail-avatar">{selectedRecord.row.photo_url ? <img src={selectedRecord.row.photo_url}/> : <UserRound/>}</div><div><h2>{selectedRecord.row.full_name}</h2><p>{teamName(selectedRecord.row.team_id)} · {selectedRecord.row.position || 'بازیکن'}</p><b>{matches.reduce((sum,m)=>sum+(Array.isArray(m.match_events)?m.match_events.filter((e:Row)=>e.type==='goal'&&e.player_id===selectedRecord.row.id).reduce((n:number,e:Row)=>n+Number(e.count||1),0):0),0)} گل ثبت‌شده</b></div></> : selectedRecord.section==='teams' ? <><div className="detail-avatar">{selectedRecord.row.logo_url ? <img src={selectedRecord.row.logo_url}/> : <ShieldCheck/>}</div><div><h2>{selectedRecord.row.name}</h2><p>{venueName(selectedRecord.row.venue_id)} · {selectedRecord.row.manager_name || 'بدون سرپرست'}</p><b>{players.filter(p=>p.team_id===selectedRecord.row.id).length} بازیکن</b></div></> : selectedRecord.section==='matches' ? <div className="detail-match"><h2>{teamName(selectedRecord.row.home_team_id)} <span>{selectedRecord.row.home_score ?? '—'} : {selectedRecord.row.away_score ?? '—'}</span> {teamName(selectedRecord.row.away_team_id)}</h2><p>{faDate(selectedRecord.row.kickoff_at)} · {selectedRecord.row.round_name || 'مسابقه'}</p></div> : selectedRecord.section==='tournaments' ? <div><h2>{selectedRecord.row.name}</h2><p>{venueName(selectedRecord.row.venue_id)} · {selectedRecord.row.description || 'جزئیات تورنمنت'}</p><b>{(data.tournament_teams||[]).filter(e=>e.tournament_id===selectedRecord.row.id).length} تیم شرکت‌کننده</b></div> : <div><h2>{selectedRecord.row.name || selectedRecord.row.title || selectedRecord.row.caption || selectedRecord.row.full_name || 'جزئیات'}</h2><p>{selectedRecord.row.description || selectedRecord.row.address || selectedRecord.row.notes || ''}</p></div>}</div>{selectedRecord.section==='players' && <div className="panel"><div className="panel-head"><h3>مسابقات بازیکن</h3><Medal size={18}/></div>{matches.filter(m=>Array.isArray(m.match_events)&&m.match_events.some((e:Row)=>e.player_id===selectedRecord.row.id)).map(m=><button className="detail-list-row" key={m.id} onClick={()=>setSelectedRecord({section:'matches',row:m})}><span>{teamName(m.home_team_id)} - {teamName(m.away_team_id)}</span><b>{m.match_events.filter((e:Row)=>e.player_id===selectedRecord.row.id).reduce((n:number,e:Row)=>n+Number(e.count||1),0)} گل</b></button>)}</div>}{selectedRecord.section==='teams' && <div className="panel"><div className="panel-head"><h3>بازیکنان تیم</h3><Users size={18}/></div>{players.filter(p=>p.team_id===selectedRecord.row.id).map(p=><button className="detail-list-row" key={p.id} onClick={()=>setSelectedRecord({section:'players',row:p})}><span>{p.photo_url ? <img src={p.photo_url}/> : <UserRound/>}{p.full_name}</span><b>#{p.shirt_number ?? '—'}</b></button>)}</div>}{selectedRecord.section==='tournaments' && <><div className="panel"><div className="panel-head"><h3>گلزنان برتر</h3><Medal size={18}/></div>{getTopScorers(selectedRecord.row.id).map((item,index)=><button className="detail-list-row" key={item.player.id} onClick={()=>setSelectedRecord({section:'players',row:item.player})}><span>{item.player.photo_url ? <img src={item.player.photo_url}/> : <UserRound/>}{index+1}. {item.player.full_name}</span><b>{item.goals} گل</b></button>)}</div><div className="panel"><div className="panel-head"><h3>مسابقات تورنمنت</h3><Volleyball size={18}/></div>{matches.filter(m=>m.tournament_id===selectedRecord.row.id).map(m=><button className="detail-list-row" key={m.id} onClick={()=>setSelectedRecord({section:'matches',row:m})}><span>{teamName(m.home_team_id)} - {teamName(m.away_team_id)}</span><b>{m.status==='completed'?`${m.home_score} : ${m.away_score}`:faDate(m.kickoff_at)}</b></button>)}</div></>}{selectedRecord.section==='matches' && <div className="panel"><div className="panel-head"><h3>گلزنان این مسابقه</h3><Medal size={18}/></div>{(Array.isArray(selectedRecord.row.match_events)?selectedRecord.row.match_events:[]).filter((e:Row)=>e.type==='goal').map((event:Row,index:number)=>{const p=players.find(p=>p.id===event.player_id);const team=teams.find(t=>t.id===event.team_id);return <button className="detail-list-row" key={index} onClick={()=>p&&setSelectedRecord({section:'players',row:p})}><span>{p?.photo_url ? <img src={p.photo_url}/> : <UserRound/>}{p?.full_name || 'بازیکن'} · {team?.name || 'تیم'}</span><b>{event.count || 1} گل</b></button>})}</div>}</div> : section === 'settings' ? <div className="settings-grid"><article className="settings-card"><div className="settings-icon"><MessageCircle size={25}/></div><div><h3>ارتباط با سازنده</h3><p>برای پشتیبانی، پیشنهادها و گزارش مشکلات مستقیماً در واتساپ پیام بفرستید.</p><b className="settings-phone" dir="ltr">0791884210</b><a className="whatsapp-link" href="https://wa.me/93791884210" target="_blank" rel="noreferrer">گفت‌وگو در واتساپ <ExternalLink size={16}/></a></div></article><article className="settings-card"><div className="settings-icon"><ShieldCheck size={25}/></div><div><h3>امنیت حساب</h3><p>ورود و ثبت‌نام با ایمیل و رمز عبور انجام می‌شود. شماره تماس در زمان ثبت‌نام اختیاری است.</p></div></article></div> : section === 'overview' ? <>
          <div className="welcome-banner"><div><span>خوش آمدید، {profile?.full_name || 'ورزش‌دوست'}</span><h2>فوتبال اسلام‌قلعه،<br/><em>یک‌جا و هوشمند</em></h2><p>مسابقات، مجموعه‌ها و رقابت‌های ورزشی را از یک مرکز مدیریت کنید.</p></div><div className="banner-ball"><Volleyball size={96}/></div></div>
          <div className="stat-grid">
            <button className="stat-card clickable-card" onClick={()=>openSection('venues')}><div className="stat-icon gold"><Building2/></div><span>مجموعه‌های ورزشی</span><b>{count('venues')}</b><small>سالن و زمین چمن</small></button>
            <button className="stat-card clickable-card" onClick={()=>openSection('teams')}><div className="stat-icon blue"><ShieldCheck/></div><span>تیم‌های ثبت‌شده</span><b>{count('teams')}</b><small>{teams.filter(t=>t.is_approved).length} تیم تأییدشده</small></button>
            <button className="stat-card clickable-card" onClick={()=>openSection('players')}><div className="stat-icon purple"><Users/></div><span>بازیکنان</span><b>{count('players')}</b><small>در تیم‌های ثبت‌شده</small></button>
            <button className="stat-card clickable-card" onClick={()=>openSection('tournaments')}><div className="stat-icon green"><Trophy/></div><span>لیگ‌ها و جام‌ها</span><b>{count('tournaments')}</b><small>رقابت‌های ورزشی</small></button>
          </div>
          <div className="overview-columns"><div className="panel"><div className="panel-head"><div><h3>مسابقات پیش‌رو</h3><p>برنامه بازی‌های ثبت‌شده</p></div><button className="text-link" onClick={() => openSection('matches')}>همه مسابقات</button></div>
            {matches.filter(m=>m.status==='scheduled'||m.status==='live').slice(0,5).map(m=><button className="upcoming-row clickable-card" key={m.id} onClick={()=>setSelectedRecord({section:'matches',row:m})}><div><b>{teamName(m.home_team_id)}</b><small>میزبان</small></div><strong>VS</strong><div><b>{teamName(m.away_team_id)}</b><small>مهمان</small></div><span>{faDate(m.kickoff_at)}</span></button>)}
            {!matches.length && <div className="empty-state"><Volleyball/><b>هنوز مسابقه‌ای ثبت نشده است</b><span>با ثبت مسابقه، برنامه بازی‌ها اینجا نمایش داده می‌شود.</span></div>}
          </div><div className="panel"><div className="panel-head"><div><h3>لیگ‌ها و جام‌ها</h3><p>رقابت‌های فعال و منتشرشده</p></div><button className="text-link" onClick={() => openSection('tournaments')}>مشاهده همه</button></div>
            {tournaments.slice(0,5).map(t=><button className="simple-row clickable-card" key={t.id} onClick={()=>setSelectedRecord({section:'tournaments',row:t})}><div className="record-logo trophy"><Trophy/></div><div><b>{t.name}</b><small>{venueName(t.venue_id)}</small></div><span className="pill">{statusLabel[t.status] || t.status}</span></button>)}
            {!tournaments.length && <div className="empty-state"><Trophy/><b>تورنمنتی موجود نیست</b><span>لیگ یا جام جدید ایجاد کنید.</span></div>}
          </div></div>
          <div className="quick-links">{(['venues','teams','matches','tournaments'] as Section[]).map(key=>{const Icon=icons[key];return <button key={key} onClick={()=>openSection(key)}><Icon/><span>{labels[key]}</span><ArrowLeft size={16}/></button>})}</div>
        </> : <>
          <div className="toolbar"><div className="search-box"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="جستجو در این بخش..."/></div><span className="result-count">{currentRows.length} مورد</span></div>
          {section === 'tournaments' && tournaments.some(t => (data.tournament_teams || []).some((entry: Row) => entry.tournament_id === t.id)) && <div className="standings-grid">{tournaments.filter(t => (data.tournament_teams || []).some((entry: Row) => entry.tournament_id === t.id)).map(t => <div className="panel standings-panel" key={t.id}><div className="panel-head"><div><h3>جدول امتیازات · {t.name}</h3><p>بر پایه نتایج مسابقات پایان‌یافته</p></div><Medal size={19}/></div><div className="table-scroll"><table className="standings-table"><thead><tr><th>تیم</th><th>ب</th><th>و</th><th>م</th><th>ش</th><th>تفاضل</th><th>امتیاز</th></tr></thead><tbody>{getStandings(t.id).map((row, index) => <tr key={row.id} className="clickable-row" onClick={()=>{const team=teams.find(t=>t.id===row.id);if(team)setSelectedRecord({section:'teams',row:team})}}><td><div className="standings-team-cell">{row.logo_url ? <img src={row.logo_url} alt={row.name+' logo'}/> : <span className="standings-logo-fallback"><ShieldCheck size={18}/></span>}<div><b>{index + 1}. {row.name}</b><small>{row.group !== '—' ? 'گروه ' + row.group : ''}</small></div></div></td><td>{row.played}</td><td>{row.won}</td><td>{row.drawn}</td><td>{row.lost}</td><td>{row.difference}</td><td className="points">{row.points}</td></tr>)}</tbody></table></div></div>)}</div>}
          {section === 'tournaments' && tournaments.filter(t => getTopScorers(t.id).length > 0).map(t => <div className="panel top-scorers-panel" key={'scorers-'+t.id}><div className="panel-head"><div><h3>گلزنان برتر · {t.name}</h3><p>بر اساس گل‌های ثبت‌شده در مسابقات پایان‌یافته</p></div><Medal size={19}/></div><div className="top-scorers-list">{getTopScorers(t.id).map((item,index) => { const team=teams.find(team=>team.id===item.player.team_id); return <button type="button" className="top-scorer-row" key={item.player.id} onClick={()=>setSelectedRecord({section:'players',row:item.player})}><span className="scorer-rank">{index+1}</span><span className="scorer-avatar">{item.player.photo_url ? <img src={item.player.photo_url}/> : <UserRound/>}</span><span className="scorer-info"><b>{item.player.full_name}</b><small>{team?.name || 'بدون تیم'}</small></span><span className="scorer-team-logo">{team?.logo_url ? <img src={team.logo_url}/> : <ShieldCheck/>}</span><strong>{item.goals} گل</strong></button>})}</div></div>)}
          {section === 'tournaments' && tournaments.length > 0 && <div className="tournament-tools panel"><div><b>ثبت تیم‌ها و قرعه‌کشی</b><p>ابتدا تیم‌های شرکت‌کننده را انتخاب کنید؛ سپس قرعه‌کشی و برنامه بازی‌ها را بسازید.</p></div><div className="team-picker">{teams.filter(t=>t.is_approved || canManageVenue(t.venue_id)).map(t=><label key={t.id}><input type="checkbox" checked={selectedTeams.includes(t.id)} onChange={e=>setSelectedTeams(old=>e.target.checked?[...old,t.id]:old.filter(id=>id!==t.id))}/>{t.name}</label>)}</div>{tournaments.map(t=><div className="draw-actions" key={t.id}><b>{t.name}</b><button className="outline-btn" disabled={drawBusy===t.id} onClick={()=>registerTournamentTeams(t)}><Users size={16}/> ثبت تیم‌های انتخاب‌شده</button><button className="outline-btn" disabled={drawBusy===t.id} onClick={()=>makeDraw(t,false)}><Shuffle size={16}/> قرعه‌کشی خودکار</button><button className="outline-btn" disabled={drawBusy===t.id} onClick={()=>makeDraw(t,true)}><ListOrdered size={16}/> قرعه‌کشی دستی</button></div>)}</div>}
          {loading ? <div className="loading-state"><RefreshCw className="spin"/> در حال دریافت اطلاعات...</div> : currentRows.length ? <div className="records-list">{currentRows.map(row=><article className="record-card clickable-card" key={row.id} onClick={()=>setSelectedRecord({section,row})}><div className="record-content">{renderRecord(row)}</div><div className="record-actions">{(section === 'bookings' ? row.booked_by === user?.id || canManageVenue(row.venue_id) : section === 'teams' && !row.is_approved ? row.created_by === user?.id || canManageVenue(row.venue_id) : section === 'gallery' ? canManageVenue(row.venue_id) : section === 'players' ? canManageVenue(teams.find(t=>t.id===row.team_id)?.venue_id) : section === 'venues' ? canAdminVenue(row.id) : section === 'members' ? canAdminVenue(row.venue_id) : canManageVenue(row.venue_id)) && <><button title="ویرایش" onClick={e=>{e.stopPropagation();openEdit(row)}}><Pencil size={16}/></button><button title="حذف" onClick={e=>{e.stopPropagation();removeRecord(row)}}><Trash2 size={16}/></button></>}</div></article>)}</div> : <div className="empty-state large-empty"><div className="empty-icon">{(() => {const Icon=icons[section];return <Icon/>})()}</div><b>هنوز اطلاعاتی ثبت نشده است</b><span>با افزودن مورد جدید، اطلاعات این بخش در سامانه نمایش داده می‌شود.</span>{allowedCreate && <button className="primary-btn" onClick={openCreate}><Plus size={17}/> ثبت اولین مورد</button>}</div>}
        </>}
      </div>
    </section>

    {modal && <div className="modal-backdrop" onClick={e=>{if(e.target===e.currentTarget)setModal(false)}}><form className="edit-modal" onSubmit={saveForm}>
      <div className="modal-head"><div><span className="eyebrow">مدیریت اطلاعات</span><h2>{editing ? 'ویرایش' : 'ثبت'} {labels[section]}</h2></div><button type="button" className="icon-btn" onClick={()=>setModal(false)}><X/></button></div>
      <div className="form-grid">{section==='matches'&&editing&&<div className="match-teams-locked wide"><b>تیم‌های این مسابقه ثابت هستند</b><div><span>{teams.find(t=>t.id===editing.home_team_id)?.logo_url?<img src={teams.find(t=>t.id===editing.home_team_id)?.logo_url}/>:<ShieldCheck size={20}/>} {teamName(editing.home_team_id)}</span><strong>VS</strong><span>{teams.find(t=>t.id===editing.away_team_id)?.logo_url?<img src={teams.find(t=>t.id===editing.away_team_id)?.logo_url}/>:<ShieldCheck size={20}/>} {teamName(editing.away_team_id)}</span></div><small>برای جلوگیری از به‌هم‌خوردن قرعه‌کشی، انتخاب تیم‌ها در ویرایش مسابقه غیرفعال است.</small></div>}{fields.filter(field=>(field.key!=='qualifiers_per_group'||!form.format||form.format==='groups'||form.format==='groups_knockout')&&!(section==='matches'&&editing&&['home_team_id','away_team_id'].includes(field.key))).map(field=><label key={field.key} className={field.wide?'wide':''}>{field.label}{field.type==='textarea' ? <textarea value={form[field.key] ?? ''} onChange={e=>setField(field.key,e.target.value)} placeholder={field.placeholder || ''}/> : field.type==='select' ? <select required={field.required} value={form[field.key] ?? ''} onChange={e=>setField(field.key,e.target.value)}><option value="">انتخاب کنید</option>{field.options?.map(o=><option value={o.value} key={o.value}>{o.label}</option>)}</select> : <input required={field.required} type={field.type || 'text'} value={form[field.key] ?? ''} onChange={e=>setField(field.key,e.target.value)} placeholder={field.placeholder || ''}/>}</label>)}
        {['venues','teams','players','gallery','tournaments'].includes(section) && <label className="wide upload-field"><span>تصویر / لوگو</span><div><ImagePlus/><input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setUploadFile(e.target.files?.[0] || null)}/></div>{uploadFile && <small>{uploadFile.name}</small>}</label>}
      </div>
      {section==='matches' && <div className="goal-scorer-editor wide"><div className="goal-scorer-head"><b>ثبت گلزنان مسابقه</b><button type="button" className="outline-btn" onClick={addGoalScorer}><Plus size={15}/> افزودن گلزن</button></div><p className="form-hint">برای هر بازیکن، تعداد گل‌های زده‌شده را ثبت کنید. در مسابقه پایان‌یافته، مجموع گل‌ها باید با نتیجه برابر باشد.</p>{(form.goal_scorers || []).map((item: Row, index: number) => <div className="goal-scorer-row" key={index}><select value={item.player_id || ''} onChange={e=>updateGoalScorer(index,'player_id',e.target.value)}><option value="">انتخاب بازیکن</option>{players.filter(p=>[form.home_team_id,form.away_team_id].includes(p.team_id)).map(p=><option key={p.id} value={p.id}>{p.full_name} · {teamName(p.team_id)}</option>)}</select><input aria-label="تعداد گل" type="number" min="1" value={item.goals ?? 1} onChange={e=>updateGoalScorer(index,'goals',e.target.value)}/><button type="button" className="icon-btn" onClick={()=>removeGoalScorer(index)} title="حذف گلزن"><Trash2 size={15}/></button></div>)}</div>}
      {section==='teams' && !editing && <p className="form-hint">تیم‌های ثبت‌شده توسط کاربران عادی تا زمان تأیید مدیر مجموعه منتشر نمی‌شوند.</p>}
      {formError && <div className="message">{formError}</div>}
      <div className="modal-actions"><button type="button" className="outline-btn" onClick={()=>setModal(false)}>انصراف</button><button className="primary-btn" disabled={busy}>{busy?'در حال ذخیره...':'ذخیره اطلاعات'}<Check size={17}/></button></div>
    </form></div>}
  </main>
}
