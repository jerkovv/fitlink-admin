// Tab "Aktivnost" u dosijeu trenera i traka "Na prvi pogled" za Pregled (rpc admin_trener_aktivnost).
import { useMemo, useState } from 'react'
import type { ComponentType } from 'react'
import { Link } from 'react-router-dom'
import {
  Apple, BellRing, CalendarClock, CalendarPlus, CalendarX, Circle, ClipboardCheck, ClipboardList, CreditCard, Dumbbell, Globe,
  MessageSquare, Monitor, NotebookPen, Ruler, Salad, Send, Smartphone, Tag, Utensils, Watch,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { fmtInt, nazivPlatforme } from '@/lib/format'
import {
  VRSTE_RADNJI, bg, danasIz, fmtDanSat, fmtSat, jeOtkazan, kadTermin, kasniji, kljucDana, nazivDana, nazivIzvora, nazivVrste, razlikaDana, relativno, vremeMs,
} from '@/lib/aktivnost'
import type { Aktivnost, Radnja, VrstaRadnje } from '@/lib/aktivnost'
import { Brojka, Prazno, Sekcija, mnozina } from '@/components/dosije/Delovi'
import { Cip, DnevniGrafikon, KalendarMapa, SatMapa } from '@/components/dosije/Grafikoni'

type Ikona = ComponentType<{ className?: string }>
const IKONE: Record<VrstaRadnje, Ikona> = {
  program: ClipboardList, dodela_programa: ClipboardCheck, ishrana: Salad, dodela_ishrane: Utensils, vezba: Dumbbell, namirnica: Apple,
  poruka: MessageSquare, termin_dodat: CalendarPlus, termin_otkazan: CalendarX, trening_upisan: NotebookPen, poziv: Send,
  clanarina: CreditCard, tip_termina: Tag, raspored: CalendarClock, merenje: Ruler,
}
const ikonaVrste = (v: string | null): Ikona => (v && IKONE[v as VrstaRadnje]) || Circle

// Boja tacke prema tome koliko je proslo od poslednjeg znaka zivota.
function tonSvezine(iso: string | null, sada: string | null): { boja: string; opis: string } {
  const t = vremeMs(iso)
  if (t == null) return { boja: 'bg-muted-foreground/40', opis: 'nikad' }
  const s = vremeMs(sada) ?? Date.now()
  const h = (s - t) / 3600000
  if (h < 24) return { boja: 'bg-green-500', opis: 'aktivan' }
  if (h < 24 * 7) return { boja: 'bg-amber-500', opis: 'usporio' }
  return { boja: 'bg-red-500', opis: 'neaktivan' }
}

function Kad({ iso, sada }: { iso: string | null; sada: string | null }) {
  if (!iso) return <span className="text-muted-foreground">nikad</span>
  return (
    <span>
      <span className="text-foreground">{relativno(iso, sada)}</span>
      <span className="text-muted-foreground"> · {fmtDanSat(iso, sada)}</span>
    </span>
  )
}

// ---------- Na prvi pogled (Pregled) ----------

export function NaPrviPogled({ a }: { a: Aktivnost }) {
  const danas = danasIz(a)
  const poslednje = kasniji(a.trener.poslednja_aktivnost, a.trener.poslednji_ulazak)
  // Samo termini koji tek dolaze (danasnji koji su prosli se ne broje).
  const b0 = bg(a.sada ?? new Date().toISOString())
  const sadaHM = b0 ? `${String(b0.sat).padStart(2, '0')}:${String(b0.min).padStart(2, '0')}` : '00:00'
  const dolazi = a.termini.predstojeci.filter((t) => {
    if (!t.datum || jeOtkazan(t)) return false
    const r = razlikaDana(danas, t.datum.slice(0, 10))
    return r > 0 || (r === 0 && (t.vreme ?? '99').slice(0, 5) >= sadaHM)
  })
  const narednih7 = dolazi.filter((t) => razlikaDana(danas, (t.datum as string).slice(0, 10)) < 7)
  const sledeci = [...dolazi]
    .sort((x, y) => `${x.datum}${x.vreme ?? ''}`.localeCompare(`${y.datum}${y.vreme ?? ''}`))[0]
  const zbir = Object.entries(a.zbir_radnji)
  const radnji30 = zbir.reduce((s, [, v]) => s + v.d30, 0)
  const najvise = zbir.filter(([, v]) => v.d30 > 0).sort((x, y) => y[1].d30 - x[1].d30)[0]
  const kz = a.klijenti_zbir
  const ukupnoKlijenata = kz.ukupno ?? a.klijenti.length
  const aktivni7 = kz.aktivni_7d ?? a.klijenti.filter((k) => k.status === 'aktivan').length
  const ton = tonSvezine(poslednje, a.sada)

  return (
    <div>
      <h2 className="mb-3 font-display text-sm font-semibold uppercase tracking-wider text-muted-foreground">Na prvi pogled</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Brojka
          vrednost={<span className="flex items-center gap-2"><span className={cn('h-2.5 w-2.5 shrink-0 rounded-full', ton.boja)} />{poslednje ? relativno(poslednje, a.sada) : 'nikad'}</span>}
          oznaka="Poslednja aktivnost u aplikaciji"
          dodatno={poslednje ? fmtDanSat(poslednje, a.sada) : 'Nema zabeležen ulazak'} istaknuto />
        <Brojka vrednost={fmtInt(narednih7.length)} oznaka="Termina u narednih 7 dana"
          dodatno={sledeci ? `Sledeći ${kadTermin(sledeci.datum, a.sada)}${sledeci.vreme ? ` u ${sledeci.vreme.slice(0, 5)}` : ''}` : 'Nema zakazanih termina'} />
        <Brojka vrednost={<>{fmtInt(aktivni7)}<span className="text-base font-semibold text-muted-foreground"> / {fmtInt(ukupnoKlijenata)}</span></>}
          oznaka="Aktivnih klijenata u 7 dana"
          dodatno={kz.treninzi_7d != null ? `${mnozina(kz.treninzi_7d, 'trening', 'treninga', 'treninga')} za 7 dana` : undefined} />
        <Brojka vrednost={fmtInt(radnji30)} oznaka="Radnji trenera u 30 dana"
          dodatno={najvise ? `Najviše: ${nazivVrste(najvise[0], true).toLowerCase()} (${fmtInt(najvise[1].d30)})` : 'Ništa nije radio u aplikaciji'} />
      </div>
    </div>
  )
}

// ---------- tab Aktivnost ----------

export function AktivnostTab({ a }: { a: Aktivnost }) {
  const danas = danasIz(a)
  const t = a.trener
  const poslednje = kasniji(t.poslednja_aktivnost, t.poslednji_ulazak)
  const ton = tonSvezine(poslednje, a.sada)
  const radnji90 = a.dnevno.reduce((s, d) => s + d.trener, 0)
  const aktivnihDana = a.dnevno.filter((d) => d.trener > 0).length

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Sekcija naslov="Trener u aplikaciji">
          <div className="mb-4 flex items-center gap-3">
            <span className={cn('h-3 w-3 shrink-0 rounded-full', ton.boja)} />
            <div className="min-w-0">
              <div className="font-display text-lg font-semibold text-foreground">
                {poslednje ? `Aktivan ${relativno(poslednje, a.sada)}` : 'Nikad nije ušao u aplikaciju'}
              </div>
              {poslednje && <div className="text-xs text-muted-foreground">{fmtDanSat(poslednje, a.sada)}, po beogradskom vremenu</div>}
            </div>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-sm">
            <dt className="text-muted-foreground">Poslednji ulazak</dt><dd className="min-w-0"><Kad iso={t.poslednji_ulazak} sada={a.sada} /></dd>
            <dt className="text-muted-foreground">Poslednja radnja</dt><dd className="min-w-0"><Kad iso={t.poslednja_aktivnost} sada={a.sada} /></dd>
            <dt className="text-muted-foreground">Sat</dt>
            <dd className="min-w-0">{t.sat_poslednji ? <Kad iso={t.sat_poslednji} sada={a.sada} /> : <span className="text-muted-foreground">nije koristio sat</span>}</dd>
            <dt className="text-muted-foreground">Živa kartica</dt>
            <dd className="min-w-0">
              {t.live_activity ? (
                <span>
                  <span className={t.live_activity.active ? 'text-green-700' : 'text-foreground'}>{t.live_activity.active ? 'upaljena sada' : 'ugašena'}</span>
                  {t.live_activity.last_push_at && <span className="text-muted-foreground"> · poslednje osvežavanje {relativno(t.live_activity.last_push_at, a.sada)}</span>}
                </span>
              ) : <span className="text-muted-foreground">nikad korišćena</span>}
            </dd>
            {a.dnevno.length > 0 && <>
              <dt className="text-muted-foreground">{a.dnevno.length} dana</dt>
              <dd className="min-w-0 text-foreground">
                {mnozina(radnji90, 'radnja', 'radnje', 'radnji')}
                <span className="text-muted-foreground">, aktivan {mnozina(aktivnihDana, 'dan', 'dana', 'dana')} od {fmtInt(a.dnevno.length)}</span>
              </dd>
            </>}
          </dl>
        </Sekcija>

        <Sekcija naslov="Uređaji i prijave" desno={t.sesije.length ? mnozina(t.sesije.length, 'prijava', 'prijave', 'prijava') : undefined}>
          {t.sesije.length || t.uredjaji.length ? (
            <div className="space-y-4">
              {t.sesije.length > 0 && (
                <ul className="divide-y divide-border/60">
                  {[...t.sesije].sort((x, y) => (vremeMs(y.poslednji) ?? 0) - (vremeMs(x.poslednji) ?? 0)).map((s, i) => {
                    const I = s.izvor === 'racunar' ? Monitor : s.izvor === 'ostalo' || !s.izvor ? Globe : Smartphone
                    return (
                      <li key={i} className="flex min-h-11 items-center gap-3 py-2">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"><I className="h-4 w-4" /></span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium text-foreground">{nazivIzvora(s.izvor)}</div>
                          <div className="truncate text-xs text-muted-foreground">{s.uredjaj ?? 'Nepoznat uređaj'}</div>
                        </div>
                        <div className="shrink-0 text-right text-xs">
                          <div className="text-foreground">{s.poslednji ? relativno(s.poslednji, a.sada) : '-'}</div>
                          <div className="text-muted-foreground">prijava {fmtDanSat(s.napravljena, a.sada).split(' ')[0]}</div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
              {t.uredjaji.length > 0 && (
                <div>
                  <div className="mb-1 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground"><BellRing className="h-3.5 w-3.5" /> Obaveštenja stižu na</div>
                  <ul className="divide-y divide-border/60">
                    {t.uredjaji.map((u, i) => (
                      <li key={i} className="flex min-h-10 items-center justify-between gap-3 py-2 text-sm">
                        <span className="min-w-0">
                          <span className="text-foreground">{nazivPlatforme(u.platforma)}</span>
                          {u.paket && <span className="block truncate text-xs text-muted-foreground">{u.paket}</span>}
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground">osveženo {relativno(u.poslednji, a.sada)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {t.sat_poslednji && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground"><Watch className="h-3.5 w-3.5" /> Sat poslednji put {relativno(t.sat_poslednji, a.sada)}</div>
              )}
            </div>
          ) : <Prazno>Nema nijedne prijave ni uređaja za obaveštenja.</Prazno>}
        </Sekcija>
      </div>

      <Sekcija naslov="Radnje trenera po danima" desno="Poslednjih 90 dana">
        {a.dnevno.length ? (
          <div className="flex flex-col gap-5 xl:flex-row xl:items-start">
            <div className="min-w-0 xl:flex-1"><KalendarMapa dnevno={a.dnevno} danas={danas} /></div>
            <ZbirDana a={a} danas={danas} />
          </div>
        ) : <Prazno>Nema dnevnih podataka.</Prazno>}
      </Sekcija>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Sekcija naslov="Klijenti po danima" desno="90 dana">
          {a.dnevno.length ? <DnevniGrafikon dnevno={a.dnevno} danas={danas} /> : <Prazno>Nema dnevnih podataka.</Prazno>}
        </Sekcija>
        <Sekcija naslov="Kada radi" desno="Dan i sat, beogradsko vreme">
          <SatMapa podaci={a.po_satu} jedinica={(n) => mnozina(n, 'radnja', 'radnje', 'radnji')}
            prazno={<Prazno>Nema nijedne radnje, pa se ne vidi kada radi.</Prazno>} />
        </Sekcija>
      </div>

      <ZbirRadnji a={a} />
      <Vremeplov a={a} danas={danas} />
    </div>
  )
}

// Kratak zbir kalendara: koliko dana radi, najjaci dan, poslednja tri nedelje naspram ranijih.
function ZbirDana({ a, danas }: { a: Aktivnost; danas: string }) {
  const aktivni = a.dnevno.filter((d) => d.trener > 0)
  const ukupno = aktivni.reduce((s, d) => s + d.trener, 0)
  const naj = aktivni.reduce<typeof aktivni[number] | null>((m, d) => (!m || d.trener > m.trener ? d : m), null)
  const poslednjiAktivan = aktivni[aktivni.length - 1]?.dan
  const tihoDana = poslednjiAktivan ? razlikaDana(poslednjiAktivan, danas) : null
  const d30 = a.dnevno.filter((d) => razlikaDana(d.dan, danas) < 30)
  const aktivnih30 = d30.filter((d) => d.trener > 0).length
  const redovi: [string, string][] = [
    ['Aktivnih dana', `${fmtInt(aktivni.length)} od ${fmtInt(a.dnevno.length)}`],
    ['U poslednjih 30 dana', `${fmtInt(aktivnih30)} od ${fmtInt(d30.length)}`],
    ['Prosek po aktivnom danu', aktivni.length ? (ukupno / aktivni.length).toLocaleString('sr-RS', { maximumFractionDigits: 1 }) : '-'],
    ['Najjači dan', naj ? `${nazivDana(naj.dan, danas)}, ${mnozina(naj.trener, 'radnja', 'radnje', 'radnji')}` : '-'],
    ['Bez rada', tihoDana == null ? 'ceo period' : tihoDana <= 0 ? 'radio danas' : mnozina(tihoDana, 'dan', 'dana', 'dana')],
  ]
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 rounded-xl border border-border bg-background/30 p-4 text-sm xl:w-80 xl:shrink-0">
      {redovi.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="whitespace-nowrap text-right tabular-nums text-foreground">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function ZbirRadnji({ a }: { a: Aktivnost }) {
  const sve = Object.keys(VRSTE_RADNJI) as VrstaRadnje[]
  const dodatne = Object.keys(a.zbir_radnji).filter((k) => !sve.includes(k as VrstaRadnje))
  const redovi = [...sve, ...dodatne].map((v) => ({ v, ...(a.zbir_radnji[v] ?? { ukupno: 0, d30: 0 }) }))
  const imaju = redovi.filter((r) => r.ukupno > 0 || r.d30 > 0).sort((x, y) => y.ukupno - x.ukupno || y.d30 - x.d30)
  const nemaju = redovi.filter((r) => r.ukupno === 0 && r.d30 === 0)
  const max = Math.max(1, ...imaju.map((r) => r.ukupno))

  return (
    <Sekcija naslov="Šta radi u aplikaciji" desno="Ukupno i u poslednjih 30 dana">
      {imaju.length ? (
        <>
          <div className="grid grid-cols-1 gap-x-8 gap-y-1 md:grid-cols-2">
            {imaju.map((r) => {
              const I = ikonaVrste(r.v)
              return (
                <div key={r.v} className="flex min-h-11 items-center gap-3 border-b border-border/60 py-2">
                  <I className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm text-foreground">{nazivVrste(r.v, true)}</div>
                    <div className="mt-1 h-1 rounded-full bg-white/5"><div className="h-1 rounded-full bg-brand/70" style={{ width: `${(r.ukupno / max) * 100}%` }} /></div>
                  </div>
                  <div className="w-14 shrink-0 text-right">
                    <div className="font-display text-base font-semibold tabular-nums text-foreground">{fmtInt(r.ukupno)}</div>
                    <div className="text-[10px] text-muted-foreground">ukupno</div>
                  </div>
                  <div className="w-14 shrink-0 text-right">
                    <div className={cn('font-display text-base font-semibold tabular-nums', r.d30 ? 'text-brand' : 'text-muted-foreground')}>{fmtInt(r.d30)}</div>
                    <div className="text-[10px] text-muted-foreground">30 dana</div>
                  </div>
                </div>
              )
            })}
          </div>
          {nemaju.length > 0 && (
            <p className="mt-3 text-xs text-muted-foreground">Nikad: {nemaju.map((r) => nazivVrste(r.v, true).toLowerCase()).join(', ')}.</p>
          )}
        </>
      ) : <Prazno>Trener još ništa nije uradio u aplikaciji.</Prazno>}
    </Sekcija>
  )
}

const KORAK = 40

function Vremeplov({ a, danas }: { a: Aktivnost; danas: string }) {
  const [vrsta, setVrsta] = useState<string | null>(null)
  const [koliko, setKoliko] = useState(KORAK)

  const brojPoVrsti = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of a.radnje) m.set(r.vrsta ?? 'ostalo', (m.get(r.vrsta ?? 'ostalo') ?? 0) + 1)
    return [...m.entries()].sort((x, y) => y[1] - x[1])
  }, [a.radnje])

  const filtrirane = useMemo(
    () => a.radnje
      .filter((r) => !vrsta || (r.vrsta ?? 'ostalo') === vrsta)
      .sort((x, y) => (vremeMs(y.kad) ?? 0) - (vremeMs(x.kad) ?? 0)),
    [a.radnje, vrsta],
  )
  const prikazane = filtrirane.slice(0, koliko)
  const grupe = useMemo(() => {
    const g: { dan: string | null; radnje: Radnja[] }[] = []
    for (const r of prikazane) {
      const dan = kljucDana(r.kad)
      const posl = g[g.length - 1]
      if (posl && posl.dan === dan) posl.radnje.push(r)
      else g.push({ dan, radnje: [r] })
    }
    return g
  }, [prikazane])

  return (
    <Sekcija naslov="Sve radnje redom" desno={a.radnje.length ? `Poslednjih ${fmtInt(a.radnje.length)}` : undefined}>
      {a.radnje.length ? (
        <>
          <div className="-mx-1 mb-4 flex flex-wrap gap-2 px-1">
            <Cip aktivan={vrsta === null} onClick={() => { setVrsta(null); setKoliko(KORAK) }} broj={a.radnje.length}>Sve</Cip>
            {brojPoVrsti.map(([v, n]) => (
              <Cip key={v} aktivan={vrsta === v} onClick={() => { setVrsta(vrsta === v ? null : v); setKoliko(KORAK) }} broj={n}>{nazivVrste(v, true)}</Cip>
            ))}
          </div>
          <div className="space-y-5">
            {grupe.map((g, gi) => (
              <div key={`${g.dan}-${gi}`}>
                <div className="mb-1 flex items-baseline gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-foreground">{g.dan ? nazivDana(g.dan, danas) : 'Bez datuma'}</span>
                  <span className="text-[11px] text-muted-foreground">{mnozina(g.radnje.length, 'radnja', 'radnje', 'radnji')}</span>
                </div>
                <ol className="relative ml-1.5 border-l border-border pl-4">
                  {g.radnje.map((r, i) => {
                    const I = ikonaVrste(r.vrsta)
                    return (
                      <li key={i} className="relative flex min-h-10 items-start gap-3 py-2">
                        <span className="absolute -left-[21px] top-3 h-2 w-2 rounded-full bg-brand/70 ring-4 ring-card" />
                        <span className="w-11 shrink-0 pt-0.5 text-xs tabular-nums text-muted-foreground">{fmtSat(r.kad)}</span>
                        <I className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                        <div className="min-w-0 flex-1 text-sm">
                          <span className="text-foreground">{r.opis ?? nazivVrste(r.vrsta)}</span>
                          {r.klijent && (
                            r.klijent_id ? (
                              <Link to={`/vezbaci/${r.klijent_id}`} className="-my-2.5 ml-1.5 inline-flex min-h-10 items-center align-middle font-medium text-brand hover:underline">{r.klijent}</Link>
                            ) : <span className="ml-1.5 text-muted-foreground">{r.klijent}</span>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ol>
              </div>
            ))}
          </div>
          {filtrirane.length > koliko && (
            <button type="button" onClick={() => setKoliko((k) => k + KORAK)}
              className="mt-4 h-10 w-full rounded-lg border border-border text-sm font-medium text-muted-foreground hover:bg-muted/40 hover:text-foreground">
              Prikaži još ({fmtInt(filtrirane.length - koliko)})
            </button>
          )}
        </>
      ) : <Prazno>Nema zabeleženih radnji trenera.</Prazno>}
    </Sekcija>
  )
}
