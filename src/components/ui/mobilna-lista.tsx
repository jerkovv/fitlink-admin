// Spisak za telefon: siroka tabela se ispod md pretvara u kartice, jedna po redu.
// Tabela ostaje od md navise (omotaj je u "hidden md:block"), kartice idu u MobilnaLista.
import type { KeyboardEvent, ReactNode } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { cn } from '@/lib/utils'

export function MobilnaLista({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('space-y-2 md:hidden', className)}>{children}</div>
}

// Jedna kartica. Sa onClick se ponasa kao dugme (Enter i razmak rade), ali je div,
// pa unutra smeju da stoje druga dugmad (ona sama zaustavljaju klik).
export function RedKartica({
  onClick,
  children,
  className,
  aktivna,
}: {
  onClick?: () => void
  children: ReactNode
  className?: string
  aktivna?: boolean
}) {
  const naTaster = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!onClick || e.target !== e.currentTarget) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onClick()
    }
  }
  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={naTaster}
      className={cn(
        'block w-full min-w-0 rounded-xl border border-border bg-card p-3 text-left text-sm shadow-sm',
        onClick &&
          'cursor-pointer transition-colors active:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        aktivna && 'border-brand/50 bg-accent/40',
        className,
      )}
    >
      {children}
    </div>
  )
}

// Red sitnih podataka ispod naslova kartice: "oznaka vrednost" parovi koji se prelamaju.
export function PodaciKartice({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground', className)}>
      {children}
    </div>
  )
}

export function Podatak({ oznaka, children }: { oznaka?: string; children: ReactNode }) {
  return (
    <span className="inline-flex min-w-0 items-baseline gap-1">
      {oznaka && <span className="text-muted-foreground/80">{oznaka}</span>}
      <span className="tabular-nums text-foreground/90">{children}</span>
    </span>
  )
}

// Sortiranje na telefonu, gde nema zaglavlja tabele: izbor kolone i smer.
// onSort prati isti dogovor kao klik na zaglavlje: ista kolona menja smer, druga kolona se bira.
export function SortTelefon<K extends string>({
  opcije,
  sortKey,
  sortDir,
  onSort,
  className,
}: {
  opcije: { key: K; label: string }[]
  sortKey: K
  sortDir: 'asc' | 'desc'
  onSort: (k: K) => void
  className?: string
}) {
  const Ikona = sortDir === 'asc' ? ArrowUp : ArrowDown
  return (
    <div className={cn('flex items-center gap-2 md:hidden', className)}>
      <label className="flex min-w-0 flex-1 items-center gap-2 text-xs text-muted-foreground">
        <span className="shrink-0">Poređaj po</span>
        <select
          value={sortKey}
          onChange={(e) => onSort(e.target.value as K)}
          className="h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-foreground"
        >
          {opcije.map((o) => (
            <option key={o.key} value={o.key}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        aria-label={sortDir === 'asc' ? 'Rastuće, promeni u opadajuće' : 'Opadajuće, promeni u rastuće'}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-input text-foreground"
      >
        <Ikona className="h-4 w-4 text-brand" />
      </button>
    </div>
  )
}
