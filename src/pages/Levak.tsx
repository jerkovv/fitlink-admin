import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { RefreshCw, TriangleAlert, ArrowRight } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { fmtDMY, fmtDMYHM, prePre } from '@/lib/format'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { MobilnaLista, RedKartica } from '@/components/ui/mobilna-lista'
import { cn } from '@/lib/utils'

// Levak trenera: od registracije do placanja. Podaci iz admin_levak (jedan red po treneru,
// prvi put svakog koraka) i admin_levak_trener (vremenska linija). Ulasci u aplikaciju se
// hvataju iz sesija i push tokena (cron na 5 min), stranica potvrde i klik na prodavnicu sa
// fitlink.rs/nalog-potvrdjen. Vidi migraciju 20261208200000_levak.sql u fitlinkbalkan.

type Red = {
  id: string
  ime: string | null
  email: string | null
  test: boolean
  registrovan: string
  potvrdio: string | null
  stranica_potvrde: string | null
  stranica_uredjaj: string | null
  klik_prodavnica: string | null
  klik_detalj: string | null
  ulaz_iphone: string | null
  ulaz_android: string | null
  ulaz_web: string | null
  profil: string | null
  profil_procena: boolean
  prvi_poziv: string | null
  prvi_klijent: string | null
  klijenata: number
  prvi_program: string | null
  kartica: string | null
  platio: string | null
  pretplata_status: string | null
  poslednja_aktivnost: string | null
  mejlova_poslato: number
  mejlova_otvoreno: number
}

type Dogadjaj = { kad: string; sta: string; detalj: string | null; procena: boolean }

// Od ovog dana se belezi stranica potvrde i klik na prodavnicu.
const BELEZI_SAJT_OD = '2026-12-08'

const uApp = (r: Red) => r.ulaz_iphone || r.ulaz_android

type Korak = { k: string; naziv: string; ima: (r: Red) => boolean; kad: (r: Red) => string | null }
const KORACI: Korak[] = [
  { k: 'reg', naziv: 'Registrovao se', ima: () => true, kad: (r) => r.registrovan },
  { k: 'potvrda', naziv: 'Potvrdio mejl', ima: (r) => !!r.potvrdio, kad: (r) => r.potvrdio },
  {
    k: 'app',
    naziv: 'Ušao u aplikaciju',
    ima: (r) => !!uApp(r),
    kad: (r) => [r.ulaz_iphone, r.ulaz_android].filter(Boolean).sort()[0] ?? null,
  },
  { k: 'profil', naziv: 'Popunio profil', ima: (r) => !!r.profil, kad: (r) => r.profil },
  { k: 'poziv', naziv: 'Pozvao klijenta', ima: (r) => !!r.prvi_poziv, kad: (r) => r.prvi_poziv },
  { k: 'klijent', naziv: 'Ima klijenta', ima: (r) => r.klijenata > 0, kad: (r) => r.prvi_klijent },
  { k: 'program', naziv: 'Napravio program', ima: (r) => !!r.prvi_program, kad: (r) => r.prvi_program },
  { k: 'kartica', naziv: 'Uneo karticu', ima: (r) => !!r.kartica || !!r.platio, kad: (r) => r.kartica },
  { k: 'platio', naziv: 'Platio', ima: (r) => !!r.platio, kad: (r) => r.platio },
]

const PERIODI = [
  { k: 30, naziv: '30 dana' },
  { k: 60, naziv: '60 dana' },
  { k: 90, naziv: '90 dana' },
  { k: 0, naziv: 'Sve' },
] as const

const procenat = (deo: number, celo: number) => (celo > 0 ? `${Math.round((deo / celo) * 100)}%` : '-')

// Gde je trener stao: prvi korak koji nema.
function gdeJeStao(r: Red): Korak | null {
  return KORACI.find((k) => !k.ima(r)) ?? null
}

function Cip({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
        ok ? 'bg-green-50 text-green-700 ring-1 ring-inset ring-green-200' : 'bg-muted text-muted-foreground',
      )}
    >
      {children}
    </span>
  )
}

function Uredjaji({ r }: { r: Red }) {
  const d = [r.ulaz_iphone && 'iPhone', r.ulaz_android && 'Android', r.ulaz_web && 'Web'].filter(Boolean)
  return <span>{d.length ? d.join(', ') : 'Nigde'}</span>
}

