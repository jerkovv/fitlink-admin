// Treninzi klijenta kao na trenerovom webu: kartica u spisku i prozor sa brojkama, pulsom i serijama.
import { useEffect, useMemo, useState } from 'react'
import { ChevronRight, Clock, Flame, Heart, Loader2, X } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { fmtInt } from '@/lib/format'
import { Oznaka, Prazno, mnozina } from '@/components/dosije/Delovi'

export type TreningRed = {
  id: string; pocetak: string; kraj: string | null; sekundi: number | null; aktivan: boolean; dan: number | null
  naziv_dana: string | null; program: string | null; naslov: string | null; puls_prosek: number | null; puls_max: number | null
  kcal: number | null; volumen: number | null; uneo_trener: boolean; napomena: string | null; serija: number; vezbi: number
}
type SerijaUradjena = {
  br: number; ponavljanja: number | null; kg: number | null; minuta: number | null; rpe: number | null; uradjena: boolean
  puls_prosek: number | null; puls_max: number | null; odmor: number | null; kg_po_ruci: boolean | null; uneo_trener: boolean | null; napomena: string | null
}
type Detalji = {
  success: boolean; puls_tacaka: number; poruka_uzivo: number; puls: [number, number][]
  vezbe: { naziv: string; misic: string | null; plan: { serija: number | null; ponavljanja: string | null; kg: number | null } | null; serije: SerijaUradjena[] }[]
}

const ZNAK = 'M662.2.44l-142.2,81.41v76.48l117.57-67.31,99.98,174.63-255.11,146.05c-10.34,5.92-19.44,1.93-22.88-.06-3.43-1.99-11.42-7.91-11.42-19.82v-36.17s198.53-113.66,198.53-113.66l-32.97-57.6-165.59,94.8-.02-79.69.05-.03v-76.48l-.09.05c-.61-31.48-17.15-59.58-44.49-75.43-27.86-16.15-61.18-16.24-89.13-.24L0,227.37l165.92,289.83,150.04-85.9v-76.48l-125.42,71.8-99.98-174.63L347.39,104.97c10.34-5.92,19.44-1.93,22.87.06,3.43,1.99,11.42,7.91,11.42,19.82v36.17s-189.19,108.31-189.19,108.31l32.97,57.6,156.25-89.45.02,79.69-.23.13v76.48l.27-.15c.61,31.48,17.15,59.58,44.49,75.43,27.86,16.15,61.18,16.24,89.13.24l312.71-179.02L662.2.44Z'

const MESECI = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'avg', 'sep', 'okt', 'nov', 'dec']
const DANI = ['ned', 'pon', 'uto', 'sre', 'čet', 'pet', 'sub']
const dvocifreno = (n: number) => String(n).padStart(2, '0')
const sat = (d: Date) => `${dvocifreno(d.getHours())}:${dvocifreno(d.getMinutes())}`

// Kao u aplikaciji: 13s, 34min, 1h 14min.
export function kratkoTrajanje(sek: number | null | undefined): string {
  if (!sek || sek <= 0) return '0s'
  if (sek < 60) return `${Math.round(sek)}s`
  const min = Math.round(sek / 60)
  if (min < 60) return `${min}min`
  return `${Math.floor(min / 60)}h ${min % 60}min`
}

export function nazivTreninga(t: TreningRed): string {
  if (t.naslov) return t.naslov
  if (!t.program && !t.dan) return 'Slobodan trening'
  // Naziv dana cesto vec pocinje sa "Dan 2", pa se broj ne dodaje dva puta.
  const dan = t.naziv_dana && /^dan\s*\d/i.test(t.naziv_dana) ? t.naziv_dana : [t.dan ? `Dan ${t.dan}` : null, t.naziv_dana].filter(Boolean).join(' - ')
  return [t.program, dan].filter(Boolean).join(' - ')
}

function datumKratko(iso: string): string {
  const d = new Date(iso)
  const ove = d.getFullYear() === new Date().getFullYear()
  return `${d.getDate()}. ${MESECI[d.getMonth()]}${ove ? '' : ` ${d.getFullYear()}.`}`
}

