import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate, useParams, useLocation } from 'react-router-dom'
import { ArrowLeft, Save, Loader2, TriangleAlert, ClipboardList } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import type { ListTrainer } from '@/lib/types'
import { fmtDMY, fmtDMYHM, fmtInt, initials, kadAktivan, nazivPlatforme, prePre } from '@/lib/format'
import { SubBadge } from '@/components/SubBadge'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import TrenerDosije from '@/pages/TrenerDosije'
import { ObrisiTrenera } from '@/components/ObrisiTrenera'

type TrainerRow = {
  id: string
  city: string | null
  hourly_rate: number | null
  invite_code: string | null
  bio: string | null
  studio_name: string | null
  years_experience: number | null
  instagram_handle: string | null
  bank_recipient: string | null
  bank_account: string | null
  bank_name: string | null
  bank_model: string | null
  bank_reference: string | null
  bank_purpose: string | null
  show_attendees_to_athletes: boolean
  cancel_cutoff_hours: number
  public_slug: string | null
  headline: string | null
  avatar_url: string | null
  public_enabled: boolean
  specialties: string[] | null
  created_at: string
}

type ProfileRow = { id: string; full_name: string | null; phone: string | null }

type Form = {
  full_name: string
  phone: string
  city: string
  avatar_url: string
  headline: string
  bio: string
  studio_name: string
  specialties: string
  years_experience: string
  instagram_handle: string
  hourly_rate: string
  public_enabled: boolean
  public_slug: string
  show_attendees_to_athletes: boolean
  cancel_cutoff_hours: string
  invite_code: string
  bank_recipient: string
  bank_account: string
  bank_name: string
  bank_model: string
  bank_reference: string
  bank_purpose: string
}

const s = (v: unknown): string => (v == null ? '' : String(v))

function initForm(t: TrainerRow, p: ProfileRow | null): Form {
  return {
    full_name: s(p?.full_name),
    phone: s(p?.phone),
    city: s(t.city),
    avatar_url: s(t.avatar_url),
    headline: s(t.headline),
    bio: s(t.bio),
    studio_name: s(t.studio_name),
    specialties: Array.isArray(t.specialties) ? t.specialties.join(', ') : '',
    years_experience: s(t.years_experience),
    instagram_handle: s(t.instagram_handle),
    hourly_rate: s(t.hourly_rate),
    public_enabled: !!t.public_enabled,
    public_slug: s(t.public_slug),
    show_attendees_to_athletes: !!t.show_attendees_to_athletes,
    cancel_cutoff_hours: s(t.cancel_cutoff_hours),
    invite_code: s(t.invite_code),
    bank_recipient: s(t.bank_recipient),
    bank_account: s(t.bank_account),
    bank_name: s(t.bank_name),
    bank_model: s(t.bank_model),
    bank_reference: s(t.bank_reference),
    bank_purpose: s(t.bank_purpose),
  }
}

// Prazan input -> null (tekst). Trim.
const textOrNull = (v: string): string | null => {
  const t = v.trim()
  return t === '' ? null : t
}
// Prazno -> null; inace broj (decimalni, zarez ili tacka); nevalidno -> null.
const numOrNull = (v: string): number | null => {
  const t = v.trim()
  if (t === '') return null
  const n = Number(t.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}
// Prazno -> null; inace ceo broj; nevalidno -> null.
const intOrNull = (v: string): number | null => {
  const t = v.trim()
  if (t === '') return null
  const n = parseInt(t, 10)
  return Number.isFinite(n) ? n : null
}
// NOT NULL kolona -> prazno/nevalidno -> 0.
const intOrZero = (v: string): number => {
  const t = v.trim()
  if (t === '') return 0
  const n = parseInt(t, 10)
  return Number.isFinite(n) ? n : 0
}
const parseSpecialties = (v: string): string[] =>
  v
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)

const planLabel = (plan: string | null | undefined): string =>
  plan === 'monthly' ? 'Mesečna' : plan === 'yearly' ? 'Godišnja' : '-'

// Jedan vezbac iz admin_trainer_athletes_detail() RPC-a.
type AthleteMembership = {
  plan_name: string | null
  price: number | null
  status: string | null
  ends_on: string | null
  days_left: number | null
  sessions_total: number | null
  sessions_used: number | null
}
type TrainerAthlete = {
  athlete_id: string
  full_name: string | null
  avatar_url: string | null
  joined_at: string | null
  last_workout_at: string | null
  workouts_30d: number | null
  risk: string | null
  membership: AthleteMembership | null
  paid_count: number | null
  paid_total_rsd: number | null
}

