// Aktivnost trenera (rpc admin_trener_aktivnost): tipovi, citanje odgovora i vreme po Beogradu.
// Svako polje moze da stigne kao null, pa se sve cita kroz normalizuj().

export type Izvor = 'ios' | 'android' | 'racunar' | 'ostalo'

export type Sesija = { izvor: Izvor | string | null; uredjaj: string | null; poslednji: string | null; napravljena: string | null }
export type UredjajPush = { platforma: string | null; paket: string | null; poslednji: string | null }
export type LiveActivity = { active: boolean | null; last_push_at: string | null }
export type TrenerStanje = {
  poslednji_ulazak: string | null
  poslednja_aktivnost: string | null
  sesije: Sesija[]
  uredjaji: UredjajPush[]
  sat_poslednji: string | null
  live_activity: LiveActivity | null
}
export type Dnevno = { dan: string; trener: number; klijenti_treninzi: number; klijenti_aktivni: number; termini: number }
export type PoSatu = { dow: number; sat: number; broj: number }
export type VrstaRadnje =
  | 'program' | 'dodela_programa' | 'ishrana' | 'dodela_ishrane' | 'vezba' | 'namirnica' | 'poruka'
  | 'termin_dodat' | 'termin_otkazan' | 'trening_upisan' | 'poziv' | 'clanarina' | 'tip_termina' | 'raspored' | 'merenje'
export type Radnja = { kad: string | null; vrsta: VrstaRadnje | string | null; opis: string | null; klijent: string | null; klijent_id: string | null }
export type ZbirRadnje = { ukupno: number; d30: number }

export type Termin = {
  id: string | null; datum: string | null; vreme: string | null; trajanje: number | null; vrsta: string | null; boja: string | null
  klijent_id: string | null; klijent: string | null; gost: string | null; status: string | null; clanarina_id: string | null
  kasno_otkazano?: boolean | null; otkazano_u?: string | null
}
export type CekanjeRed = { datum: string | null; vreme: string | null; klijent: string | null; status: string | null; napravljeno: string | null }
export type NedeljaTermina = { nedelja: string; zakazano: number; otkazano: number; kasno_otkazano: number }
export type RasporedRed = { dan: number; vreme: string | null; vrsta: string | null; aktivan: boolean }
export type TerminiAkt = {
  predstojeci: Termin[]
  prosli: Termin[]
  lista_cekanja: CekanjeRed[]
  nedeljno: NedeljaTermina[]
  po_danu_sat: PoSatu[]
  raspored: RasporedRed[]
  prvi_termin: string | null
  poslednji_termin: string | null
  ukupno: number | null
  otkazano_ukupno: number | null
  kasno_otkazano_ukupno: number | null
  gosti_ukupno: number | null
}

export type StatusKlijenta = 'aktivan' | 'usporava' | 'neaktivan' | 'nikad'
export type KlijentAkt = {
  id: string; ime: string | null; email: string | null; avatar: string | null; povezan_od: string | null
  u_aplikaciji: boolean | null; platforma: string | null; poslednji_ulazak: string | null; poslednja_aktivnost: string | null
  poslednji_trening: string | null; treninzi_7d: number | null; treninzi_30d: number | null; treninzi_ukupno: number | null
  ishrana_dana_7d: number | null; poruke_klijent_30d: number | null; poruke_trener_30d: number | null
  poslednje_merenje: string | null; sledeci_termin: string | null; termini_30d: number | null
  clanarina: { status: string | null; vazi_do: string | null; preostalo: number | null } | null
  nacin_rada: string | null; status: StatusKlijenta | null
}
export type KlijentiZbir = {
  ukupno: number | null; u_aplikaciji: number | null; aktivni_7d: number | null; aktivni_30d: number | null
  nikad: number | null; treninzi_7d: number | null; treninzi_30d: number | null
}

export type Aktivnost = {
  sada: string | null
  trener: TrenerStanje
  dnevno: Dnevno[]
  po_satu: PoSatu[]
  radnje: Radnja[]
  zbir_radnji: Record<string, ZbirRadnje>
  termini: TerminiAkt
  klijenti: KlijentAkt[]
  klijenti_zbir: KlijentiZbir
}

// ---------- citanje odgovora ----------

