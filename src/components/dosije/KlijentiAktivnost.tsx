// Klijenti trenera po aktivnosti: zbir na vrhu, filter po statusu, sortiranje; tabela na racunaru, kartice na telefonu.
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowUp, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { fmtInt, initials, nazivPlatforme } from '@/lib/format'
import { fmtDan, kadTermin, kljucDana, relativno, vremeMs } from '@/lib/aktivnost'
import type { KlijentAkt, KlijentiZbir, StatusKlijenta } from '@/lib/aktivnost'
import { Brojka, Prazno, mnozina, rsd } from '@/components/dosije/Delovi'
import { Cip } from '@/components/dosije/Grafikoni'

const STATUS: Record<StatusKlijenta, { t: string; vise: string; klasa: string; tacka: string }> = {
  aktivan: { t: 'Aktivan', vise: 'Aktivni', klasa: 'bg-green-50 text-green-700', tacka: 'bg-green-500' },
  usporava: { t: 'Usporava', vise: 'Usporavaju', klasa: 'bg-amber-50 text-amber-700', tacka: 'bg-amber-500' },
  neaktivan: { t: 'Neaktivan', vise: 'Neaktivni', klasa: 'bg-red-50 text-red-700', tacka: 'bg-red-500' },
  nikad: { t: 'Nikad', vise: 'Nikad aktivni', klasa: 'bg-muted text-muted-foreground', tacka: 'bg-muted-foreground/50' },
}
const RED_STATUSA: StatusKlijenta[] = ['aktivan', 'usporava', 'neaktivan', 'nikad']

const CLANARINA: Record<string, string> = {
  active: 'aktivna', expired: 'istekla', pending: 'čeka uplatu', cancelled: 'otkazana', canceled: 'otkazana', paused: 'pauzirana', used_up: 'potrošena', frozen: 'zamrznuta',
}
const NACIN: Record<string, string> = { online: 'online', uzivo: 'uživo', oba: 'uživo i online', hibrid: 'uživo i online' }

export function PilulaStatusa({ s }: { s: StatusKlijenta | null }) {
  if (!s) return <span className="text-xs text-muted-foreground">-</span>
  const x = STATUS[s]
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium', x.klasa)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', x.tacka)} />{x.t}
    </span>
  )
}

function Avatar({ k }: { k: KlijentAkt }) {
  return k.avatar
    ? <img src={k.avatar} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded-full object-cover" />
    : <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">{initials(k.ime, k.email)}</span>
}

function opisClanarine(c: KlijentAkt['clanarina'], sada: string | null, paket?: string | null): string {
  if (!c) return 'nema'
  const god = +(kljucDana(sada ?? new Date().toISOString()) ?? '').slice(0, 4)
  const delovi = [
    paket ?? null,
    c.status ? CLANARINA[c.status] ?? c.status : null,
    c.vazi_do ? `do ${c.vazi_do.length <= 10 ? fmtDan(c.vazi_do, god) : fmtDan(kljucDana(c.vazi_do), god)}` : null,
    c.preostalo != null ? `preostalo ${fmtInt(c.preostalo)}` : null,
  ].filter(Boolean)
  return delovi.length ? delovi.join(', ') : 'postoji'
}

type Kljuc = 'ime' | 'status' | 'aktivnost' | 't7' | 't30' | 'tuk' | 'ishrana' | 'poruke' | 'termin' | 'clanarina' | 'placeno'
const NAZIV_SORTA: Record<Kljuc, string> = {
  aktivnost: 'Aktivnost', ime: 'Ime', status: 'Status', t7: 'Treninzi 7 d', t30: 'Treninzi 30 d', tuk: 'Treninzi ukupno',
  ishrana: 'Ishrana 7 d', poruke: 'Poruke 30 d', termin: 'Sledeći termin', clanarina: 'Članarina do', placeno: 'Plaćeno',
}
// Podrazumevani smer: brojevi i datumi od najveceg, ime i sledeci termin od najmanjeg.
const RASTUCE: Kljuc[] = ['ime', 'status', 'termin']

export type IzDosijea = Map<string, { placeno: number | null; paket: string | null }>

