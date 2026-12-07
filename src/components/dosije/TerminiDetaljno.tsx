// Termini trenera u detalje: predstojeci po danima, prosli sa otkazivanjima, nedeljni grafikon, dan x sat, raspored, lista cekanja.
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { fmtInt } from '@/lib/format'
import { DANI_PUNO, danasIz, fmtDan, fmtDanSat, jeOtkazan, kratkoVreme, nazivDana, razlikaDana, relativno } from '@/lib/aktivnost'
import type { Aktivnost, CekanjeRed, RasporedRed, Termin } from '@/lib/aktivnost'
import { Brojka, Oznaka, Prazno, Sekcija, mnozina } from '@/components/dosije/Delovi'
import { NedeljniStubici, SatMapa } from '@/components/dosije/Grafikoni'

const STATUS_TERMINA: Record<string, { t: string; ton: 'siva' | 'zelena' | 'zuta' | 'crvena' | 'ljubicasta' }> = {
  attended: { t: 'došao', ton: 'zelena' },
  completed: { t: 'održan', ton: 'zelena' },
  no_show: { t: 'nije došao', ton: 'crvena' },
  cancelled: { t: 'otkazano', ton: 'siva' },
  canceled: { t: 'otkazano', ton: 'siva' },
  pending: { t: 'čeka potvrdu', ton: 'zuta' },
  waitlist: { t: 'lista čekanja', ton: 'zuta' },
}
const TIHI = new Set(['booked', 'confirmed', 'scheduled', 'active', 'zakazan'])

function OznakaTermina({ t }: { t: Termin }) {
  if (t.kasno_otkazano) return <Oznaka ton="zuta">kasno otkazano</Oznaka>
  if (!t.status || TIHI.has(t.status)) return null
  const s = STATUS_TERMINA[t.status] ?? { t: t.status, ton: 'siva' as const }
  return <Oznaka ton={s.ton}>{s.t}</Oznaka>
}

const poRedu = (x: Termin, y: Termin) => `${x.datum ?? ''}${x.vreme ?? ''}`.localeCompare(`${y.datum ?? ''}${y.vreme ?? ''}`)

function RedTermina({ t, sada, danas, saDanom = false }: { t: Termin; sada: string | null; danas: string; saDanom?: boolean }) {
  const otkazan = jeOtkazan(t)
  const ime = t.klijent ?? (t.gost ? t.gost : null)
  const sadrzaj = (
    <>
      <span className={cn('shrink-0 tabular-nums', saDanom ? 'w-[5.5rem] text-xs' : 'w-12 text-sm font-medium', otkazan ? 'text-muted-foreground line-through' : 'text-foreground')}>
        {saDanom && t.datum ? <span className="block text-muted-foreground">{nazivDana(t.datum.slice(0, 10), danas, true)}</span> : null}
        {kratkoVreme(t.vreme) || '-'}
      </span>
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: t.boja ?? 'var(--muted-foreground)' }} />
      <span className="min-w-0 flex-1">
        <span className={cn('block truncate text-sm', otkazan ? 'text-muted-foreground' : 'text-foreground')}>
          {ime ?? <span className="text-muted-foreground">Slobodno mesto</span>}
          {!t.klijent && t.gost && <span className="ml-1.5 text-xs text-muted-foreground">gost</span>}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {[t.vrsta, t.trajanje ? `${fmtInt(t.trajanje)} min` : null, t.clanarina_id ? 'iz članarine' : null].filter(Boolean).join(' · ')}
          {t.otkazano_u && <> · otkazano {fmtDanSat(t.otkazano_u, sada)}</>}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1"><OznakaTermina t={t} />{t.klijent_id && <ChevronRight className="h-4 w-4 text-muted-foreground" />}</span>
    </>
  )
  const klase = 'flex min-h-12 items-center gap-3 px-1 py-2'
  return t.klijent_id
    ? <Link to={`/vezbaci/${t.klijent_id}`} className={cn(klase, 'rounded-lg hover:bg-muted/40')}>{sadrzaj}</Link>
    : <div className={klase}>{sadrzaj}</div>
}

const DANA_UNAPRED = 14

