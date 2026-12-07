import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CreditCard, FlaskConical, Loader2, ShieldAlert, Trash2, TriangleAlert, X } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { cn } from '@/lib/utils'

/**
 * Brisanje trenera iz admin panela.
 *
 * Odluka vlasnika: nestaje SVE - nalog trenera, nalozi svih njegovih klijenata i svi
 * njihovi podaci. Nepovratno, pa prozor prvo ucitava admin_brisanje_pregled i pokazuje
 * tacno sta nestaje, a crveno dugme se pali tek kad se upise mejl trenera.
 * Samo brisanje radi edge funkcija admin-obrisi-trenera (Stripe, baza, fajlovi).
 */

type Osoba = { id: string; ime: string | null; email: string | null; razlog?: string | null }

type Pregled = {
  error?: string
  trener: { id: string; ime: string | null; email: string | null; is_test: boolean }
  klijenti: Osoba[]
  preskoceni: Osoba[]
  broj: Record<string, number>
  stripe: {
    status: string | null
    plan: string | null
    ima_pretplatu: boolean
    ima_kupca: boolean
    treba_otkazati: boolean
    access_until: string | null
  }
}

type Rezultat = {
  success?: boolean
  obrisano_klijenata?: number
  stripe?: { otkazane: { id: string; status: string }[] }
  fajlovi?: { ukupno: number; obrisano: number; greske: string[] }
}

type Faza = 'ucitava' | 'pregled' | 'brise' | 'greska'

// Srpska mnozina: 1 klijent, 2 klijenta, 5 klijenata (11-14 idu u "mnogo").
function mnozina(n: number, jedan: string, dva: string, pet: string): string {
  const d = n % 10
  const s = n % 100
  if (d === 1 && s !== 11) return jedan
  if (d >= 2 && d <= 4 && (s < 12 || s > 14)) return dva
  return pet
}

const STAVKE: { k: string; oblici: [string, string, string] }[] = [
  { k: 'klijenti', oblici: ['klijent sa nalogom', 'klijenta sa nalogom', 'klijenata sa nalogom'] },
  { k: 'programi', oblici: ['šablon programa', 'šablona programa', 'šablona programa'] },
  { k: 'dodeljeni_programi', oblici: ['dodeljen program', 'dodeljena programa', 'dodeljenih programa'] },
  { k: 'planovi_ishrane', oblici: ['plan ishrane', 'plana ishrane', 'planova ishrane'] },
  { k: 'treninzi', oblici: ['trening', 'treninga', 'treninga'] },
  { k: 'serije', oblici: ['upisana serija', 'upisane serije', 'upisanih serija'] },
  { k: 'termini_buduci', oblici: ['zakazan termin', 'zakazana termina', 'zakazanih termina'] },
  { k: 'termini_prosli', oblici: ['prošli termin', 'prošla termina', 'prošlih termina'] },
  { k: 'clanarine', oblici: ['članarina', 'članarine', 'članarina'] },
  { k: 'poruke', oblici: ['poruka', 'poruke', 'poruka'] },
  { k: 'vezbe', oblici: ['sopstvena vežba', 'sopstvene vežbe', 'sopstvenih vežbi'] },
  { k: 'namirnice', oblici: ['sopstvena namirnica', 'sopstvene namirnice', 'sopstvenih namirnica'] },
  { k: 'fajlovi', oblici: ['fajl (slike)', 'fajla (slike)', 'fajlova (slike)'] },
]

const STATUS: Record<string, string> = {
  active: 'aktivna',
  trialing: 'u probnom periodu',
  past_due: 'kasni sa uplatom',
  incomplete: 'nedovršena',
  canceled: 'otkazana',
  expired: 'istekla',
}

// Greska iz edge funkcije stize kao Response u error.context; tekst je u telu.
async function porukaGreske(error: unknown): Promise<string> {
  const ctx = (error as { context?: unknown })?.context
  if (ctx instanceof Response) {
    try {
      const telo = (await ctx.clone().json()) as { error?: string; detalj?: string | null }
      if (telo?.error) return telo.detalj ? `${telo.error} (${telo.detalj})` : telo.error
    } catch {
      // telo nije JSON
    }
  }
  return (error as Error)?.message || 'Nepoznata greška'
}