function Ikonica({ velika = false }: { velika?: boolean }) {
  return (
    <div className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-[#8B3DEB] via-[#5B4BEF] to-[#E24CA6] shadow-[0_8px_24px_rgba(139,61,235,0.35)] ${velika ? 'h-16 w-16 rounded-[18px] sm:h-20 sm:w-20 sm:rounded-[22px]' : 'h-12 w-12 rounded-xl sm:h-14 sm:w-14 sm:rounded-2xl'}`}>
      <svg viewBox="0 0 828.12 517.2" className={velika ? 'w-8 sm:w-10' : 'w-6 sm:w-7'} fill="#fff" aria-hidden="true"><path d={ZNAK} /></svg>
    </div>
  )
}

export function TreningKartica({ t, otvori }: { t: TreningRed; otvori: () => void }) {
  return (
    <button type="button" onClick={otvori}
      className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card/60 px-3 py-3 text-left transition-colors hover:border-brand/40 hover:bg-card active:bg-card sm:gap-4 sm:px-4 sm:py-3.5">
      <Ikonica />
      <div className="min-w-0 flex-1">
        <div className="line-clamp-2 font-display text-base font-bold text-foreground sm:truncate sm:text-[17px]">{nazivTreninga(t)}</div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground sm:gap-x-4 sm:text-sm">
          <span className="tabular-nums">{kratkoTrajanje(t.sekundi)}</span>
          {t.kcal != null && <span className="flex items-center gap-1 tabular-nums"><Flame className="h-3.5 w-3.5" />{fmtInt(t.kcal)} kcal</span>}
          {t.puls_prosek != null && <span className="flex items-center gap-1 tabular-nums"><Heart className="h-3.5 w-3.5" />{t.puls_prosek} bpm</span>}
          {t.serija > 0 && <span className="tabular-nums">{mnozina(t.serija, 'serija', 'serije', 'serija')}</span>}
          {t.uneo_trener && <Oznaka ton="ljubicasta">upisao trener</Oznaka>}
          {t.aktivan ? <Oznaka ton="zelena">u toku</Oznaka> : !t.kraj ? <Oznaka ton="zuta">nije završen</Oznaka> : null}
        </div>
      </div>
      <div className="shrink-0 self-start whitespace-nowrap pt-1 text-xs text-muted-foreground sm:text-sm">{datumKratko(t.pocetak)}</div>
      <ChevronRight className="hidden h-5 w-5 shrink-0 text-muted-foreground sm:block" />
    </button>
  )
}

function Brojka({ ikona, oznaka, vrednost, jedinica }: { ikona: React.ReactNode; oznaka: string; vrednost: string; jedinica?: string }) {
  return (
    <div>
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{ikona}{oznaka}</div>
      <div className="mt-1 font-display text-[26px] font-bold leading-tight tabular-nums text-foreground sm:text-[32px]">
        {vrednost}{jedinica && <span className="ml-1.5 text-base font-medium text-muted-foreground">{jedinica}</span>}
      </div>
    </div>
  )
}

// Stubici pulsa kroz trening, sa prosekom (isprekidano) i satom na x osi.
function GrafikPulsa({ puls, pocetak }: { puls: [number, number][]; pocetak: string }) {
  const s = useMemo(() => {
    const bpm = puls.map((p) => p[1])
    const min = Math.min(...bpm), max = Math.max(...bpm)
    const prosek = Math.round(bpm.reduce((a, b) => a + b, 0) / bpm.length)
    const dno = Math.max(0, Math.floor((min - 5) / 5) * 5)
    const vrh = Math.ceil((max + 3) / 5) * 5
    return { min, max, prosek, dno, vrh, kraj: puls[puls.length - 1][0] || 1 }
  }, [puls])
  const W = 600, H = 220, L = 34, R = 6, T = 8, B = 26
  const sir = W - L - R, vis = H - T - B
  const y = (v: number) => T + vis - ((v - s.dno) / (s.vrh - s.dno)) * vis
  const stub = Math.max(1.5, sir / puls.length - 1.2)
  const start = new Date(pocetak).getTime()
  const oznake = Array.from({ length: 6 }, (_, i) => Math.round((s.kraj * i) / 5))
  return (
    <div>
      <div className="mb-2 flex items-start justify-between">
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Puls tokom treninga</div>
        <div className="text-right">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Maks</div>
          <div className="font-display text-2xl font-bold tabular-nums text-foreground">{s.max} <span className="text-sm font-medium text-muted-foreground">bpm</span></div>
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Puls od ${s.min} do ${s.max}, prosek ${s.prosek}`}>
        {[s.vrh, s.prosek, s.dno].map((v, i) => (
          <text key={i} x={0} y={y(v) + 4} fontSize="12" fill="var(--muted-foreground)">{v}</text>
        ))}
        {puls.map(([sek, b], i) => (
          <rect key={i} x={L + (sek / s.kraj) * (sir - stub)} y={y(b)} width={stub} height={T + vis - y(b)} rx={1} fill="#4D7CFF" />
        ))}
        <line x1={L} x2={W - R} y1={y(s.prosek)} y2={y(s.prosek)} stroke="var(--muted-foreground)" strokeDasharray="5 5" strokeWidth={1} opacity={0.7} />
        {oznake.map((sek, i) => (
          <text key={i} x={L + (sek / s.kraj) * (sir - stub)} y={H - 6} fontSize="12" fill="var(--muted-foreground)"
            textAnchor={i === 0 ? 'start' : i === 5 ? 'end' : 'middle'}>{sat(new Date(start + sek * 1000))}</text>
        ))}
      </svg>
    </div>
  )
}

export function TreningProzor({ t, zatvori }: { t: TreningRed; zatvori: () => void }) {
  const [d, setD] = useState<Detalji | null>(null)
  const [greska, setGreska] = useState(false)

  useEffect(() => {
    let otkazano = false
    supabase.rpc('admin_trening_detalji', { p_session_log_id: t.id }).then(({ data, error }) => {
      if (otkazano) return
      const res = data as Detalji | null
      if (error || !res?.success) setGreska(true)
      else setD(res)
    })
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') zatvori() }
    window.addEventListener('keydown', esc)
    const staro = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { otkazano = true; window.removeEventListener('keydown', esc); document.body.style.overflow = staro }
  }, [t.id, zatvori])

  const p = new Date(t.pocetak)
  const k = t.kraj ? new Date(t.kraj) : null

  return (
    // Telefon: preko celog ekrana, skrol unutra, dugme za zatvaranje uvek gore desno.
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto overscroll-contain bg-background sm:bg-black/70 sm:px-4 sm:py-8 sm:backdrop-blur-sm" onClick={zatvori}>
      <div role="dialog" aria-modal="true" aria-label={nazivTreninga(t)} onClick={(e) => e.stopPropagation()}
        className="relative min-h-[100dvh] w-full max-w-2xl bg-background px-4 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-[calc(env(safe-area-inset-top)+1rem)] sm:min-h-0 sm:rounded-3xl sm:border sm:border-border sm:p-8 sm:shadow-2xl">
        <button type="button" onClick={zatvori} aria-label="Zatvori"
          className="fixed right-3 top-[calc(env(safe-area-inset-top)+0.75rem)] z-10 flex h-10 w-10 items-center justify-center rounded-full border border-brand/50 bg-background/90 text-foreground backdrop-blur hover:bg-muted sm:absolute sm:right-4 sm:top-4 sm:bg-transparent sm:backdrop-blur-none">
          <X className="h-5 w-5" />
        </button>

        <div className="flex gap-4 pr-12 sm:gap-5 sm:pr-10">
          <Ikonica velika />
          <div className="min-w-0">
            <h2 className="break-words font-display text-[22px] font-bold leading-tight text-foreground sm:text-[32px]">{nazivTreninga(t)}</h2>
            <div className="mt-2 text-muted-foreground">{DANI[p.getDay()]} {p.getDate()}. {MESECI[p.getMonth()]} {p.getFullYear() !== new Date().getFullYear() ? `${p.getFullYear()}.` : ''}</div>
            <div className="tabular-nums text-muted-foreground">{sat(p)}{k ? ` - ${sat(k)}` : ''}</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {t.uneo_trener && <Oznaka ton="ljubicasta">upisao trener</Oznaka>}
              {t.aktivan ? <Oznaka ton="zelena">u toku</Oznaka> : !t.kraj ? <Oznaka ton="zuta">nije završen</Oznaka> : null}
              {d && d.poruka_uzivo > 0 && <Oznaka>{fmtInt(d.poruka_uzivo)} poruka trenera uživo</Oznaka>}
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-4 rounded-2xl border border-border bg-card/60 p-4 sm:gap-x-6 sm:gap-y-5 sm:p-6">
          <Brojka ikona={<Clock className="h-4 w-4" />} oznaka="Trajanje" vrednost={kratkoTrajanje(t.sekundi)} />
          <Brojka ikona={<Flame className="h-4 w-4" />} oznaka="Aktivne kalorije" vrednost={t.kcal != null ? fmtInt(t.kcal) : '-'} jedinica={t.kcal != null ? 'kcal' : undefined} />
          <Brojka ikona={<Heart className="h-4 w-4" />} oznaka="Prosečan puls" vrednost={t.puls_prosek != null ? String(t.puls_prosek) : '-'} jedinica={t.puls_prosek != null ? 'bpm' : undefined} />
          <Brojka ikona={<Heart className="h-4 w-4" />} oznaka="Max puls" vrednost={t.puls_max != null ? String(t.puls_max) : '-'} jedinica={t.puls_max != null ? 'bpm' : undefined} />
        </div>

        {greska ? (
          <div className="mt-6 text-sm text-red-700">Detalji treninga nisu učitani.</div>
        ) : !d ? (
          <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Učitavam puls i serije...</div>
        ) : (
          <>
            {d.puls.length > 1 && (
              <div className="mt-5 rounded-2xl border border-border bg-card/60 p-4 sm:p-6">
                <GrafikPulsa puls={d.puls} pocetak={t.pocetak} />
              </div>
            )}
            <div className="mt-5 rounded-2xl border border-border bg-card/60 p-4 sm:p-6">
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Vežbe i serije</div>
                {t.volumen ? <div className="text-sm tabular-nums text-muted-foreground">{fmtInt(t.volumen)} kg ukupno</div> : null}
              </div>
              {d.vezbe.length === 0 ? (
                <Prazno>U ovom treningu nije upisana nijedna serija.</Prazno>
              ) : (
                <div className="space-y-4">
                  {d.vezbe.map((v, i) => (
                    <div key={i} className={i > 0 ? 'border-t border-border pt-4' : ''}>
                      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-medium text-foreground">{v.naziv}{v.misic && <span className="ml-2 text-xs font-normal text-muted-foreground">{v.misic}</span>}</span>
                        {v.plan && <span className="text-xs text-muted-foreground">plan {v.plan.serija ?? '-'} × {v.plan.ponavljanja ?? '-'}{v.plan.kg != null ? ` · ${v.plan.kg} kg` : ''}</span>}
                      </div>
                      <div className="grid gap-1.5">
                        {v.serije.map((s, j) => (
                          <div key={j} className={`flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-lg px-3 py-2 text-sm ${s.uradjena ? 'bg-muted/60' : 'text-muted-foreground line-through'}`}>
                            <span className="w-14 shrink-0 text-xs text-muted-foreground">Serija {s.br}</span>
                            <span className="font-medium tabular-nums text-foreground">
                              {s.minuta ? `${s.minuta} min` : `${s.ponavljanja ?? '-'} pon${s.kg != null ? ` × ${s.kg} kg` : ''}`}{s.kg_po_ruci ? ' po ruci' : ''}
                            </span>
                            <span className="ml-auto flex flex-wrap justify-end gap-x-3 text-xs tabular-nums text-muted-foreground">
                              {s.puls_prosek ? <span>puls {s.puls_prosek}{s.puls_max ? `/${s.puls_max}` : ''}</span> : null}
                              {s.odmor ? <span>odmor {s.odmor}s</span> : null}
                              {s.rpe ? <span>RPE {s.rpe}</span> : null}
                              {s.uneo_trener ? <span className="text-brand">trener</span> : null}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {t.napomena && <p className="mt-5 rounded-2xl bg-muted px-4 py-3 text-sm text-muted-foreground">{t.napomena}</p>}
          </>
        )}
      </div>
    </div>
  )
}