// Isti Avatar obrazac kao Treneri.tsx/Vezbaci.tsx (lokalna kopija - u ovom repo-u
// nije izvucena u deljenu komponentu).
function Avatar({ url, name }: { url: string | null; name: string | null }) {
  if (url) {
    return <img src={url} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
  }
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-semibold text-brand">
      {initials(name, null)}
    </div>
  )
}

// Relativno ("pre X dana") za skorasnje datume, puni datum za starije ili "-" ako nema.
function fmtRelativeDays(iso: string | null): string {
  if (!iso) return '-'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '-'
  // Po kalendarskom danu, ne po 24 sata: trening juce u 10:29 je "juče" i danas u 9:00.
  const pocetak = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const days = Math.round((pocetak(new Date()) - pocetak(d)) / 86400000)
  if (days <= 0) return 'danas'
  if (days === 1) return 'juče'
  if (days < 30) return `pre ${days} dana`
  return fmtDMY(iso)
}

const RISK_DOT: Record<string, string> = {
  high: 'bg-red-500',
  medium: 'bg-amber-500',
  low: 'bg-green-500',
}
function RiskDot({ risk }: { risk: string | null }) {
  const cls = (risk && RISK_DOT[risk]) || 'bg-muted-foreground/30'
  return <span className={cn('inline-block h-2.5 w-2.5 rounded-full shrink-0', cls)} title={risk ?? undefined} />
}