type Sirovo = Record<string, unknown>
const obj = (x: unknown): Sirovo => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Sirovo) : {})
const niz = (x: unknown): Sirovo[] => (Array.isArray(x) ? x.filter((e) => e && typeof e === 'object').map((e) => e as Sirovo) : [])
const tekst = (x: unknown): string | null => (typeof x === 'string' && x.trim() !== '' ? x : null)
const broj = (x: unknown): number | null => {
  const n = typeof x === 'number' ? x : typeof x === 'string' && x.trim() !== '' ? Number(x) : NaN
  return Number.isFinite(n) ? n : null
}
const bul = (x: unknown): boolean | null => (typeof x === 'boolean' ? x : null)
const nula = (x: unknown): number => broj(x) ?? 0

function termin(r: Sirovo): Termin {
  return {
    id: tekst(r.id), datum: tekst(r.datum), vreme: tekst(r.vreme), trajanje: broj(r.trajanje), vrsta: tekst(r.vrsta), boja: tekst(r.boja),
    klijent_id: tekst(r.klijent_id), klijent: tekst(r.klijent), gost: tekst(r.gost), status: tekst(r.status), clanarina_id: tekst(r.clanarina_id),
    kasno_otkazano: bul(r.kasno_otkazano), otkazano_u: tekst(r.otkazano_u),
  }
}
const poSatu = (x: unknown): PoSatu[] =>
  niz(x).map((r) => ({ dow: nula(r.dow), sat: nula(r.sat), broj: nula(r.broj) })).filter((r) => r.dow >= 0 && r.dow <= 6 && r.sat >= 0 && r.sat <= 23)

const STATUSI: StatusKlijenta[] = ['aktivan', 'usporava', 'neaktivan', 'nikad']