export function KlijentiAktivnost({ klijenti, zbir, sada, dodatno }: {
  klijenti: KlijentAkt[]; zbir: KlijentiZbir; sada: string | null; dodatno?: IzDosijea
}) {
  const placeno = dodatno
  const nav = useNavigate()
  const [status, setStatus] = useState<StatusKlijenta | null>(null)
  const [sort, setSort] = useState<{ k: Kljuc; rast: boolean }>({ k: 'aktivnost', rast: false })

  const brojPoStatusu = useMemo(() => {
    const m: Record<string, number> = {}
    for (const k of klijenti) if (k.status) m[k.status] = (m[k.status] ?? 0) + 1
    return m
  }, [klijenti])

  const lista = useMemo(() => {
    const vrednost = (k: KlijentAkt): number | string | null => {
      switch (sort.k) {
        case 'ime': return (k.ime ?? k.email ?? '').toLocaleLowerCase('sr')
        case 'status': return k.status ? RED_STATUSA.indexOf(k.status) : null
        case 'aktivnost': return vremeMs(k.poslednja_aktivnost ?? k.poslednji_ulazak)
        case 't7': return k.treninzi_7d
        case 't30': return k.treninzi_30d
        case 'tuk': return k.treninzi_ukupno
        case 'ishrana': return k.ishrana_dana_7d
        case 'poruke': return k.poruke_klijent_30d == null && k.poruke_trener_30d == null ? null : (k.poruke_klijent_30d ?? 0) + (k.poruke_trener_30d ?? 0)
        case 'termin': return vremeMs(k.sledeci_termin)
        case 'clanarina': return vremeMs(k.clanarina?.vazi_do)
        case 'placeno': return placeno?.get(k.id)?.placeno ?? null
      }
    }
    return klijenti
      .filter((k) => !status || k.status === status)
      .map((k) => ({ k, v: vrednost(k) }))
      .sort((x, y) => {
        // Prazne vrednosti uvek idu na kraj, bez obzira na smer.
        if (x.v == null && y.v == null) return 0
        if (x.v == null) return 1
        if (y.v == null) return -1
        const r = typeof x.v === 'string' && typeof y.v === 'string' ? x.v.localeCompare(y.v, 'sr') : (x.v as number) - (y.v as number)
        return sort.rast ? r : -r
      })
      .map((x) => x.k)
  }, [klijenti, status, sort, placeno])

  const sortiraj = (k: Kljuc) => setSort((s) => (s.k === k ? { k, rast: !s.rast } : { k, rast: RASTUCE.includes(k) }))
  const ukupno = zbir.ukupno ?? klijenti.length

  if (!klijenti.length) return <Prazno>Trener još nema nijednog klijenta.</Prazno>

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Brojka vrednost={fmtInt(ukupno)} oznaka="Klijenata" istaknuto
          dodatno={zbir.u_aplikaciji != null ? `${fmtInt(zbir.u_aplikaciji)} koristi aplikaciju` : undefined} />
        <Brojka vrednost={fmtInt(zbir.aktivni_7d)} oznaka="Aktivnih u 7 dana"
          dodatno={zbir.aktivni_30d != null ? `${fmtInt(zbir.aktivni_30d)} u 30 dana` : undefined} />
        <Brojka vrednost={fmtInt(zbir.treninzi_7d)} oznaka="Treninga u 7 dana"
          dodatno={zbir.treninzi_30d != null ? `${fmtInt(zbir.treninzi_30d)} u 30 dana` : undefined} />
        <Brojka vrednost={fmtInt(zbir.nikad)} oznaka="Nikad aktivnih" dodatno="Povezani, ali bez ijedne aktivnosti" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Cip aktivan={status === null} onClick={() => setStatus(null)} broj={klijenti.length}>Svi</Cip>
        {RED_STATUSA.filter((s) => brojPoStatusu[s]).map((s) => (
          <Cip key={s} aktivan={status === s} onClick={() => setStatus(status === s ? null : s)} broj={brojPoStatusu[s]}>
            <span className={cn('h-1.5 w-1.5 rounded-full', STATUS[s].tacka)} />{STATUS[s].vise}
          </Cip>
        ))}
        <label className="ml-auto flex items-center gap-2 text-xs text-muted-foreground lg:hidden">
          Redosled
          <select value={sort.k}
            onChange={(e) => { const k = e.target.value as Kljuc; setSort({ k, rast: RASTUCE.includes(k) }) }}
            className="h-10 max-w-[11rem] rounded-lg border border-input bg-muted px-2 text-sm text-foreground">
            {(Object.keys(NAZIV_SORTA) as Kljuc[]).filter((k) => k !== 'placeno' || placeno).map((k) => <option key={k} value={k}>{NAZIV_SORTA[k]}</option>)}
          </select>
        </label>
      </div>

      {lista.length === 0 && <Prazno>Nijedan klijent nema ovaj status.</Prazno>}

      {/* Telefon i tablet: kartice */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:hidden">
        {lista.map((k) => <KarticaKlijenta key={k.id} k={k} sada={sada} iz={placeno?.get(k.id)} />)}
      </div>

      {/* Racunar: tabela */}
      {lista.length > 0 && (
        <div className="hidden overflow-x-auto rounded-lg border border-border lg:block">
          <table className="w-full min-w-[1080px] whitespace-nowrap text-sm">
            <thead>
              <tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                <Zaglavlje k="ime" sort={sort} sortiraj={sortiraj}>Klijent</Zaglavlje>
                <Zaglavlje k="status" sort={sort} sortiraj={sortiraj}>Status</Zaglavlje>
                <th className="px-3 py-2 font-medium">Aplikacija</th>
                <Zaglavlje k="aktivnost" sort={sort} sortiraj={sortiraj}>Aktivnost</Zaglavlje>
                <Zaglavlje k="t7" sort={sort} sortiraj={sortiraj} desno>Tr. 7 d</Zaglavlje>
                <Zaglavlje k="t30" sort={sort} sortiraj={sortiraj} desno>30 d</Zaglavlje>
                <Zaglavlje k="tuk" sort={sort} sortiraj={sortiraj} desno>Ukupno</Zaglavlje>
                <Zaglavlje k="ishrana" sort={sort} sortiraj={sortiraj} desno>Ishrana 7 d</Zaglavlje>
                <Zaglavlje k="poruke" sort={sort} sortiraj={sortiraj} desno>Poruke 30 d</Zaglavlje>
                <Zaglavlje k="termin" sort={sort} sortiraj={sortiraj}>Sledeći termin</Zaglavlje>
                <Zaglavlje k="clanarina" sort={sort} sortiraj={sortiraj}>Članarina</Zaglavlje>
                {placeno && <Zaglavlje k="placeno" sort={sort} sortiraj={sortiraj} desno>Plaćeno</Zaglavlje>}
                <th className="w-6" />
              </tr>
            </thead>
            <tbody>
              {lista.map((k) => (
                <tr key={k.id} className="cursor-pointer border-b border-border/60 align-middle last:border-0 hover:bg-muted/40" onClick={() => nav(`/vezbaci/${k.id}`)}>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2.5">
                      <Avatar k={k} />
                      <div className="min-w-0">
                        <Link to={`/vezbaci/${k.id}`} onClick={(e) => e.stopPropagation()} className="block max-w-[14rem] truncate font-medium text-foreground hover:underline">{k.ime ?? 'Bez imena'}</Link>
                        <div className="max-w-[14rem] truncate text-xs text-muted-foreground">
                          {[k.nacin_rada ? NACIN[k.nacin_rada] ?? k.nacin_rada : null, k.povezan_od ? `od ${fmtDan(kljucDana(k.povezan_od), +(kljucDana(sada) ?? '0').slice(0, 4))}` : null].filter(Boolean).join(' · ') || k.email}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2"><PilulaStatusa s={k.status} /></td>
                  <td className="px-3 py-2 text-xs">
                    {k.u_aplikaciji ? <span className="text-foreground">{nazivPlatforme(k.platforma) === '-' ? 'da' : nazivPlatforme(k.platforma)}</span> : <span className="text-muted-foreground">nije</span>}
                  </td>
                  <td className="px-3 py-2 text-xs">
                    <div className="text-foreground">{k.poslednja_aktivnost || k.poslednji_ulazak ? relativno(k.poslednja_aktivnost ?? k.poslednji_ulazak, sada) : 'nikad'}</div>
                    <div className="text-muted-foreground">trening {k.poslednji_trening ? relativno(k.poslednji_trening, sada) : 'nikad'}</div>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-foreground">{fmtInt(k.treninzi_7d)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-foreground">{fmtInt(k.treninzi_30d)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{fmtInt(k.treninzi_ukupno)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{k.ishrana_dana_7d != null ? <>{fmtInt(k.ishrana_dana_7d)}<span className="text-muted-foreground">/7</span></> : '-'}</td>
                  <td className="px-3 py-2 text-right text-xs tabular-nums">
                    <div className="text-foreground">{fmtInt(k.poruke_klijent_30d)} <span className="text-muted-foreground">klijent</span></div>
                    <div className="text-foreground">{fmtInt(k.poruke_trener_30d)} <span className="text-muted-foreground">trener</span></div>
                  </td>
                  <td className="px-3 py-2 text-xs">{k.sledeci_termin ? kadTermin(k.sledeci_termin, sada) : <span className="text-muted-foreground">nema</span>}</td>
                  <td className="min-w-[10rem] max-w-[14rem] whitespace-normal px-3 py-2 text-xs text-muted-foreground">{opisClanarine(k.clanarina, sada, placeno?.get(k.id)?.paket)}</td>
                  {placeno && <td className="px-3 py-2 text-right text-xs tabular-nums">{rsd(placeno.get(k.id)?.placeno ?? null)}</td>}
                  <td className="pr-2"><ChevronRight className="h-4 w-4 text-muted-foreground" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function Zaglavlje({ k, sort, sortiraj, desno, children }: { k: Kljuc; sort: { k: Kljuc; rast: boolean }; sortiraj: (k: Kljuc) => void; desno?: boolean; children: ReactNode }) {
  const aktivno = sort.k === k
  const S = sort.rast ? ArrowUp : ArrowDown
  return (
    <th className={cn('px-1 py-1 font-medium', desno && 'text-right')} aria-sort={aktivno ? (sort.rast ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => sortiraj(k)}
        className={cn('inline-flex h-9 items-center gap-1 rounded-md px-2 uppercase tracking-wider hover:text-foreground', aktivno && 'text-foreground')}>
        {children}
        {aktivno && <S className="h-3 w-3" />}
      </button>
    </th>
  )
}

function Polje({ oznaka, children, ispod }: { oznaka: string; children: ReactNode; ispod?: string }) {
  return (
    <div className="min-w-0">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{oznaka}</div>
      <div className="truncate text-sm tabular-nums text-foreground">{children}</div>
      {ispod && <div className="truncate text-[10px] text-muted-foreground/80">{ispod}</div>}
    </div>
  )
}

function KarticaKlijenta({ k, sada, iz }: { k: KlijentAkt; sada: string | null; iz?: { placeno: number | null; paket: string | null } }) {
  const poslednje = k.poslednja_aktivnost ?? k.poslednji_ulazak
  return (
    <Link to={`/vezbaci/${k.id}`} className="block min-w-0 rounded-xl border border-border bg-background/30 p-3 transition-colors hover:bg-muted/40 active:bg-muted/50">
      <div className="flex items-center gap-3">
        <Avatar k={k} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium text-foreground">{k.ime ?? 'Bez imena'}</div>
          <div className="truncate text-xs text-muted-foreground">
            {k.u_aplikaciji ? (nazivPlatforme(k.platforma) === '-' ? 'u aplikaciji' : nazivPlatforme(k.platforma)) : 'nije u aplikaciji'}
            {' · '}{poslednje ? `aktivan ${relativno(poslednje, sada)}` : 'nikad aktivan'}
          </div>
        </div>
        <PilulaStatusa s={k.status} />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border/60 pt-3">
        <Polje oznaka="Treninzi" ispod="7 d / 30 d / uk.">
          {fmtInt(k.treninzi_7d)}<span className="text-muted-foreground"> / {fmtInt(k.treninzi_30d)} / {fmtInt(k.treninzi_ukupno)}</span>
        </Polje>
        <Polje oznaka="Ishrana 7 d">{k.ishrana_dana_7d != null ? mnozina(k.ishrana_dana_7d, 'dan', 'dana', 'dana') : '-'}</Polje>
        <Polje oznaka="Poruke 30 d" ispod="klijent / trener">{fmtInt(k.poruke_klijent_30d)}<span className="text-muted-foreground"> / {fmtInt(k.poruke_trener_30d)}</span></Polje>
      </div>
      <div className="mt-2 space-y-0.5 text-xs text-muted-foreground">
        <div>Trening: <span className="text-foreground">{k.poslednji_trening ? relativno(k.poslednji_trening, sada) : 'nikad'}</span></div>
        <div>Sledeći termin: <span className="text-foreground">{k.sledeci_termin ? kadTermin(k.sledeci_termin, sada) : 'nema'}</span></div>
        <div className="truncate">Članarina: <span className="text-foreground">{opisClanarine(k.clanarina, sada, iz?.paket)}</span>{iz?.placeno ? <> · plaćeno <span className="text-foreground">{rsd(iz.placeno)}</span></> : null}</div>
      </div>
    </Link>
  )
}