// Bez clanarine ILI istekla (days_left < 0) su najhitnije - prikazi ih prve.
function isUrgentAthlete(a: TrainerAthlete): boolean {
  return !a.membership || (a.membership.days_left != null && a.membership.days_left < 0)
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="p-4 sm:p-6">
      <div className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {title}
      </div>
      <div className="space-y-4">{children}</div>
    </Card>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

function ToggleRow({
  label,
  desc,
  checked,
  onChange,
}: {
  label: string
  desc?: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <div className="text-sm font-medium text-foreground">{label}</div>
        {desc && <div className="mt-0.5 text-xs text-muted-foreground">{desc}</div>}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

export default function TrenerDetalji() {
  const { id } = useParams<{ id: string }>()
  const nav = useNavigate()
  const location = useLocation()
  const passed = (location.state as { trainer?: ListTrainer } | null)?.trainer ?? null

  const [enriched, setEnriched] = useState<ListTrainer | null>(passed)
  const [f, setF] = useState<Form | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [saving, setSaving] = useState(false)
  const [pogled, setPogled] = useState<'dosije' | 'profil'>('dosije')

  const [athletes, setAthletes] = useState<TrainerAthlete[] | null>(null)
  const [athletesLoading, setAthletesLoading] = useState(true)
  const [athletesError, setAthletesError] = useState(false)

  useEffect(() => {
    if (!id) {
      setAthletesError(true)
      setAthletesLoading(false)
      return
    }
    let cancelled = false
    setAthletesLoading(true)
    setAthletesError(false)
    supabase.rpc('admin_trainer_athletes_detail', { p_trainer_id: id }).then(({ data, error: err }) => {
      if (cancelled) return
      const res = data as { success?: boolean; athletes?: TrainerAthlete[] } | null
      if (err || !res?.success || !Array.isArray(res.athletes)) {
        setAthletesError(true)
        setAthletesLoading(false)
        return
      }
      setAthletes(res.athletes)
      setAthletesLoading(false)
    })
    return () => { cancelled = true }
  }, [id])

  const sortedAthletes = useMemo(() => {
    if (!athletes) return []
    return [...athletes].sort((a, b) => {
      const au = isUrgentAthlete(a) ? 0 : 1
      const bu = isUrgentAthlete(b) ? 0 : 1
      if (au !== bu) return au - bu
      return (a.full_name ?? '').localeCompare(b.full_name ?? '', 'sr')
    })
  }, [athletes])

  const load = useCallback(async () => {
    if (!id) {
      setError(true)
      setLoading(false)
      return
    }
    setLoading(true)
    setError(false)
    const [tRes, pRes] = await Promise.all([
      supabase.from('trainers').select('*').eq('id', id).single(),
      supabase.from('profiles').select('*').eq('id', id).maybeSingle(),
    ])
    if (tRes.error || !tRes.data) {
      setError(true)
      setLoading(false)
      return
    }
    setF(initForm(tRes.data as TrainerRow, (pRes.data as ProfileRow | null) ?? null))
    setLoading(false)

    // Obogaceni RO podaci (email, pretplata, broj vezbaca): iz state-a ako smo dosli sa liste,
    // inace povuci listu i nadji red (radi i na direktan link).
    if (!passed) {
      const { data: list } = await supabase.rpc('admin_list_trainers')
      if (Array.isArray(list)) {
        setEnriched((list as ListTrainer[]).find((r) => r.id === id) ?? null)
      }
    }
  }, [id, passed])

  useEffect(() => {
    load()
  }, [load])

  const set = <K extends keyof Form>(key: K, value: Form[K]) =>
    setF((prev) => (prev ? { ...prev, [key]: value } : prev))

  const save = async () => {
    if (!id || !f) return
    setSaving(true)

    const trainersPatch = {
      city: textOrNull(f.city),
      avatar_url: textOrNull(f.avatar_url),
      headline: textOrNull(f.headline),
      bio: textOrNull(f.bio),
      studio_name: textOrNull(f.studio_name),
      specialties: parseSpecialties(f.specialties),
      years_experience: intOrNull(f.years_experience),
      instagram_handle: textOrNull(f.instagram_handle),
      hourly_rate: numOrNull(f.hourly_rate),
      public_enabled: f.public_enabled,
      public_slug: textOrNull(f.public_slug),
      show_attendees_to_athletes: f.show_attendees_to_athletes,
      cancel_cutoff_hours: intOrZero(f.cancel_cutoff_hours),
      invite_code: textOrNull(f.invite_code),
      bank_recipient: textOrNull(f.bank_recipient),
      bank_account: textOrNull(f.bank_account),
      bank_name: textOrNull(f.bank_name),
      bank_model: textOrNull(f.bank_model),
      bank_reference: textOrNull(f.bank_reference),
      bank_purpose: textOrNull(f.bank_purpose),
    }
    const profilesPatch = {
      full_name: textOrNull(f.full_name),
      phone: textOrNull(f.phone),
    }

    const [tRes, pRes] = await Promise.all([
      supabase.from('trainers').update(trainersPatch).eq('id', id),
      supabase.from('profiles').update(profilesPatch).eq('id', id),
    ])
    setSaving(false)

    if (tRes.error || pRes.error) {
      const msg = tRes.error?.message ?? pRes.error?.message ?? ''
      toast.error(
        /public_slug|uniq/i.test(msg) ? 'Taj javni slug je već zauzet.' : 'Greška pri čuvanju.',
      )
      return
    }
    toast.success('Sačuvano')
  }

  const title = f ? f.full_name || 'Trener' : enriched?.full_name || 'Trener'
  const pristupi = (enriched?.pristupi ?? []).filter((p) => p.izvor !== 'ostalo')

  return (
    <div className={cn('mx-auto', pogled === 'dosije' ? 'max-w-6xl' : 'max-w-4xl')}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 sm:mb-6 sm:gap-4">
        <div className="flex min-w-0 items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => nav('/treneri')} className="-ml-2 shrink-0 sm:ml-0">
            <ArrowLeft className="h-4 w-4" />
            Nazad
          </Button>
          <div className="min-w-0">
            <h1 className="truncate font-display text-xl font-bold tracking-tight text-foreground">
              {title}
            </h1>
            {enriched?.email && (
              <div className="truncate text-xs text-muted-foreground">{enriched.email}</div>
            )}
          </div>
        </div>
        {/* Telefon: radnje u svom redu, preko cele sirine */}
        <div className="flex w-full items-center gap-2 sm:w-auto [&>button]:flex-1 sm:[&>button]:flex-none">
          {id && (
            <Button variant="outline" onClick={() => nav(`/planovi/${id}`)}>
              <ClipboardList className="h-4 w-4" />
              Planovi
            </Button>
          )}
          {pogled === 'profil' && (
            <Button onClick={save} disabled={saving || loading || !f} className="hidden sm:inline-flex">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Sačuvaj
            </Button>
          )}
        </div>
      </div>

      <div className="mb-4 flex w-full rounded-lg border border-border p-0.5 sm:inline-flex sm:w-auto" role="tablist" aria-label="Pogled">
        {([['dosije', 'Dosije'], ['profil', 'Profil i podešavanja']] as const).map(([k, n]) => (
          <button key={k} type="button" role="tab" aria-selected={pogled === k} onClick={() => setPogled(k)}
            className={cn('min-h-10 flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors sm:flex-none md:min-h-0', pogled === k ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:text-foreground')}>
            {n}
          </button>
        ))}
      </div>

      {pogled === 'dosije' && id ? (
        <TrenerDosije id={id} />
      ) : error ? (
        <Card className="flex flex-col items-center justify-center gap-3 border-dashed py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <TriangleAlert className="h-6 w-6" />
          </div>
          <div className="font-display text-lg font-semibold text-foreground">
            Trener nije pronađen
          </div>
          <p className="max-w-sm text-sm text-muted-foreground">
            Nije moguće učitati podatke ovog trenera.
          </p>
          <Button variant="outline" size="sm" onClick={() => nav('/treneri')}>
            Nazad na listu
          </Button>
        </Card>
      ) : !f ? (
        <div className="space-y-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="p-6">
              <div className="mb-4 h-3.5 w-28 animate-pulse rounded bg-muted" />
              <div className="space-y-3">
                <div className="h-9 w-full animate-pulse rounded bg-muted" />
                <div className="h-9 w-full animate-pulse rounded bg-muted" />
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          <Section title="Osnovno">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Ime i prezime">
                <Input value={f.full_name} onChange={(e) => set('full_name', e.target.value)} />
              </Field>
              <Field label="Email" hint="Menja se kroz autentifikaciju, ne ovde.">
                <Input value={enriched?.email ?? ''} disabled />
              </Field>
              <Field label="Telefon">
                <Input value={f.phone} onChange={(e) => set('phone', e.target.value)} />
              </Field>
              <Field label="Grad">
                <Input value={f.city} onChange={(e) => set('city', e.target.value)} />
              </Field>
            </div>
            <Field label="Avatar URL">
              <Input value={f.avatar_url} onChange={(e) => set('avatar_url', e.target.value)} />
            </Field>
          </Section>

          <Section title="Trenerski profil">
            <Field label="Slogan (headline)">
              <Input value={f.headline} onChange={(e) => set('headline', e.target.value)} />
            </Field>
            <Field label="Biografija">
              <Textarea rows={4} value={f.bio} onChange={(e) => set('bio', e.target.value)} />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Studio / teretana">
                <Input value={f.studio_name} onChange={(e) => set('studio_name', e.target.value)} />
              </Field>
              <Field label="Instagram">
                <Input
                  value={f.instagram_handle}
                  onChange={(e) => set('instagram_handle', e.target.value)}
                />
              </Field>
            </div>
            <Field label="Specijalnosti" hint="Razdvoji zarezom (npr. Mršavljenje, Snaga, Kondicija).">
              <Input value={f.specialties} onChange={(e) => set('specialties', e.target.value)} />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Godine iskustva">
                <Input
                  inputMode="numeric"
                  value={f.years_experience}
                  onChange={(e) => set('years_experience', e.target.value)}
                  placeholder="npr. 5"
                />
              </Field>
              <Field label="Cena po satu (EUR)">
                <Input
                  inputMode="decimal"
                  value={f.hourly_rate}
                  onChange={(e) => set('hourly_rate', e.target.value)}
                  placeholder="npr. 25"
                />
              </Field>
            </div>
          </Section>

          <Section title="Javni profil">
            <ToggleRow
              label="Javna stranica vidljiva"
              desc="Da li je /t/ landing trenera dostupan javnosti."
              checked={f.public_enabled}
              onChange={(v) => set('public_enabled', v)}
            />
            <Field label="Javni slug" hint="Deo adrese: /t/slug">
              <Input value={f.public_slug} onChange={(e) => set('public_slug', e.target.value)} />
            </Field>
          </Section>

          <Section title="Rezervacije">
            <ToggleRow
              label="Prikaži učesnike vežbačima"
              desc="Da li vežbači vide imena drugih na istom terminu."
              checked={f.show_attendees_to_athletes}
              onChange={(v) => set('show_attendees_to_athletes', v)}
            />
            <Field label="Rok za otkazivanje (sati)" hint="0 = bez ograničenja (do početka termina).">
              <Input
                inputMode="numeric"
                value={f.cancel_cutoff_hours}
                onChange={(e) => set('cancel_cutoff_hours', e.target.value)}
                placeholder="0"
              />
            </Field>
          </Section>

          <Section title="Pristupni kod">
            <Field label="Invite kod" hint="Kod kojim se vežbač povezuje sa ovim trenerom.">
              <Input value={f.invite_code} onChange={(e) => set('invite_code', e.target.value)} />
            </Field>
          </Section>

          <Section title="Bankovni podaci">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Primalac">
                <Input
                  value={f.bank_recipient}
                  onChange={(e) => set('bank_recipient', e.target.value)}
                />
              </Field>
              <Field label="Broj računa">
                <Input
                  value={f.bank_account}
                  onChange={(e) => set('bank_account', e.target.value)}
                />
              </Field>
              <Field label="Banka">
                <Input value={f.bank_name} onChange={(e) => set('bank_name', e.target.value)} />
              </Field>
              <Field label="Model">
                <Input value={f.bank_model} onChange={(e) => set('bank_model', e.target.value)} />
              </Field>
              <Field label="Poziv na broj">
                <Input
                  value={f.bank_reference}
                  onChange={(e) => set('bank_reference', e.target.value)}
                />
              </Field>
              <Field label="Svrha uplate">
                <Input
                  value={f.bank_purpose}
                  onChange={(e) => set('bank_purpose', e.target.value)}
                />
              </Field>
            </div>
          </Section>

          <Section title="Pretplata">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <SubBadge status={enriched?.sub_status} accessUntil={enriched?.sub_access_until} bezKartice={enriched?.proba_bez_kartice} />
              <span className="text-sm text-muted-foreground">
                Plan: <span className="font-medium text-foreground">{planLabel(enriched?.sub_plan)}</span>
              </span>
              <span className="text-sm text-muted-foreground">
                Važi do:{' '}
                <span className="font-medium text-foreground">{fmtDMY(enriched?.sub_access_until)}</span>
              </span>
              <span className="text-sm text-muted-foreground">
                Vežbači:{' '}
                <span className="font-medium tabular-nums text-foreground">
                  {fmtInt(enriched?.athlete_count)}
                </span>
              </span>
            </div>
            <p className="text-xs text-muted-foreground">Pretplata se menja u modulu Pretplate.</p>
          </Section>

          <Section title="Nalog i uređaji">
            <div className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <span className="text-muted-foreground">
                Registrovan: <span className="font-medium text-foreground">{fmtDMYHM(enriched?.created_at)}</span>
              </span>
              <span className="text-muted-foreground">
                Potvrdio mejl: <span className="font-medium text-foreground">{fmtDMYHM(enriched?.email_confirmed_at)}</span>
              </span>
              <span className="text-muted-foreground">
                Poslednja aktivnost:{' '}
                <span className="font-medium text-foreground">
                  {kadAktivan(enriched?.poslednja_aktivnost ?? enriched?.last_sign_in_at)}
                </span>
              </span>
              <span className="text-muted-foreground">
                Poslednji unos lozinke:{' '}
                <span className="font-medium text-foreground">
                  {fmtDMYHM(enriched?.last_sign_in_at)}
                  {enriched?.last_sign_in_at ? ` (${prePre(enriched.last_sign_in_at)})` : ''}
                </span>
              </span>
            </div>
            {pristupi.length === 0 && (enriched?.uredjaji ?? []).length === 0 && !enriched?.sat_poslednji ? (
              <p className="text-sm text-muted-foreground">Još nema zabeleženih uređaja.</p>
            ) : (
              <div className="space-y-2">
                {pristupi.map((p) => (
                  <div key={p.izvor} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl bg-muted px-3 py-3 text-sm sm:px-4">
                    <span className="font-semibold text-foreground">{nazivPlatforme(p.izvor)}</span>
                    <span className="text-muted-foreground">
                      poslednji put: <span className="text-foreground">{fmtDMYHM(p.poslednji)}</span>
                    </span>
                  </div>
                ))}
                {pristupi.length === 0 && (enriched?.uredjaji ?? []).map((u) => (
                  <div key={`${u.platforma}-${u.paket}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl bg-muted px-4 py-3 text-sm">
                    <span className="font-semibold text-foreground">{nazivPlatforme(u.platforma)}</span>
                    <span className="text-muted-foreground">{u.paket || '-'}</span>
                    <span className="text-muted-foreground">
                      poslednji put: <span className="text-foreground">{fmtDMYHM(u.poslednji)}</span>
                    </span>
                    {u.broj > 1 ? <span className="text-muted-foreground">{u.broj} uređaja</span> : null}
                  </div>
                ))}
                {enriched?.sat_poslednji ? (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl bg-muted px-4 py-3 text-sm">
                    <span className="font-semibold text-foreground">Sat</span>
                    <span className="text-muted-foreground">
                      poslednji put: <span className="text-foreground">{fmtDMYHM(enriched.sat_poslednji)}</span>
                    </span>
                  </div>
                ) : null}
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              Aktivnost se beleži sa telefona i računara i može da kasni do oko sat vremena. Model telefona i verzija aplikacije se ne čuvaju.
            </p>
          </Section>

          <Section title={`Vežbaci${athletes ? ` (${athletes.length})` : ''}`}>
            {athletesLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-20 animate-pulse rounded-2xl bg-muted" />
                ))}
              </div>
            ) : athletesError ? (
              <p className="text-sm text-muted-foreground">Nije moguće učitati vežbače.</p>
            ) : sortedAthletes.length === 0 ? (
              <p className="text-sm text-muted-foreground">Ovaj trener nema vežbača.</p>
            ) : (
              <div className="space-y-2">
                {sortedAthletes.map((a) => {
                  const urgent = isUrgentAthlete(a)
                  return (
                    <div
                      key={a.athlete_id}
                      className={cn(
                        'rounded-2xl border p-3',
                        urgent ? 'border-red-200 bg-red-50/60' : 'border-border bg-background',
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <Avatar url={a.avatar_url} name={a.full_name} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <RiskDot risk={a.risk} />
                            <span className="truncate font-medium text-foreground">
                              {a.full_name || 'Bez imena'}
                            </span>
                          </div>
                          <div className="text-xs text-muted-foreground">
                            Poslednji trening: {fmtRelativeDays(a.last_workout_at)} ·{' '}
                            {fmtInt(a.workouts_30d)} u 30 dana
                          </div>
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
                        <div>
                          {a.membership ? (
                            <>
                              <span className="font-medium text-foreground">
                                {a.membership.plan_name || 'Plan'}
                              </span>
                              {a.membership.price != null && (
                                <span className="text-muted-foreground"> · {fmtInt(a.membership.price)} RSD</span>
                              )}
                            </>
                          ) : (
                            <span className="text-muted-foreground">Bez članarine</span>
                          )}
                        </div>
                        {a.membership?.days_left != null && (
                          <span
                            className={cn(
                              'font-semibold tabular-nums',
                              a.membership.days_left < 0 ? 'text-red-600' : 'text-muted-foreground',
                            )}
                          >
                            {a.membership.days_left} dana
                          </span>
                        )}
                      </div>

                      <div className="mt-1 text-xs text-muted-foreground">
                        {a.paid_count ?? 0} {a.paid_count === 1 ? 'plaćanje' : 'plaćanja'} -{' '}
                        {fmtInt(a.paid_total_rsd)} RSD
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </Section>

          <Section title="Meta">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="ID">
                <Input value={id ?? ''} disabled className="font-mono text-xs" />
              </Field>
              <Field label="Član od">
                <Input value={fmtDMY(enriched?.created_at)} disabled />
              </Field>
            </div>
          </Section>

          {id && <ObrisiTrenera trainerId={id} ime={f.full_name || enriched?.full_name} />}
        </div>
      )}

      {/* Telefon: dugme za cuvanje uvek pri dnu ekrana, forma je duga. */}
      {pogled === 'profil' && f && !error && (
        <div className="sticky bottom-0 z-10 -mx-4 mt-4 border-t border-border bg-background/90 px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 backdrop-blur sm:hidden">
          <Button onClick={save} disabled={saving || loading} className="w-full">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Sačuvaj
          </Button>
        </div>
      )}
    </div>
  )
}