export function normalizuj(sirovo: unknown): Aktivnost {
  const a = obj(sirovo)
  const t = obj(a.trener)
  const la = a.trener && t.live_activity ? obj(t.live_activity) : null
  const te = obj(a.termini)
  const zr = obj(a.zbir_radnji)
  const kz = obj(a.klijenti_zbir)
  return {
    sada: tekst(a.sada),
    trener: {
      poslednji_ulazak: tekst(t.poslednji_ulazak),
      poslednja_aktivnost: tekst(t.poslednja_aktivnost),
      sesije: niz(t.sesije).map((s) => ({ izvor: tekst(s.izvor), uredjaj: tekst(s.uredjaj), poslednji: tekst(s.poslednji), napravljena: tekst(s.napravljena) })),
      uredjaji: niz(t.uredjaji).map((u) => ({ platforma: tekst(u.platforma), paket: tekst(u.paket), poslednji: tekst(u.poslednji) })),
      sat_poslednji: tekst(t.sat_poslednji),
      live_activity: la ? { active: bul(la.active), last_push_at: tekst(la.last_push_at) } : null,
    },
    dnevno: niz(a.dnevno)
      .map((d) => ({ dan: tekst(d.dan) ?? '', trener: nula(d.trener), klijenti_treninzi: nula(d.klijenti_treninzi), klijenti_aktivni: nula(d.klijenti_aktivni), termini: nula(d.termini) }))
      .filter((d) => /^\d{4}-\d{2}-\d{2}/.test(d.dan))
      .map((d) => ({ ...d, dan: d.dan.slice(0, 10) }))
      .sort((x, y) => x.dan.localeCompare(y.dan)),
    po_satu: poSatu(a.po_satu),
    radnje: niz(a.radnje).map((r) => ({ kad: tekst(r.kad), vrsta: tekst(r.vrsta), opis: tekst(r.opis), klijent: tekst(r.klijent), klijent_id: tekst(r.klijent_id) })),
    zbir_radnji: Object.fromEntries(Object.entries(zr).map(([k, v]) => [k, { ukupno: nula(obj(v).ukupno), d30: nula(obj(v).d30) }])),
    termini: {
      predstojeci: niz(te.predstojeci).map(termin),
      prosli: niz(te.prosli).map(termin),
      lista_cekanja: niz(te.lista_cekanja).map((r) => ({ datum: tekst(r.datum), vreme: tekst(r.vreme), klijent: tekst(r.klijent), status: tekst(r.status), napravljeno: tekst(r.napravljeno) })),
      nedeljno: niz(te.nedeljno)
        .map((r) => ({ nedelja: (tekst(r.nedelja) ?? '').slice(0, 10), zakazano: nula(r.zakazano), otkazano: nula(r.otkazano), kasno_otkazano: nula(r.kasno_otkazano) }))
        .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.nedelja))
        .sort((x, y) => x.nedelja.localeCompare(y.nedelja)),
      po_danu_sat: poSatu(te.po_danu_sat),
      raspored: niz(te.raspored).map((r) => ({ dan: nula(r.dan), vreme: tekst(r.vreme), vrsta: tekst(r.vrsta), aktivan: bul(r.aktivan) ?? true })),
      prvi_termin: tekst(te.prvi_termin),
      poslednji_termin: tekst(te.poslednji_termin),
      ukupno: broj(te.ukupno),
      otkazano_ukupno: broj(te.otkazano_ukupno),
      kasno_otkazano_ukupno: broj(te.kasno_otkazano_ukupno),
      gosti_ukupno: broj(te.gosti_ukupno),
    },
    klijenti: niz(a.klijenti)
      .filter((k) => tekst(k.id))
      .map((k) => {
        const c = k.clanarina ? obj(k.clanarina) : null
        const st = tekst(k.status)
        return {
          id: tekst(k.id) as string, ime: tekst(k.ime), email: tekst(k.email), avatar: tekst(k.avatar), povezan_od: tekst(k.povezan_od),
          u_aplikaciji: bul(k.u_aplikaciji), platforma: tekst(k.platforma), poslednji_ulazak: tekst(k.poslednji_ulazak),
          poslednja_aktivnost: tekst(k.poslednja_aktivnost), poslednji_trening: tekst(k.poslednji_trening),
          treninzi_7d: broj(k.treninzi_7d), treninzi_30d: broj(k.treninzi_30d), treninzi_ukupno: broj(k.treninzi_ukupno),
          ishrana_dana_7d: broj(k.ishrana_dana_7d), poruke_klijent_30d: broj(k.poruke_klijent_30d), poruke_trener_30d: broj(k.poruke_trener_30d),
          poslednje_merenje: tekst(k.poslednje_merenje), sledeci_termin: tekst(k.sledeci_termin), termini_30d: broj(k.termini_30d),
          clanarina: c ? { status: tekst(c.status), vazi_do: tekst(c.vazi_do), preostalo: broj(c.preostalo) } : null,
          nacin_rada: tekst(k.nacin_rada),
          status: STATUSI.includes(st as StatusKlijenta) ? (st as StatusKlijenta) : null,
        }
      }),
    klijenti_zbir: {
      ukupno: broj(kz.ukupno), u_aplikaciji: broj(kz.u_aplikaciji), aktivni_7d: broj(kz.aktivni_7d), aktivni_30d: broj(kz.aktivni_30d),
      nikad: broj(kz.nikad), treninzi_7d: broj(kz.treninzi_7d), treninzi_30d: broj(kz.treninzi_30d),
    },
  }
}

// ---------- nazivi ----------

export const VRSTE_RADNJI: Record<VrstaRadnje, { jednina: string; mnozina: string }> = {
  program: { jednina: 'Program', mnozina: 'Programi' },
  dodela_programa: { jednina: 'Dodela programa', mnozina: 'Dodele programa' },
  ishrana: { jednina: 'Plan ishrane', mnozina: 'Planovi ishrane' },
  dodela_ishrane: { jednina: 'Dodela ishrane', mnozina: 'Dodele ishrane' },
  vezba: { jednina: 'Vežba', mnozina: 'Vežbe' },
  namirnica: { jednina: 'Namirnica', mnozina: 'Namirnice' },
  poruka: { jednina: 'Poruka', mnozina: 'Poruke' },
  termin_dodat: { jednina: 'Zakazan termin', mnozina: 'Zakazani termini' },
  termin_otkazan: { jednina: 'Otkazan termin', mnozina: 'Otkazani termini' },
  trening_upisan: { jednina: 'Upisan trening', mnozina: 'Upisani treninzi' },
  poziv: { jednina: 'Poziv', mnozina: 'Pozivi' },
  clanarina: { jednina: 'Članarina', mnozina: 'Članarine' },
  tip_termina: { jednina: 'Vrsta termina', mnozina: 'Vrste termina' },
  raspored: { jednina: 'Raspored', mnozina: 'Raspored' },
  merenje: { jednina: 'Merenje', mnozina: 'Merenja' },
}
export const nazivVrste = (v: string | null, vise = false): string => {
  const n = v ? VRSTE_RADNJI[v as VrstaRadnje] : undefined
  return n ? (vise ? n.mnozina : n.jednina) : v ?? 'Ostalo'
}

