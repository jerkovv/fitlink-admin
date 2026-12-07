// Zajednicki delovi dosijea trenera i vezbaca (admin_trener_dosije, admin_vezbac_dosije).
import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import { ChevronDown, ChevronRight, Link2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { fmtInt } from '@/lib/format'

export type Serija = { br: number; ponavljanja: string | number | null; kg: number | null; odmor: number | null; tip: string | null }
export type VezbaPlan = {
  naziv: string | null; misic: string | null; oprema?: string | null
  serija: number | null; ponavljanja: string | null; kg: number | null; odmor: number | null
  minuta: number | null; superset: number | null; kg_po_ruci: boolean | null; napomena: string | null
  serije: Serija[]
}
export type DanPrograma = { dan: number; naziv: string | null; napomena: string | null; vezbe: VezbaPlan[] }
export type Stavka = { namirnica: string | null; grama: number; kcal: number; proteini: number; ugljeni: number; masti: number }
export type Obrok = { naziv: string | null; vreme: string | null; stavke: Stavka[] }
export type DanIshrane = { dan: number; naziv: string | null; obroci: Obrok[] }

export const DANI_U_NEDELJI = ['Ponedeljak', 'Utorak', 'Sreda', 'Četvrtak', 'Petak', 'Subota', 'Nedelja']

export function Sekcija({ naslov, desno, children, className }: { naslov: string; desno?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={cn('min-w-0 p-4 sm:p-5', className)}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 sm:mb-4">
        <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-muted-foreground">{naslov}</h2>
        {desno && <div className="text-xs text-muted-foreground">{desno}</div>}
      </div>
      {children}
    </Card>
  )
}

export function Brojka({ vrednost, oznaka, dodatno, istaknuto }: { vrednost: ReactNode; oznaka: string; dodatno?: ReactNode; istaknuto?: boolean }) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-background/40 p-3 sm:p-4">
      <div className={cn('break-words font-display text-xl font-bold tabular-nums sm:text-2xl', istaknuto ? 'text-brand' : 'text-foreground')}>{vrednost}</div>
      <div className="mt-0.5 text-xs text-muted-foreground">{oznaka}</div>
      {dodatno && <div className="mt-1 text-xs text-muted-foreground/80">{dodatno}</div>}
    </div>
  )
}

