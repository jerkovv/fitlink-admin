// Grafikoni dosijea trenera, cist SVG i HTML bez biblioteka: kalendar 90 dana, dan x sat, dnevni tok, nedeljni stubici.
// Svaki grafikon ima red sa detaljima ispod: dodir ili prelaz misem bira dan, nedelju ili sat.
import { useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Loader2, RotateCw, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { fmtInt } from '@/lib/format'
import { DANI_KRATKO, DANI_PUNO, MESECI_KRATKO, danUNedelji, fmtDan, nazivDana, razlikaDana } from '@/lib/aktivnost'
import type { Dnevno, NedeljaTermina, PoSatu } from '@/lib/aktivnost'
import { mnozina } from '@/components/dosije/Delovi'

const LJUBICASTA = '196 162 255' // --color-brand
const ZELENA = '#3ddc97'
const DANI_KOJIM = ['ponedeljkom', 'utorkom', 'sredom', 'četvrtkom', 'petkom', 'subotom', 'nedeljom']
const ZUTA = '#ffb547'
const CRVENA = '#ff6b61'

// Nivo 0 do 4 prema najvecoj vrednosti, kao na GitHub-u.
function nivo(v: number, max: number): number {
  if (v <= 0 || max <= 0) return 0
  return Math.min(4, Math.max(1, Math.ceil((v / max) * 4)))
}
const bojaNivoa = (n: number) => (n === 0 ? 'rgb(255 255 255 / 0.05)' : `rgb(${LJUBICASTA} / ${[0, 0.28, 0.5, 0.74, 1][n]})`)

export function Legenda({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-1.5 text-[11px] text-muted-foreground', className)}>
      manje
      {[0, 1, 2, 3, 4].map((n) => <span key={n} className="h-3 w-3 rounded-[3px]" style={{ background: bojaNivoa(n) }} />)}
      više
    </div>
  )
}

function Detalj({ children }: { children: ReactNode }) {
  return <div className="mt-3 min-h-10 rounded-lg bg-background/40 px-3 py-2 text-sm text-foreground" aria-live="polite">{children}</div>
}

// ---------- kalendar 90 dana (nedelje su kolone, ponedeljak prvi) ----------

export function KalendarMapa({ dnevno, danas }: { dnevno: Dnevno[]; danas: string }) {
  const [izabran, setIzabran] = useState<string | null>(null)
  const { kolone, max, poDanu } = useMemo(() => {
    const poDanu = new Map(dnevno.map((d) => [d.dan, d]))
    const prvi = dnevno[0]?.dan
    const poslednji = dnevno[dnevno.length - 1]?.dan
    const kolone: (string | null)[][] = []
    if (prvi && poslednji) {
      const ukupno = razlikaDana(prvi, poslednji) + 1
      const pomak = danUNedelji(prvi)
      const celije: (string | null)[] = Array.from({ length: pomak }, () => null)
      for (let i = 0; i < ukupno; i++) {
        const d = new Date(Date.UTC(+prvi.slice(0, 4), +prvi.slice(5, 7) - 1, +prvi.slice(8, 10) + i))
        celije.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`)
      }
      while (celije.length % 7) celije.push(null)
      for (let i = 0; i < celije.length; i += 7) kolone.push(celije.slice(i, i + 7))
    }
    const max = Math.max(0, ...dnevno.map((d) => d.trener))
    return { kolone, max, poDanu }
  }, [dnevno])

  if (!kolone.length) return null
  const izabranDan = izabran ?? (poDanu.has(danas) ? danas : dnevno[dnevno.length - 1]?.dan)
  const d = izabranDan ? poDanu.get(izabranDan) : undefined
  const celija = 'size-4 lg:size-5 shrink-0'

  return (
    <div>
      <div className="overflow-x-auto pb-1 [scrollbar-width:thin]">
        <div className="inline-flex gap-1.5">
          <div className="flex flex-col gap-[3px] pt-5 text-[10px] leading-none text-muted-foreground">
            {DANI_KRATKO.map((n, i) => (
              <span key={n} className={cn(celija, 'flex w-6 items-center')}>{i % 2 === 0 ? n : ''}</span>
            ))}
          </div>
          <div>
            <div className="flex h-5 gap-[3px] text-[10px] text-muted-foreground">
              {kolone.map((k, i) => {
                // Naziv meseca iznad nedelje u kojoj mesec pocinje (i iznad prve kolone).
                const prvi = k.find((x) => x && x.slice(8) === '01') ?? (i === 0 ? k.find(Boolean) : null)
                const sledeciImaPrvi = i === 0 && kolone[1]?.some((x) => x && x.slice(8) === '01')
                return (
                  <span key={i} className={cn(celija, 'overflow-visible whitespace-nowrap')}>
                    {prvi && !sledeciImaPrvi ? MESECI_KRATKO[+prvi.slice(5, 7) - 1] : ''}
                  </span>
                )
              })}
            </div>
            <div className="flex gap-[3px]">
              {kolone.map((k, i) => (
                <div key={i} className="flex flex-col gap-[3px]">
                  {k.map((dan, j) => {
                    if (!dan) return <span key={j} className={celija} />
                    const r = poDanu.get(dan)
                    const v = r?.trener ?? 0
                    const buduce = razlikaDana(danas, dan) > 0
                    return (
                      <button key={j} type="button"
                        onClick={() => setIzabran(dan)} onMouseEnter={() => setIzabran(dan)}
                        aria-label={`${nazivDana(dan, danas)}: ${mnozina(v, 'radnja', 'radnje', 'radnji')}`}
                        className={cn(celija, 'rounded-[3px] outline-offset-1 transition-[outline]', dan === izabranDan && 'outline-2 outline-foreground', buduce && 'opacity-30')}
                        style={{ background: bojaNivoa(nivo(v, max)) }} />
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="mt-2 flex justify-end"><Legenda /></div>
      <Detalj>
        {d && izabranDan ? (
          <>
            <span className="font-medium">{nazivDana(izabranDan, danas)}</span>
            <span className="text-muted-foreground">{Math.abs(razlikaDana(izabranDan, danas)) <= 1 ? ` ${fmtDan(izabranDan)}` : ''}: </span>
            {[
              mnozina(d.trener, 'radnja trenera', 'radnje trenera', 'radnji trenera'),
              mnozina(d.klijenti_treninzi, 'trening klijenata', 'treninga klijenata', 'treninga klijenata'),
              mnozina(d.klijenti_aktivni, 'aktivan klijent', 'aktivna klijenta', 'aktivnih klijenata'),
              mnozina(d.termini, 'termin', 'termina', 'termina'),
            ].join(' · ')}
          </>
        ) : <span className="text-muted-foreground">Dodirni dan za brojke.</span>}
      </Detalj>
    </div>
  )
}

// ---------- dan u nedelji x sat ----------

export function SatMapa({ podaci, jedinica, prazno }: { podaci: PoSatu[]; jedinica: (n: number) => string; prazno: ReactNode }) {
  const [izabran, setIzabran] = useState<{ dow: number; sat: number } | null>(null)
  const { mreza, max, vrh, ukupno } = useMemo(() => {
    const mreza = Array.from({ length: 7 }, () => Array<number>(24).fill(0))
    for (const p of podaci) mreza[p.dow][p.sat] += p.broj
    let max = 0, vrh: { dow: number; sat: number } | null = null, ukupno = 0
    mreza.forEach((red, dow) => red.forEach((v, sat) => { ukupno += v; if (v > max) { max = v; vrh = { dow, sat } } }))
    return { mreza, max, vrh: vrh as { dow: number; sat: number } | null, ukupno }
  }, [podaci])

  if (!ukupno) return <>{prazno}</>
  const izb = izabran ?? vrh
  const raspon = (s: number) => `${String(s).padStart(2, '0')}-${String((s + 1) % 24).padStart(2, '0')} h`

  // Najjaci dani i sati kao kratak zakljucak.
  const poDanu = mreza.map((r) => r.reduce((a, b) => a + b, 0))
  const najDan = poDanu.indexOf(Math.max(...poDanu))

  return (
    <div>
      <div className="overflow-x-auto pb-1 [scrollbar-width:thin]">
        <div className="grid min-w-[300px] gap-[2px]" style={{ gridTemplateColumns: '2rem repeat(24, minmax(0, 1fr))' }}>
          {mreza.map((red, dow) => (
            <div key={dow} className="contents">
              <span className="flex items-center text-[10px] text-muted-foreground">{DANI_KRATKO[dow]}</span>
              {red.map((v, sat) => (
                <button key={sat} type="button"
                  onClick={() => setIzabran({ dow, sat })} onMouseEnter={() => setIzabran({ dow, sat })}
                  aria-label={`${DANI_PUNO[dow]} ${raspon(sat)}: ${jedinica(v)}`}
                  className={cn('h-4 rounded-[3px] sm:h-6', izb && izb.dow === dow && izb.sat === sat && 'outline-2 outline-foreground')}
                  style={{ background: bojaNivoa(nivo(v, max)) }} />
              ))}
            </div>
          ))}
          <span />
          {Array.from({ length: 24 }, (_, s) => (
            <span key={s} className="pt-1 text-center text-[10px] tabular-nums text-muted-foreground">{s % 3 === 0 ? s : ''}</span>
          ))}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>Najviše {DANI_KOJIM[najDan]}</span>
        <Legenda />
      </div>
      <Detalj>
        {izb ? (
          <>
            <span className="font-medium capitalize">{DANI_PUNO[izb.dow]}</span>
            <span className="text-muted-foreground"> {raspon(izb.sat)}: </span>
            {jedinica(mreza[izb.dow][izb.sat])}
            {izabran == null && <span className="text-muted-foreground"> (najjači sat)</span>}
          </>
        ) : null}
      </Detalj>
    </div>
  )
}

// ---------- dnevni tok: treninzi klijenata (stubici) i aktivni klijenti (linija) ----------

export function DnevniGrafikon({ dnevno, danas }: { dnevno: Dnevno[]; danas: string }) {
  const [izabran, setIzabran] = useState<number | null>(null)
  const okvir = useRef<HTMLDivElement>(null)
  const n = dnevno.length
  const max = Math.max(1, ...dnevno.map((d) => Math.max(d.klijenti_treninzi, d.klijenti_aktivni)))
  const ukupnoTreninga = dnevno.reduce((a, d) => a + d.klijenti_treninzi, 0)
  if (!n) return null

  const S = 10, V = 100
  const tacke = dnevno.map((d, i) => `${i * S + S / 2},${V - (d.klijenti_aktivni / max) * (V - 4)}`).join(' ')
  const idx = izabran ?? n - 1
  const d = dnevno[Math.min(idx, n - 1)]

  const izaberi = (clientX: number) => {
    const r = okvir.current?.getBoundingClientRect()
    if (!r || r.width <= 0) return
    setIzabran(Math.max(0, Math.min(n - 1, Math.floor(((clientX - r.left) / r.width) * n))))
  }

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: `rgb(${LJUBICASTA})` }} />Treninzi klijenata</span>
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 rounded" style={{ background: ZELENA }} />Aktivni klijenti</span>
        <span className="ml-auto tabular-nums">najviše {fmtInt(max)} dnevno</span>
      </div>
      {ukupnoTreninga === 0 && dnevno.every((x) => x.klijenti_aktivni === 0) ? (
        <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">Klijenti nisu imali nijedan trening ni aktivnost u poslednjih 90 dana.</div>
      ) : (
        <div ref={okvir} className="relative h-36 touch-pan-y select-none sm:h-44"
          onPointerMove={(e) => izaberi(e.clientX)} onPointerDown={(e) => izaberi(e.clientX)}>
          <svg viewBox={`0 0 ${n * S} ${V}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
            {[0.25, 0.5, 0.75].map((y) => <line key={y} x1={0} x2={n * S} y1={V * y} y2={V * y} stroke="rgb(255 255 255 / 0.06)" vectorEffect="non-scaling-stroke" />)}
            {dnevno.map((x, i) => {
              const h = (x.klijenti_treninzi / max) * (V - 4)
              return <rect key={x.dan} x={i * S + 1.5} y={V - h} width={S - 3} height={h} rx={1}
                fill={`rgb(${LJUBICASTA} / ${i === idx ? 1 : 0.55})`} />
            })}
            <polyline points={tacke} fill="none" stroke={ZELENA} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
            <line x1={idx * S + S / 2} x2={idx * S + S / 2} y1={0} y2={V} stroke="rgb(255 255 255 / 0.35)" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
      )}
      <div className="mt-1 flex justify-between text-[10px] tabular-nums text-muted-foreground">
        <span>{fmtDan(dnevno[0].dan)}</span>
        <span>{fmtDan(dnevno[Math.floor(n / 2)].dan)}</span>
        <span>{fmtDan(dnevno[n - 1].dan)}</span>
      </div>
      <Detalj>
        <span className="font-medium">{nazivDana(d.dan, danas)}</span>
        <span className="text-muted-foreground">: </span>
        {[
          mnozina(d.klijenti_treninzi, 'trening', 'treninga', 'treninga'),
          mnozina(d.klijenti_aktivni, 'aktivan klijent', 'aktivna klijenta', 'aktivnih klijenata'),
          mnozina(d.termini, 'termin', 'termina', 'termina'),
        ].join(' · ')}
      </Detalj>
    </div>
  )
}

// ---------- nedeljni stubici termina (12 unazad + 4 unapred) ----------

// Server: zakazano su termini koji nisu otkazani, otkazano su otkazani, kasno otkazani su deo otkazanih.
function deloviNedelje(w: NedeljaTermina) {
  const otk = Math.max(w.otkazano, w.kasno_otkazano)
  const kasno = Math.min(w.kasno_otkazano, otk)
  return { ukupno: w.zakazano + otk, odrzano: w.zakazano, otkazano: otk - kasno, kasno }
}

export function NedeljniStubici({ nedelje, danas }: { nedelje: NedeljaTermina[]; danas: string }) {
  const tekuca = nedelje.findIndex((w) => { const r = razlikaDana(w.nedelja, danas); return r >= 0 && r < 7 })
  const [izabran, setIzabran] = useState<number | null>(null)
  if (!nedelje.length) return null
  const max = Math.max(1, ...nedelje.map((w) => deloviNedelje(w).ukupno))
  const idx = izabran ?? (tekuca >= 0 ? tekuca : nedelje.length - 1)
  const w = nedelje[idx]
  const dw = deloviNedelje(w)
  const god = +danas.slice(0, 4)

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: `rgb(${LJUBICASTA})` }} />Zakazano</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: CRVENA }} />Otkazano</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: ZUTA }} />Kasno otkazano</span>
      </div>
      <div className="flex h-40 items-end gap-1 sm:gap-1.5">
        {nedelje.map((x, i) => {
          const p = deloviNedelje(x)
          const buduca = tekuca >= 0 && i > tekuca
          return (
            <button key={x.nedelja} type="button" onClick={() => setIzabran(i)} onMouseEnter={() => setIzabran(i)}
              aria-label={`Nedelja od ${fmtDan(x.nedelja, god)}: ${p.ukupno} termina`}
              className={cn('relative flex h-full min-w-0 flex-1 flex-col justify-end rounded-t-md', i === idx && 'bg-white/[0.04]')}>
              {i === tekuca && <span className="absolute inset-x-0 -top-0 text-center text-[9px] font-semibold uppercase tracking-wide text-brand">ova</span>}
              <span className="flex w-full flex-col-reverse overflow-hidden rounded-t-[4px]" style={{ height: `${(p.ukupno / max) * 88}%`, opacity: buduca ? 0.55 : 1 }}>
                <span style={{ height: p.ukupno ? `${(p.odrzano / p.ukupno) * 100}%` : 0, background: `rgb(${LJUBICASTA} / ${i === tekuca ? 1 : 0.7})` }} />
                <span style={{ height: p.ukupno ? `${(p.otkazano / p.ukupno) * 100}%` : 0, background: CRVENA }} />
                <span style={{ height: p.ukupno ? `${(p.kasno / p.ukupno) * 100}%` : 0, background: ZUTA }} />
              </span>
              {p.ukupno === 0 && <span className="h-0.5 w-full rounded bg-white/10" />}
            </button>
          )
        })}
      </div>
      <div className="mt-1 flex gap-1 sm:gap-1.5">
        {nedelje.map((x, i) => (
          <span key={x.nedelja} className={cn('min-w-0 flex-1 overflow-visible whitespace-nowrap text-center text-[10px] tabular-nums',
            i === tekuca ? 'font-semibold text-brand' : 'text-muted-foreground',
            // Grafikon moze biti uzak i na racunaru, pa natpis ide na svaku cetvrtu nedelju i na tekucu.
            i !== tekuca && (i % 4 !== 0 || (tekuca >= 0 && Math.abs(i - tekuca) < 2)) && 'invisible')}>
            {fmtDan(x.nedelja).slice(0, -1)}
          </span>
        ))}
      </div>
      <Detalj>
        <span className="font-medium">{idx === tekuca ? 'Ova nedelja' : `Nedelja od ${fmtDan(w.nedelja, god)}`}</span>
        <span className="text-muted-foreground">: </span>
        {mnozina(dw.ukupno, 'termin', 'termina', 'termina')}
        {dw.otkazano + dw.kasno > 0 && <>, od toga {fmtInt(dw.otkazano + dw.kasno)} otkazano{dw.kasno ? ` (${fmtInt(dw.kasno)} kasno)` : ''}</>}
      </Detalj>
    </div>
  )
}

// ---------- sitni delovi ----------

export function Cip({ aktivan, onClick, children, broj }: { aktivan: boolean; onClick: () => void; children: ReactNode; broj?: number }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={aktivan}
      className={cn('inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors sm:h-8',
        aktivan ? 'border-brand/60 bg-accent text-accent-foreground' : 'border-border text-muted-foreground hover:text-foreground')}>
      {children}
      {typeof broj === 'number' && <span className="tabular-nums opacity-70">{fmtInt(broj)}</span>}
    </button>
  )
}

export function UcitavaAktivnost() {
  return <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Učitavam aktivnost...</div>
}

export function GreskaAktivnosti({ ponovo }: { ponovo: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm">
      <TriangleAlert className="h-4 w-4 shrink-0 text-destructive" />
      <span className="min-w-0 flex-1 text-foreground">Aktivnost trenera nije učitana. Ostatak dosijea radi normalno.</span>
      <button type="button" onClick={ponovo} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-foreground hover:bg-muted/50">
        <RotateCw className="h-3.5 w-3.5" /> Pokušaj ponovo
      </button>
    </div>
  )
}