export function nazivIzvora(i: string | null): string {
  if (i === 'ios') return 'iPhone'
  if (i === 'android') return 'Android'
  if (i === 'racunar') return 'Računar'
  return 'Ostalo'
}

const OTKAZANO = new Set(['cancelled', 'canceled', 'otkazan', 'otkazano', 'late_cancel'])
export const jeOtkazan = (t: Pick<Termin, 'status' | 'kasno_otkazano'>): boolean => !!t.kasno_otkazano || (t.status ? OTKAZANO.has(t.status) : false)

// ---------- vreme po Beogradu ----------

const TZ = 'Europe/Belgrade'
const delovi = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
export const DANI_KRATKO = ['pon', 'uto', 'sre', 'čet', 'pet', 'sub', 'ned']
export const DANI_PUNO = ['ponedeljak', 'utorak', 'sreda', 'četvrtak', 'petak', 'subota', 'nedelja']
export const MESECI_KRATKO = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'avg', 'sep', 'okt', 'nov', 'dec']

const dva = (n: number) => String(n).padStart(2, '0')
const KLJUC = /^(\d{4})-(\d{2})-(\d{2})$/

export function vremeMs(iso: string | null | undefined): number | null {
  if (!iso) return null
  const ms = KLJUC.test(iso) ? Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10), 11) : new Date(iso).getTime()
  return Number.isFinite(ms) ? ms : null
}

// Datum i sat u Beogradu za trenutak (ISO sa vremenom).
export function bg(iso: string | null | undefined): { god: number; mes: number; dan: number; sat: number; min: number; kljuc: string } | null {
  if (!iso) return null
  if (KLJUC.test(iso)) return { god: +iso.slice(0, 4), mes: +iso.slice(5, 7), dan: +iso.slice(8, 10), sat: 0, min: 0, kljuc: iso }
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const p: Record<string, string> = {}
  for (const x of delovi.formatToParts(d)) p[x.type] = x.value
  const god = +p.year, mes = +p.month, dan = +p.day
  return { god, mes, dan, sat: +p.hour % 24, min: +p.minute, kljuc: `${god}-${dva(mes)}-${dva(dan)}` }
}

export const kljucDana = (iso: string | null | undefined): string | null => bg(iso)?.kljuc ?? null

const utc = (k: string) => Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10))
export function dodajDane(kljuc: string, n: number): string {
  const d = new Date(utc(kljuc) + n * 86400000)
  return `${d.getUTCFullYear()}-${dva(d.getUTCMonth() + 1)}-${dva(d.getUTCDate())}`
}
export const razlikaDana = (od: string, do_: string): number => Math.round((utc(do_) - utc(od)) / 86400000)
// 0 = ponedeljak ... 6 = nedelja
export const danUNedelji = (kljuc: string): number => (new Date(utc(kljuc)).getUTCDay() + 6) % 7

// "15.12." ili "15.12.2025." kad nije tekuca godina.
export function fmtDan(kljuc: string | null | undefined, tekucaGodina?: number): string {
  if (!kljuc || !KLJUC.test(kljuc.slice(0, 10))) return '-'
  const k = kljuc.slice(0, 10)
  const god = +k.slice(0, 4)
  return `${k.slice(8, 10)}.${k.slice(5, 7)}.${tekucaGodina != null && god !== tekucaGodina ? `${god}.` : ''}`
}

// "Danas", "Sutra", "Juče" ili "pon 15.12."
export function nazivDana(kljuc: string, danas: string, malo = false): string {
  const r = razlikaDana(danas, kljuc)
  const rec = r === 0 ? 'Danas' : r === 1 ? 'Sutra' : r === -1 ? 'Juče' : null
  if (rec) return malo ? rec.toLowerCase() : rec
  return `${DANI_KRATKO[danUNedelji(kljuc)]} ${fmtDan(kljuc, +danas.slice(0, 4))}`
}