export function ObrisiTrenera({ trainerId, ime }: { trainerId: string; ime?: string | null }) {
  const nav = useNavigate()
  const [otvoren, setOtvoren] = useState(false)
  const [faza, setFaza] = useState<Faza>('ucitava')
  const [pregled, setPregled] = useState<Pregled | null>(null)
  const [greska, setGreska] = useState<string | null>(null)
  const [potvrda, setPotvrda] = useState('')

  const ucitaj = async () => {
    setFaza('ucitava')
    setGreska(null)
    setPregled(null)
    const { data, error } = await supabase.rpc('admin_brisanje_pregled', { p_trainer_id: trainerId })
    if (error) {
      setGreska('Pregled nije učitan: ' + error.message)
      setFaza('greska')
      return
    }
    const p = data as Pregled
    if (p?.error) {
      setGreska(
        p.error === 'admin'
          ? 'Ovo je admin nalog i ne može da se obriše.'
          : p.error === 'zabranjeno'
            ? 'Nemaš pravo na brisanje.'
            : 'Ovaj nalog nije trener ili je već obrisan.',
      )
      setFaza('greska')
      return
    }
    setPregled(p)
    setFaza('pregled')
  }

  const otvori = () => {
    setPotvrda('')
    setOtvoren(true)
    void ucitaj()
  }

  const zatvori = (o: boolean) => {
    // Dok brisanje traje prozor ne sme da se zatvori.
    if (!o && faza === 'brise') return
    setOtvoren(o)
  }

  const email = pregled?.trener.email ?? ''
  const poklapa = email !== '' && potvrda.trim().toLowerCase() === email.trim().toLowerCase()

  const obrisi = async () => {
    if (!pregled || !poklapa) return
    setFaza('brise')
    setGreska(null)
    const { data, error } = await supabase.functions.invoke('admin-obrisi-trenera', {
      body: { trainer_id: trainerId, potvrda: potvrda.trim() },
    })
    if (error) {
      setGreska(await porukaGreske(error))
      setFaza('greska')
      return
    }
    const r = data as Rezultat
    if (!r?.success) {
      setGreska('Brisanje nije potvrđeno. Osveži stranicu i proveri da li trener još postoji.')
      setFaza('greska')
      return
    }
    const n = r.obrisano_klijenata ?? 0
    const imeTrenera = pregled.trener.ime || email
    toast.success(
      n > 0
        ? `Obrisan je trener ${imeTrenera} i ${n} ${mnozina(n, 'klijent', 'klijenta', 'klijenata')}.`
        : `Obrisan je trener ${imeTrenera}.`,
    )
    if (r.fajlovi && r.fajlovi.greske.length > 0) {
      toast.warning(`Neki fajlovi nisu obrisani (${r.fajlovi.obrisano} od ${r.fajlovi.ukupno}).`)
    }
    setOtvoren(false)
    nav('/treneri')
  }

  const b = pregled?.broj ?? {}
  const st = pregled?.stripe

  return (
    <>
      <Card className="border-destructive/40 p-4 sm:p-6">
        <div className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-destructive">
          Opasna zona
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="font-semibold text-foreground">Obriši trenera</div>
            <p className="max-w-prose text-sm text-muted-foreground">
              Briše nalog {ime ? <span className="text-foreground">{ime}</span> : 'trenera'}, naloge svih
              njegovih klijenata i sve njihove podatke. Aktivna Stripe pretplata se odmah otkazuje.
              Ne može da se vrati.
            </p>
          </div>
          <Button variant="destructive" onClick={otvori} className="w-full shrink-0 sm:w-auto">
            <Trash2 className="h-4 w-4" />
            Obriši trenera
          </Button>
        </div>
      </Card>

      <AlertDialog open={otvoren} onOpenChange={zatvori}>
        <AlertDialogContent
          onEscapeKeyDown={(e) => faza === 'brise' && e.preventDefault()}
          className={cn(
            // Telefon: ceo ekran. Od sm: centriran prozor, malo siri zbog spiska.
            'top-0 max-h-[100dvh] rounded-none border-0 pt-[calc(env(safe-area-inset-top)+1.25rem)]',
            'sm:max-h-[88vh] sm:max-w-lg sm:rounded-xl sm:border sm:pt-6',
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="h-5 w-5 shrink-0" />
              Brisanje trenera
            </AlertDialogTitle>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => zatvori(false)}
              disabled={faza === 'brise'}
              aria-label="Zatvori"
              className="-mr-2 -mt-2 shrink-0"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <AlertDialogDescription>
            Brisanje je trajno. Podaci se ne mogu vratiti, ni iz admin panela ni iz baze.
          </AlertDialogDescription>

          {faza === 'ucitava' && (
            <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Učitavam šta će biti obrisano
            </div>
          )}

          {faza === 'greska' && (
            <div className="mt-4 space-y-3">
              <div className="flex gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-foreground">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                <span>{greska}</span>
              </div>
              <AlertDialogFooter className="mt-4">
                <Button variant="outline" onClick={() => zatvori(false)}>
                  Zatvori
                </Button>
                <Button variant="secondary" onClick={() => void ucitaj()}>
                  Učitaj ponovo
                </Button>
              </AlertDialogFooter>
            </div>
          )}

          {(faza === 'pregled' || faza === 'brise') && pregled && (
            <div className="mt-4 space-y-5">
              <div className="rounded-lg bg-muted p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-foreground">{pregled.trener.ime || 'Bez imena'}</span>
                  {pregled.trener.is_test ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-background px-2 py-0.5 text-xs text-muted-foreground">
                      <FlaskConical className="h-3 w-3" />
                      Test nalog
                    </span>
                  ) : (
                    <span className="rounded-full bg-destructive/15 px-2 py-0.5 text-xs font-semibold text-destructive">
                      Pravi korisnik
                    </span>
                  )}
                </div>
                <div className="break-all text-sm text-muted-foreground">{email}</div>
              </div>

              <div>
                <div className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Nestaje
                </div>
                <ul className="grid grid-cols-2 gap-2">
                  {STAVKE.map(({ k, oblici }) => {
                    const n = b[k] ?? 0
                    return (
                      <li
                        key={k}
                        className={cn(
                          'rounded-lg border border-border px-3 py-2',
                          n === 0 && 'opacity-50',
                        )}
                      >
                        <div className="font-display text-lg font-semibold tabular-nums text-foreground">
                          {n.toLocaleString('sr-RS')}
                        </div>
                        <div className="text-xs leading-snug text-muted-foreground">
                          {mnozina(n, ...oblici)}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </div>

              {pregled.klijenti.length > 0 && (
                <div>
                  <div className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Brišu se i ovi klijenti ({pregled.klijenti.length})
                  </div>
                  <ul className="max-h-56 divide-y divide-border overflow-y-auto rounded-lg border border-border">
                    {pregled.klijenti.map((k) => (
                      <li key={k.id} className="px-3 py-2 text-sm">
                        <div className="text-foreground">{k.ime || 'Bez imena'}</div>
                        <div className="break-all text-xs text-muted-foreground">{k.email}</div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {pregled.preskoceni.length > 0 && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
                  <div className="mb-1 font-medium text-foreground">
                    Ne brišu se ({pregled.preskoceni.length})
                  </div>
                  <p className="mb-2 text-muted-foreground">
                    Ovi klijenti su i treneri ili admini. Njihovi nalozi ostaju, samo gube vezu sa ovim trenerom.
                  </p>
                  <ul className="space-y-1">
                    {pregled.preskoceni.map((k) => (
                      <li key={k.id} className="break-all text-foreground">
                        {k.ime || k.email}{' '}
                        <span className="text-xs text-muted-foreground">
                          ({k.razlog === 'admin' ? 'admin' : 'trener'})
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {((b.vezbe_zadrzane ?? 0) > 0 || (b.namirnice_zadrzane ?? 0) > 0) && (
                <p className="text-sm text-muted-foreground">
                  Ostaju u bazi jer ih koristi neko drugi:{' '}
                  {[
                    (b.vezbe_zadrzane ?? 0) > 0 &&
                      `${b.vezbe_zadrzane} ${mnozina(b.vezbe_zadrzane, 'vežba', 'vežbe', 'vežbi')}`,
                    (b.namirnice_zadrzane ?? 0) > 0 &&
                      `${b.namirnice_zadrzane} ${mnozina(b.namirnice_zadrzane, 'namirnica', 'namirnice', 'namirnica')}`,
                  ]
                    .filter(Boolean)
                    .join(' i ')}
                  .
                </p>
              )}

              <div className="flex gap-2 rounded-lg border border-border p-3 text-sm">
                <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="text-muted-foreground">
                  {st?.treba_otkazati ? (
                    <>
                      <span className="font-medium text-foreground">
                        Stripe pretplata ({STATUS[st.status ?? ''] ?? st.status}) se otkazuje odmah.
                      </span>{' '}
                      Kartica se više ne naplaćuje, a za tekući period nema povraćaja novca.
                    </>
                  ) : st?.ima_kupca ? (
                    <>Stripe kupac postoji, bez aktivne pretplate. Ako kod kupca ipak postoji pretplata koja naplaćuje, otkazuje se odmah.</>
                  ) : (
                    <>Nema Stripe pretplate, ništa se ne otkazuje.</>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="potvrda-brisanja">
                  Za potvrdu upiši mejl trenera: <span className="break-all font-semibold">{email}</span>
                </Label>
                <Input
                  id="potvrda-brisanja"
                  type="email"
                  inputMode="email"
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={potvrda}
                  onChange={(e) => setPotvrda(e.target.value)}
                  disabled={faza === 'brise'}
                  placeholder={email}
                  className="h-11 md:h-10"
                />
              </div>

              {faza === 'brise' && (
                <div className="flex items-start gap-2 rounded-lg bg-muted p-3 text-sm text-muted-foreground" role="status">
                  <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" />
                  <span>
                    Brisanje u toku: proba, otkazivanje Stripe pretplate, brisanje podataka, pa brisanje
                    slika. Ne zatvaraj prozor.
                  </span>
                </div>
              )}

              <AlertDialogFooter className="mt-2">
                <Button variant="outline" onClick={() => zatvori(false)} disabled={faza === 'brise'} className="h-11 md:h-10">
                  Odustani
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => void obrisi()}
                  disabled={!poklapa || faza === 'brise'}
                  className="h-11 md:h-10"
                >
                  {faza === 'brise' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  {faza === 'brise' ? 'Brišem' : 'Trajno obriši'}
                </Button>
              </AlertDialogFooter>
            </div>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