const NAZIV_DOGADJAJA: Record<string, string> = {
  registracija: 'Registrovao se',
  potvrda_mejla: 'Potvrdio mejl',
  stranica_potvrde: 'Otvorio stranicu posle potvrde',
  klik_prodavnica: 'Kliknuo na prodavnicu',
  ulaz_iphone: 'Prijavio se na iPhone-u',
  ulaz_android: 'Prijavio se na Android-u',
  ulaz_web: 'Prijavio se na webu',
  profil_kompletan: 'Profil kompletan',
  mejl: 'Mejl',
  poziv_klijentu: 'Pozvao klijenta',
  klijent_usao: 'Klijent ušao',
  program: 'Napravio program',
  kartica: 'Uneo karticu',
  placanje: 'Platio',
}

function detaljDogadjaja(d: Dogadjaj): string | null {
  if (!d.detalj) return null
  if (d.sta === 'ulaz_iphone' || d.sta === 'ulaz_android') {
    if (d.detalj.startsWith('FitLink/')) return 'aplikacija, verzija ' + d.detalj.split(' ')[0].replace('FitLink/', '')
    return 'aplikacija'
  }
  if (d.sta === 'ulaz_web') return d.detalj === 'telefon' ? 'pregledač na telefonu' : d.detalj === 'racunar' ? 'računar' : d.detalj
  if (d.sta === 'stranica_potvrde') return d.detalj === 'racunar' ? 'na računaru' : d.detalj === 'ios' ? 'na iPhone-u' : 'na Android-u'
  return d.detalj
}