export function Prazno({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">{children}</div>
}

export function Tabovi<T extends string>({ tabovi, aktivan, promeni }: { tabovi: { id: T; naziv: string; broj?: number }[]; aktivan: T; promeni: (t: T) => void }) {
  return (
    // Jedan red koji se lista u stranu (nikad u vise redova); na telefonu ide od ivice do ivice ekrana.
    <div
      className="-mx-4 mb-5 flex gap-1 overflow-x-auto overflow-y-hidden overscroll-x-contain border-b border-border px-4 [scrollbar-width:none] sm:mx-0 sm:mb-6 sm:px-0 [&::-webkit-scrollbar]:hidden"
      role="tablist"
    >
      {tabovi.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={aktivan === t.id}
          onClick={(e) => {
            promeni(t.id)
            // Izabran jezicak koji je bio delom van ekrana dovuci u vidno polje.
            e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' })
          }}
          className={cn(
            '-mb-px flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors md:min-h-0',
            aktivan === t.id ? 'border-brand text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          {t.naziv}
          {typeof t.broj === 'number' && (
            <span className="rounded-full bg-muted px-1.5 py-0.5 text-[11px] tabular-nums text-muted-foreground">{fmtInt(t.broj)}</span>
          )}
        </button>
      ))}
    </div>
  )
}

export function Oznaka({ children, ton = 'siva' }: { children: ReactNode; ton?: 'siva' | 'zelena' | 'zuta' | 'crvena' | 'ljubicasta' }) {
  const boje = {
    siva: 'bg-muted text-muted-foreground',
    zelena: 'bg-green-50 text-green-700',
    zuta: 'bg-amber-50 text-amber-700',
    crvena: 'bg-red-50 text-red-700',
    ljubicasta: 'bg-accent text-accent-foreground',
  }[ton]
  return <span className={cn('inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium', boje)}>{children}</span>
}

// Sklopivi red: naslov uvek vidljiv, sadrzaj na klik.
export function Sklopivo({ naslov, podnaslov, desno, children, otvoreno = false }: { naslov: ReactNode; podnaslov?: ReactNode; desno?: ReactNode; children: ReactNode; otvoreno?: boolean }) {
  const [otvoren, setOtvoren] = useState(otvoreno)
  return (
    <div className="rounded-xl border border-border bg-background/30">
      <button type="button" onClick={() => setOtvoren((o) => !o)} aria-expanded={otvoren}
        className="flex min-h-12 w-full items-center gap-3 px-3 py-3 text-left sm:px-4">
        {otvoren ? <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
        {/* Telefon: desni deo ide ispod naslova, da naslov ne bude odsecen. */}
        <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
          <div className="min-w-0 flex-1">
            <div className="break-words font-medium text-foreground sm:truncate">{naslov}</div>
            {podnaslov && <div className="mt-0.5 text-xs text-muted-foreground">{podnaslov}</div>}
          </div>
          {desno && <div className="text-xs text-muted-foreground sm:shrink-0 sm:text-right">{desno}</div>}
        </div>
      </button>
      {otvoren && <div className="border-t border-border px-3 py-3 sm:px-4 sm:py-4">{children}</div>}
    </div>
  )
}

const tipSerije = (t: string | null) =>
  t === 'warmup' ? 'Zagrevanje' : t === 'drop' ? 'Drop' : t === 'failure' ? 'Do otkaza' : t && t !== 'normal' ? t : null

export function ProgramDani({ dani }: { dani: DanPrograma[] }) {
  if (!dani.length) return <Prazno>Program nema nijedan dan.</Prazno>
  return (
    <div className="space-y-4">
      {dani.map((d) => (
        <div key={d.dan}>
          <div className="mb-2 flex flex-wrap items-baseline gap-2">
            <span className="font-display font-semibold text-foreground">Dan {d.dan}{d.naziv ? `: ${d.naziv}` : ''}</span>
            <span className="text-xs text-muted-foreground">{mnozina(d.vezbe.length, 'vežba', 'vežbe', 'vežbi')}</span>
          </div>
          {d.napomena && <p className="mb-2 text-xs text-muted-foreground">{d.napomena}</p>}
          {d.vezbe.length === 0 ? (
            <Prazno>Dan je prazan.</Prazno>
          ) : (
            <>
            {/* Telefon: vezba po kartici, serije se prelamaju ispod naziva. */}
            <div className="space-y-2 md:hidden">
              {d.vezbe.map((v, i) => (
                <div key={i} className="rounded-lg border border-border p-3">
                  <div className="flex items-center gap-1.5 font-medium text-foreground">
                    {v.superset != null && <Link2 className="h-3.5 w-3.5 shrink-0 text-brand" aria-label={`Superset ${v.superset}`} />}
                    <span className="min-w-0 break-words">{v.naziv ?? 'Nepoznata vežba'}</span>
                  </div>
                  {([v.misic, v.oprema].some(Boolean) || v.kg_po_ruci) && (
                    <div className="text-xs text-muted-foreground">
                      {[v.misic, v.oprema].filter(Boolean).join(', ')}
                      {v.kg_po_ruci ? ' · kg po ruci' : ''}
                    </div>
                  )}
                  <div className="mt-2 text-sm tabular-nums">
                    <SerijeVezbe v={v} />
                  </div>
                  {(v.serije[0]?.odmor ?? v.odmor) || v.napomena ? (
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {(v.serije[0]?.odmor ?? v.odmor) ? <span className="tabular-nums">odmor {v.serije[0]?.odmor ?? v.odmor} s</span> : null}
                      {v.napomena ? <span>{v.napomena}</span> : null}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
            <div className="hidden overflow-x-auto rounded-lg border border-border md:block">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                    <th className="px-3 py-2 font-medium">Vežba</th>
                    <th className="px-3 py-2 font-medium">Serije</th>
                    <th className="px-3 py-2 font-medium">Odmor</th>
                    <th className="px-3 py-2 font-medium">Napomena</th>
                  </tr>
                </thead>
                <tbody>
                  {d.vezbe.map((v, i) => (
                    <tr key={i} className="border-b border-border/60 align-top last:border-0">
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1.5 font-medium text-foreground">
                          {v.superset != null && <Link2 className="h-3.5 w-3.5 text-brand" aria-label={`Superset ${v.superset}`} />}
                          {v.naziv ?? 'Nepoznata vežba'}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {[v.misic, v.oprema].filter(Boolean).join(', ')}
                          {v.kg_po_ruci ? ' · kg po ruci' : ''}
                        </div>
                      </td>
                      <td className="px-3 py-2 tabular-nums">
                        <SerijeVezbe v={v} />
                      </td>
                      <td className="px-3 py-2 tabular-nums text-muted-foreground">
                        {(v.serije[0]?.odmor ?? v.odmor) ? `${v.serije[0]?.odmor ?? v.odmor} s` : '-'}
                      </td>
                      <td className="px-3 py-2 text-xs text-muted-foreground">{v.napomena ?? ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>
      ))}
    </div>
  )
}

function SerijeVezbe({ v }: { v: VezbaPlan }) {
  if (v.minuta) return <span>{v.minuta} min</span>
  if (!v.serije.length) return <span>{v.serija ?? '-'} × {v.ponavljanja ?? '-'}{v.kg != null ? ` · ${v.kg} kg` : ''}</span>
  return (
    <div className="flex flex-wrap gap-1">
      {v.serije.map((s) => (
        <span key={s.br} className="rounded bg-muted px-1.5 py-0.5 text-xs" title={tipSerije(s.tip) ?? undefined}>
          {s.ponavljanja ?? '-'}{s.kg != null ? ` × ${s.kg} kg` : ''}
          {tipSerije(s.tip) ? <span className="ml-1 text-brand">{tipSerije(s.tip)}</span> : null}
        </span>
      ))}
    </div>
  )
}

const zbir = (stavke: Stavka[], k: keyof Pick<Stavka, 'kcal' | 'proteini' | 'ugljeni' | 'masti'>) =>
  stavke.reduce((a, s) => a + (Number(s[k]) || 0), 0)

export function Makroi({ kcal, p, u, m }: { kcal: number; p: number; u: number; m: number }) {
  return (
    <span className="tabular-nums">
      <span className="text-foreground">{fmtInt(kcal)} kcal</span>
      <span className="text-muted-foreground"> · P {fmtInt(p)} · U {fmtInt(u)} · M {fmtInt(m)}</span>
    </span>
  )
}

export function IshranaDani({ dani }: { dani: DanIshrane[] }) {
  if (!dani.length) return <Prazno>Plan nema nijedan dan.</Prazno>
  return (
    <div className="space-y-5">
      {dani.map((d) => {
        const sve = d.obroci.flatMap((o) => o.stavke)
        return (
          <div key={d.dan}>
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-display font-semibold text-foreground">Dan {d.dan}{d.naziv ? `: ${d.naziv}` : ''}</span>
              <span className="text-xs"><Makroi kcal={zbir(sve, 'kcal')} p={zbir(sve, 'proteini')} u={zbir(sve, 'ugljeni')} m={zbir(sve, 'masti')} /></span>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {d.obroci.map((o, i) => (
                <div key={i} className="rounded-lg border border-border p-3">
                  <div className="mb-2 flex items-baseline justify-between gap-2">
                    <span className="font-medium text-foreground">{o.naziv ?? `Obrok ${i + 1}`}</span>
                    <span className="text-xs text-muted-foreground">{o.vreme ?? ''}</span>
                  </div>
                  {o.stavke.length === 0 ? (
                    <div className="text-xs text-muted-foreground">Bez namirnica</div>
                  ) : (
                    <ul className="space-y-1 text-sm">
                      {o.stavke.map((s, j) => (
                        <li key={j} className="flex justify-between gap-3">
                          <span className="min-w-0 truncate text-foreground">{s.namirnica ?? 'Namirnica'}</span>
                          <span className="shrink-0 tabular-nums text-muted-foreground">{fmtInt(s.grama)} g · {fmtInt(s.kcal)} kcal</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-2 border-t border-border/60 pt-2 text-xs">
                    <Makroi kcal={zbir(o.stavke, 'kcal')} p={zbir(o.stavke, 'proteini')} u={zbir(o.stavke, 'ugljeni')} m={zbir(o.stavke, 'masti')} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// Trajanje u sekundama kao "1 h 05 min" ili "42 min".
export function trajanje(sek: number | null | undefined): string {
  if (!sek || sek <= 0) return '-'
  const min = Math.round(sek / 60)
  if (min < 60) return `${min} min`
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`
}

// Srpska mnozina: 1 vezba, 2 vezbe, 5 vezbi (11 do 14 uvek treci oblik).
export function mnozina(n: number, jedan: string, dva: string, pet: string): string {
  const d = Math.abs(n) % 100
  const j = d % 10
  const oblik = d >= 11 && d <= 14 ? pet : j === 1 ? jedan : j >= 2 && j <= 4 ? dva : pet
  return `${fmtInt(n)} ${oblik}`
}

export function rsd(n: number | null | undefined): string {
  return typeof n === 'number' ? `${fmtInt(n)} RSD` : '-'
}

// Jednostavna tabela sa zaglavljem i redovima; siroka ide u svoj okvir sa skrolom.
// slozi: na telefonu (ispod md) svaki red postaje kartica, natpis kolone stoji ispred vrednosti.
// Bez slozi radi tacno kao ranije (skrol u stranu). Raspored je u index.css (.tabela-slozi).
export function Tabela({ kolone, children, minSirina = 640, slozi = false }: { kolone: string[]; children: ReactNode; minSirina?: number; slozi?: boolean }) {
  const id = 'tb' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const natpisi = slozi
    ? `@media (max-width: 767px){${kolone.map((k, i) => `.${id} td:nth-child(${i + 1})::before{content:${JSON.stringify(k)}}`).join('')}}`
    : null
  return (
    <div className={cn('overflow-x-auto rounded-lg border border-border', slozi && `tabela-slozi ${id}`)}>
      {natpisi && <style>{natpisi}</style>}
      <table className="w-full text-sm" style={{ minWidth: minSirina }}>
        <thead>
          <tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-muted-foreground">
            {kolone.map((k) => <th key={k} className="px-3 py-2 font-medium">{k}</th>)}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

export const td = 'px-3 py-2 align-top'
export const tr = 'border-b border-border/60 last:border-0'