function Predstojeci({ termini, danas, sada }: { termini: Termin[]; danas: string; sada: string | null }) {
  const [sve, setSve] = useState(false)
  const sortirani = useMemo(() => [...termini].filter((t) => t.datum).sort(poRedu), [termini])
  const grupe = useMemo(() => {
    const m = new Map<string, Termin[]>()
    for (const t of sortirani) {
      const k = (t.datum as string).slice(0, 10)
      if (!sve && razlikaDana(danas, k) >= DANA_UNAPRED) continue
      m.set(k, [...(m.get(k) ?? []), t])
    }
    return [...m.entries()]
  }, [sortirani, sve, danas])
  const skriveno = sortirani.filter((t) => razlikaDana(danas, (t.datum as string).slice(0, 10)) >= DANA_UNAPRED).length

  if (!sortirani.length) return <Prazno>Nema zakazanih termina unapred.</Prazno>
  return (
    <div>
      {grupe.length === 0 && <p className="py-3 text-sm text-muted-foreground">U naredne dve nedelje nema termina.</p>}
      <div className="space-y-4">
        {grupe.map(([dan, ts]) => {
          const aktivnih = ts.filter((t) => !jeOtkazan(t)).length
          return (
            <div key={dan}>
              <div className="flex items-baseline justify-between gap-2 border-b border-border py-1.5">
                <span className={cn('text-sm font-semibold', dan === danas ? 'text-brand' : 'text-foreground')}>{nazivDana(dan, danas)}</span>
                <span className="text-xs text-muted-foreground">{mnozina(aktivnih, 'termin', 'termina', 'termina')}</span>
              </div>
              <div className="divide-y divide-border/50">{ts.map((t, i) => <RedTermina key={t.id ?? i} t={t} sada={sada} danas={danas} />)}</div>
            </div>
          )
        })}
      </div>
      {skriveno > 0 && (
        <button type="button" onClick={() => setSve((s) => !s)}
          className="mt-3 h-10 w-full rounded-lg border border-border text-sm font-medium text-muted-foreground hover:bg-muted/40 hover:text-foreground">
          {sve ? 'Prikaži samo naredne dve nedelje' : `Prikaži i kasnije (${fmtInt(skriveno)})`}
        </button>
      )}
    </div>
  )
}

const KORAK = 30