function Dosije({ red, onClose }: { red: Red | null; onClose: () => void }) {
  const [linija, setLinija] = useState<Dogadjaj[] | null>(null)
  const [greska, setGreska] = useState(false)

  useEffect(() => {
    if (!red) return
    setLinija(null)
    setGreska(false)
    supabase.rpc('admin_levak_trener', { p_trainer_id: red.id }).then(({ data, error }) => {
      if (error) setGreska(true)
      else setLinija((data ?? []) as Dogadjaj[])
    })
  }, [red])

  return (
    <Sheet open={!!red} onOpenChange={(o) => !o && onClose()}>
      {red && (
        <SheetContent className="max-w-xl">
          <div className="shrink-0 border-b border-border p-4 pr-14 sm:p-5 sm:pr-12">
            <SheetTitle className="truncate">{red.ime || 'Bez imena'}</SheetTitle>
            <SheetDescription className="truncate">{red.email || '-'}</SheetDescription>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {KORACI.slice(1).map((k) => (
                <Cip key={k.k} ok={k.ima(red)}>
                  {k.naziv}
                </Cip>
              ))}
            </div>
            <Link
              to={`/treneri/${red.id}`}
              className="mt-3 inline-flex min-h-10 items-center gap-1 text-sm font-medium text-primary hover:underline md:min-h-0"
            >
              Otvori trenera <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">
            {greska ? (
              <p className="text-sm text-destructive">Nije moguće učitati vremensku liniju.</p>
            ) : !linija ? (
              <div className="space-y-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-10 animate-pulse rounded bg-muted" />
                ))}
              </div>
            ) : (
              <ol className="relative space-y-4 border-l border-border pl-5">
                {linija.map((d, i) => (
                  <li key={i} className="relative">
                    <span className="absolute -left-[24px] top-1.5 h-2 w-2 rounded-full bg-primary" />
                    <div className="text-xs tabular-nums text-muted-foreground">
                      {d.procena ? `pre ${fmtDMY(d.kad)} (tačno vreme nepoznato)` : fmtDMYHM(d.kad)}
                    </div>
                    <div className="text-sm font-medium text-foreground">{NAZIV_DOGADJAJA[d.sta] ?? d.sta}</div>
                    {detaljDogadjaja(d) && <div className="text-sm text-muted-foreground">{detaljDogadjaja(d)}</div>}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </SheetContent>
      )}
    </Sheet>
  )
}

export default function Levak() {
  const [rows, setRows] = useState<Red[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [period, setPeriod] = useState<number>(60)
  const [saTestom, setSaTestom] = useState(false)
  const [izabran, setIzabran] = useState<string | null>(null)
  const [otvoren, setOtvoren] = useState<Red | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(false)
    const { data, error: err } = await supabase.rpc('admin_levak')
    if (err) setError(true)
    else setRows((data ?? []) as Red[])
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const uPeriodu = useMemo(() => {
    const granica = period ? Date.now() - period * 86400000 : 0
    return (rows ?? []).filter((r) => (saTestom || !r.test) && new Date(r.registrovan).getTime() >= granica)
  }, [rows, period, saTestom])

  const brojevi = useMemo(
    () =>
      KORACI.map((k, i) => {
        const ima = uPeriodu.filter(k.ima).length
        const pre = i === 0 ? ima : uPeriodu.filter(KORACI[i - 1].ima).length
        return { ...k, ima, stalo: i === 0 ? 0 : uPeriodu.filter((r) => KORACI[i - 1].ima(r) && !k.ima(r)).length, pre }
      }),
    [uPeriodu],
  )

  const sajt = useMemo(() => {
    const od = new Date(BELEZI_SAJT_OD).getTime()
    const posle = uPeriodu.filter((r) => r.potvrdio && new Date(r.potvrdio).getTime() >= od)
    return {
      potvrdili: posle.length,
      stranica: posle.filter((r) => r.stranica_potvrde).length,
      klik: posle.filter((r) => r.klik_prodavnica).length,
      samoWeb: uPeriodu.filter((r) => r.ulaz_web && !uApp(r)).length,
    }
  }, [uPeriodu])

  const spisak = useMemo(() => {
    if (!izabran) return uPeriodu
    const i = KORACI.findIndex((k) => k.k === izabran)
    return uPeriodu.filter((r) => KORACI[i - 1].ima(r) && !KORACI[i].ima(r))
  }, [uPeriodu, izabran])

  const najveci = Math.max(1, ...brojevi.map((b) => b.ima))
  const izabranKorak = KORACI.find((k) => k.k === izabran)

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">Levak</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Treneri od registracije do plaćanja. Dodirni korak da vidiš ko je stao baš tu, pa trenera da vidiš sve
            što je uradio i koje mejlove je dobio.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
          Osveži
        </Button>
      </div>

      {error && !rows ? (
        <Card className="flex flex-col items-center justify-center gap-3 border-dashed py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <TriangleAlert className="h-6 w-6" />
          </div>
          <div className="font-display text-lg font-semibold text-foreground">Greška pri učitavanju</div>
          <Button variant="outline" size="sm" onClick={load}>
            <RefreshCw className="h-4 w-4" />
            Pokušaj ponovo
          </Button>
        </Card>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-lg bg-muted p-1">
              {PERIODI.map((p) => (
                <button
                  key={p.k}
                  type="button"
                  onClick={() => setPeriod(p.k)}
                  aria-pressed={period === p.k}
                  className={cn(
                    'min-h-10 rounded-md px-3 py-1.5 text-sm font-medium transition md:min-h-0',
                    period === p.k ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {p.naziv}
                </button>
              ))}
            </div>
            <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm text-muted-foreground md:min-h-0">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-input"
                checked={saTestom}
                onChange={(e) => setSaTestom(e.target.checked)}
              />
              Prikaži i probne naloge
            </label>
          </div>

          <Card className="mb-4 p-2 sm:p-3">
            {brojevi.map((b, i) => (
              <button
                key={b.k}
                type="button"
                disabled={i === 0}
                onClick={() => setIzabran(izabran === b.k ? null : b.k)}
                aria-pressed={izabran === b.k}
                className={cn(
                  'grid w-full grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 rounded-lg px-2 py-2 text-left sm:grid-cols-[12rem_1fr_11rem]',
                  i > 0 && 'hover:bg-muted/60',
                  izabran === b.k && 'bg-muted',
                )}
              >
                <span className="truncate text-sm font-medium text-foreground">{b.naziv}</span>
                <span className="col-span-2 row-start-2 h-5 overflow-hidden rounded bg-muted sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:h-6">
                  <span
                    className="block h-full rounded bg-primary/80"
                    style={{ width: `${(b.ima / najveci) * 100}%` }}
                  />
                </span>
                <span className="text-right text-sm tabular-nums">
                  <span className="font-semibold text-foreground">{b.ima}</span>
                  <span className="text-muted-foreground"> · {procenat(b.ima, brojevi[0].ima)}</span>
                  {i > 0 && b.stalo > 0 && <span className="text-xs text-red-600"> · stalo {b.stalo}</span>}
                </span>
              </button>
            ))}
          </Card>

          <div className="mb-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Card className="p-4">
              <div className="text-xs text-muted-foreground">Otvorili stranicu posle potvrde</div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums">
                {sajt.stranica} <span className="text-sm font-normal text-muted-foreground">od {sajt.potvrdili}</span>
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-muted-foreground">Kliknuli na App Store ili Google Play</div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums">
                {sajt.klik} <span className="text-sm font-normal text-muted-foreground">od {sajt.potvrdili}</span>
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-muted-foreground">Prijavili se samo na webu, nikad u aplikaciji</div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums">{sajt.samoWeb}</div>
            </Card>
          </div>
          <p className="mb-6 max-w-3xl text-xs text-muted-foreground">
            Stranica posle potvrde i klik na prodavnicu beleže se od {fmtDMY(BELEZI_SAJT_OD)}, pa se računaju samo
            treneri koji su posle toga potvrdili mejl. Ulasci u aplikaciju pre tog dana su iz prijava koje baza još
            pamti, pa za stare naloge mogu da fale. Za profile kompletne pre tog dana tačno vreme nije poznato.
          </p>

          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-foreground">
              {izabranKorak ? `Stali pre koraka „${izabranKorak.naziv}”` : 'Svi treneri'}{' '}
              <span className="text-sm font-normal text-muted-foreground">({spisak.length})</span>
            </h2>
            {izabran && (
              <Button variant="outline" size="sm" onClick={() => setIzabran(null)}>
                Prikaži sve
              </Button>
            )}
          </div>

          <MobilnaLista>
            {loading && !rows
              ? Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-[110px] animate-pulse rounded-xl border border-border bg-card" />
                ))
              : spisak.map((r) => {
                  const stao = gdeJeStao(r)
                  return (
                    <RedKartica key={r.id} onClick={() => setOtvoren(r)}>
                      <div className="flex items-center gap-2">
                        <span className="truncate font-medium text-foreground">{r.ime || 'Bez imena'}</span>
                        {r.test && <Cip ok={false}>Proba</Cip>}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">{r.email || '-'}</div>
                      <div className="mt-2 text-xs text-muted-foreground">
                        Registrovan {fmtDMY(r.registrovan)} · <Uredjaji r={r} />
                      </div>
                      <div className="mt-1 text-xs">
                        {stao ? (
                          <span className="text-red-600">Stao pre: {stao.naziv}</span>
                        ) : (
                          <span className="text-green-700">Prošao sve korake</span>
                        )}
                        <span className="text-muted-foreground">
                          {' '}
                          · mejlova {r.mejlova_poslato}, otvoreno {r.mejlova_otvoreno}
                        </span>
                      </div>
                    </RedKartica>
                  )
                })}
          </MobilnaLista>

          <Card className="hidden overflow-hidden p-0 md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Trener</TableHead>
                  <TableHead>Registrovan</TableHead>
                  <TableHead>Stao pre koraka</TableHead>
                  <TableHead>Prijave</TableHead>
                  <TableHead>Mejlovi</TableHead>
                  <TableHead>Poslednja aktivnost</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && !rows ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i} className="hover:bg-transparent">
                      <TableCell colSpan={6}>
                        <div className="h-4 w-full animate-pulse rounded bg-muted" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : spisak.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={6} className="py-12 text-center text-sm text-muted-foreground">
                      Nema trenera u ovom periodu.
                    </TableCell>
                  </TableRow>
                ) : (
                  spisak.map((r) => {
                    const stao = gdeJeStao(r)
                    return (
                      <TableRow key={r.id} className="cursor-pointer align-top" onClick={() => setOtvoren(r)}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="truncate font-medium text-foreground">{r.ime || 'Bez imena'}</span>
                            {r.test && <Cip ok={false}>Proba</Cip>}
                          </div>
                          <div className="truncate text-xs text-muted-foreground">{r.email || '-'}</div>
                        </TableCell>
                        <TableCell className="tabular-nums text-muted-foreground">{fmtDMY(r.registrovan)}</TableCell>
                        <TableCell>
                          {stao ? (
                            <span className="text-sm text-red-600">{stao.naziv}</span>
                          ) : (
                            <span className="text-sm text-green-700">Prošao sve</span>
                          )}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          <Uredjaji r={r} />
                        </TableCell>
                        <TableCell className="tabular-nums text-sm text-muted-foreground">
                          {r.mejlova_poslato} poslato, {r.mejlova_otvoreno} otvoreno
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{prePre(r.poslednja_aktivnost)}</TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </Card>
        </>
      )}

      <Dosije red={otvoren} onClose={() => setOtvoren(null)} />
    </div>
  )
}