export const fmtSat = (iso: string | null | undefined): string => {
  const b = bg(iso)
  return b && !KLJUC.test(iso as string) ? `${dva(b.sat)}:${dva(b.min)}` : ''
}
// "18:00:00" -> "18:00"
export const kratkoVreme = (v: string | null | undefined): string => (v ? v.slice(0, 5) : '')

// "15.12. 18:00" (sa godinom kad nije tekuca).
export function fmtDanSat(iso: string | null | undefined, sada?: string | null): string {
  const b = bg(iso)
  if (!b) return '-'
  const god = bg(sada ?? new Date().toISOString())?.god
  const dan = fmtDan(b.kljuc, god)
  return KLJUC.test(iso as string) ? dan : `${dan} ${dva(b.sat)}:${dva(b.min)}`
}

// Datum ili trenutak kao "sutra 18:00", "pon 15.12. 18:00", "danas".
export function kadTermin(iso: string | null | undefined, sada: string | null, malo = true): string {
  const b = bg(iso)
  const danas = kljucDana(sada ?? new Date().toISOString())
  if (!b || !danas) return '-'
  const dan = nazivDana(b.kljuc, danas, malo)
  return KLJUC.test(iso as string) ? dan : `${dan} ${dva(b.sat)}:${dva(b.min)}`
}

export function oblik(n: number, jedan: string, dva_: string, pet: string): string {
  const d = Math.abs(n) % 100
  const j = d % 10
  return d >= 11 && d <= 14 ? pet : j === 1 ? jedan : j >= 2 && j <= 4 ? dva_ : pet
}

// Relativno vreme: "upravo", "pre 5 min", "pre 3 h", "juče", "pre 4 dana", "pre 2 meseca", "za 3 dana".
export function relativno(iso: string | null | undefined, sada?: string | null): string {
  const t = vremeMs(iso)
  if (t == null) return '-'
  const s = vremeMs(sada) ?? Date.now()
  const razlika = s - t
  const buduce = razlika < 0
  const abs = Math.abs(razlika)
  const samoDatum = KLJUC.test(iso as string)
  if (!samoDatum) {
    if (abs < 60000) return 'upravo'
    if (abs < 3600000) {
      const m = Math.floor(abs / 60000)
      return buduce ? `za ${m} min` : `pre ${m} min`
    }
  }
  const kT = kljucDana(iso), kS = kljucDana(sada ?? new Date(s).toISOString())
  const dana = kT && kS ? razlikaDana(kT, kS) : Math.round(razlika / 86400000)
  if (!samoDatum && (abs < 12 * 3600000 || dana === 0)) {
    const h = Math.max(1, Math.floor(abs / 3600000))
    return buduce ? `za ${h} h` : `pre ${h} h`
  }
  if (dana === 0) return 'danas'
  if (dana === 1) return 'juče'
  if (dana === -1) return 'sutra'
  const n = Math.abs(dana)
  let opis: string
  if (n < 30) opis = `${n} ${oblik(n, 'dan', 'dana', 'dana')}`
  else if (n < 365) {
    const m = Math.max(1, Math.round(n / 30.4))
    opis = `${m} ${oblik(m, 'mesec', 'meseca', 'meseci')}`
  } else {
    const g = Math.max(1, Math.floor(n / 365))
    opis = g === 1 ? 'godinu dana' : `${g} ${oblik(g, 'godinu', 'godine', 'godina')}`
  }
  return buduce ? `za ${opis}` : `pre ${opis}`
}

// Kasniji od dva trenutka (null ako nema nijednog).
export function kasniji(a: string | null | undefined, b: string | null | undefined): string | null {
  const ta = vremeMs(a), tb = vremeMs(b)
  if (ta == null) return tb == null ? null : (b as string)
  if (tb == null) return a as string
  return ta >= tb ? (a as string) : (b as string)
}

// Danasnji dan u Beogradu prema trenutku odgovora (sada), ili prema satu racunara.
export const danasIz = (a: Pick<Aktivnost, 'sada'>): string => kljucDana(a.sada) ?? (kljucDana(new Date().toISOString()) as string)