function Prosli({ termini, sada, danas }: { termini: Termin[]; sada: string | null; danas: string }) {
  const [filter, setFilter] = useState<'sve' | 'otkazani'>('sve')
  const [koliko, setKoliko] = useState(KORAK)
  const lista = useMemo(() => [...termini].sort((x, y) => poRedu(y, x)).filter((t) => filter === 'sve' || jeOtkazan(t)), [termini, filter])
  if (!termini.length) return <Prazno>Nema prošlih termina.</Prazno>
  const otkazanih = termini.filter(jeOtkazan).length
  return (
    <div>
      <div className="mb-2 inline-flex rounded-lg border border-border p-0.5" role="tablist">
        {([['sve', `Svi (${fmtInt(termini.length)})`], ['otkazani', `Otkazani (${fmtInt(otkazanih)})`]] as const).map(([k, n]) => (
          <button key={k} type="button" role="tab" aria-selected={filter === k} onClick={() => { setFilter(k); setKoliko(KORAK) }}
            className={cn('h-10 rounded-md px-3 text-xs font-medium sm:h-9', filter === k ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:text-foreground')}>
            {n}
          </button>
        ))}
      </div>
      {lista.length ? (
        <div className="divide-y divide-border/50">{lista.slice(0, koliko).map((t, i) => <RedTermina key={t.id ?? i} t={t} sada={sada} danas={danas} saDanom />)}</div>
      ) : <Prazno>Nijedan termin nije otkazan.</Prazno>}
      {lista.length > koliko && (
        <button type="button" onClick={() => setKoliko((k) => k + KORAK)}
          className="mt-3 h-10 w-full rounded-lg border border-border text-sm font-medium text-muted-foreground hover:bg-muted/40 hover:text-foreground">
          Prikaži još ({fmtInt(lista.length - koliko)})
        </button>
      )}
    </div>
  )
}

const STATUS_CEKANJA: Record<string, string> = { waiting: 'čeka', notified: 'obavešten', offered: 'ponuđeno mesto', accepted: 'prihvatio', expired: 'isteklo', cancelled: 'odustao' }

function ListaCekanja({ redovi, danas, sada }: { redovi: CekanjeRed[]; danas: string; sada: string | null }) {
  if (!redovi.length) return <Prazno>Niko nije na listi čekanja.</Prazno>
  return (
    <ul className="divide-y divide-border/50">
      {redovi.map((r, i) => (
        <li key={i} className="flex min-h-11 items-center gap-3 py-2 text-sm">
          <span className="w-[5.5rem] shrink-0 text-xs tabular-nums">
            <span className="block text-muted-foreground">{r.datum ? nazivDana(r.datum.slice(0, 10), danas, true) : '-'}</span>
            <span className="text-foreground">{kratkoVreme(r.vreme)}</span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-foreground">{r.klijent ?? 'Bez imena'}</span>
            {r.napravljeno && <span className="block text-xs text-muted-foreground">prijavio se {relativno(r.napravljeno, sada)}</span>}
          </span>
          {r.status && <Oznaka ton={r.status === 'waiting' ? 'zuta' : 'siva'}>{STATUS_CEKANJA[r.status] ?? r.status}</Oznaka>}
        </li>
      ))}
    </ul>
  )
}

// Nedeljni raspored (dan 0 = ponedeljak ... 6 = nedelja), svih sedam dana.
export function RasporedNedelje({ redovi }: { redovi: RasporedRed[] }) {
  if (!redovi.length) return <Prazno>Nema stalnog rasporeda.</Prazno>
  return (
    <div className="divide-y divide-border/50 text-sm">
      {DANI_PUNO.map((naziv, i) => {
        const dan = redovi.filter((r) => r.dan === i).sort((x, y) => (x.vreme ?? '').localeCompare(y.vreme ?? ''))
        return (
          <div key={naziv} className="flex min-h-10 items-center gap-3 py-1.5">
            <span className="w-20 shrink-0 capitalize text-muted-foreground sm:w-24">{naziv}</span>
            {dan.length ? (
              <span className="flex flex-wrap gap-1">
                {dan.map((r, j) => (
                  <span key={j} className={cn('rounded bg-muted px-1.5 py-0.5 text-xs tabular-nums', r.aktivan ? 'text-foreground' : 'text-muted-foreground line-through')}>
                    {kratkoVreme(r.vreme)}{r.vrsta ? ` ${r.vrsta}` : ''}
                  </span>
                ))}
              </span>
            ) : <span className="text-xs text-muted-foreground/70">bez termina</span>}
          </div>
        )
      })}
    </div>
  )
}

export function TerminiDetaljno({ a }: { a: Aktivnost }) {
  const danas = danasIz(a)
  const te = a.termini
  const aktivniUnapred = te.predstojeci.filter((t) => !jeOtkazan(t))
  const narednih7 = aktivniUnapred.filter((t) => t.datum && razlikaDana(danas, t.datum.slice(0, 10)) < 7).length
  const ukupno = te.ukupno ?? te.predstojeci.length + te.prosli.length
  const otkazano = te.otkazano_ukupno ?? te.prosli.filter(jeOtkazan).length
  const kasno = te.kasno_otkazano_ukupno ?? te.prosli.filter((t) => t.kasno_otkazano).length
  const god = +danas.slice(0, 4)
  const datum = (x: string | null) => (x ? (x.length <= 10 ? fmtDan(x, god) : fmtDanSat(x, a.sada).split(' ')[0]) : null)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Brojka vrednost={fmtInt(ukupno)} oznaka="Termina ukupno" istaknuto
          dodatno={te.prvi_termin ? `od ${datum(te.prvi_termin)} do ${datum(te.poslednji_termin) ?? 'danas'}` : 'Nijedan termin'} />
        <Brojka vrednost={fmtInt(aktivniUnapred.length)} oznaka="Zakazano unapred" dodatno={`${fmtInt(narednih7)} u narednih 7 dana`} />
        <Brojka vrednost={fmtInt(otkazano)} oznaka="Otkazano"
          dodatno={`${fmtInt(kasno)} kasno${ukupno ? `, ${Math.round((otkazano / ukupno) * 100)}% svih` : ''}`} />
        <Brojka vrednost={fmtInt(te.gosti_ukupno)} oznaka="Termina sa gostom" dodatno="Gost nema nalog u aplikaciji" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Sekcija naslov="Predstojeći termini" desno={aktivniUnapred.length ? mnozina(aktivniUnapred.length, 'termin', 'termina', 'termina') : undefined}>
          <Predstojeci termini={te.predstojeci} danas={danas} sada={a.sada} />
        </Sekcija>
        <div className="space-y-6">
          <Sekcija naslov="Lista čekanja" desno={te.lista_cekanja.length ? mnozina(te.lista_cekanja.length, 'osoba', 'osobe', 'osoba') : undefined}>
            <ListaCekanja redovi={te.lista_cekanja} danas={danas} sada={a.sada} />
          </Sekcija>
          <Sekcija naslov="Termini po nedeljama" desno="12 unazad, 4 unapred">
            {te.nedeljno.length ? <NedeljniStubici nedelje={te.nedeljno} danas={danas} /> : <Prazno>Nema termina po nedeljama.</Prazno>}
          </Sekcija>
        </div>
      </div>

      <Sekcija naslov="Kada drži termine" desno="Dan i sat početka, beogradsko vreme">
        <SatMapa podaci={te.po_danu_sat} jedinica={(n) => mnozina(n, 'termin', 'termina', 'termina')}
          prazno={<Prazno>Nema termina, pa se ne vidi kada ih drži.</Prazno>} />
      </Sekcija>

      <Sekcija naslov="Prošli termini" desno="Najnoviji prvi">
        <Prosli termini={te.prosli} sada={a.sada} danas={danas} />
      </Sekcija>
    </div>
  )
}
