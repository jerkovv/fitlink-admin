// Dosije klijenta: svi treninzi sa serijama, programi, ishrana, mere i clanarine (admin_vezbac_dosije).
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2, TriangleAlert } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { fmtDMY, fmtInt, kadAktivan, nazivPlatforme, prePre } from '@/lib/format'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { GOAL_OPTIONS } from '@/lib/goals'
import {
  Brojka, IshranaDani, Makroi, Oznaka, Prazno, ProgramDani, Sekcija, Sklopivo, Tabela, Tabovi, rsd, td, tr, trajanje,
} from '@/components/dosije/Delovi'
import type { DanIshrane, DanPrograma } from '@/components/dosije/Delovi'
import { TreningKartica, TreningProzor } from '@/components/dosije/TreningProzor'
import type { TreningRed } from '@/components/dosije/TreningProzor'

type Trening = TreningRed
type Dosije = {
  success: boolean
  osnovno: {
    ime: string | null; telefon: string | null; mejl: string | null; registrovan: string | null; poslednja_prijava: string | null
    poslednji_ulazak: string | null; trener_id: string | null; trener: string | null; cilj: string | null; visina: number | null
    tezina: number | null; godiste: number | null; pol: string | null; nacin_rada: string | null; napomena: string | null
    od: string | null; izvor: string | null; max_puls: number | null; puls_mirovanja: number | null
  }
  brojke: Record<string, number | string | null>
  uredjaji: { platforma: string; od: string; osvezen: string }[]
  treninzi: Trening[]
  programi: { id: string; naziv: string; opis: string | null; cilj: string | null; nivo: string | null; aktivan: boolean; dodeljen: string; poslat: string | null; trenutni_dan: number | null; dani: DanPrograma[] }[]
  ishrana: { id: string; naziv: string; cilj: string | null; kcal: number | null; proteini: number | null; ugljeni: number | null; masti: number | null; napomena: string | null; aktivan: boolean; dodeljen: string; poslat: string | null; dani: DanIshrane[] }[]
  unos_hrane: { dan: string; kcal: number; proteini: number; ugljeni: number; masti: number; stavke: { obrok: string | null; namirnica: string | null; grama: number | null; kcal: number | null }[] }[]
  mere: Record<string, string | number | boolean | null>[]
  rekordi: { vezba: string | null; misic: string | null; kg: number | null; ponavljanja: number | null; kad: string | null; e1rm: number | null; volumen: number | null }[]
  izvestaji: Record<string, string | number | null>[]
  termini: { dan: string; pocetak: string; vrsta: string | null; minuta: number | null; status: string; kasno_otkazan: boolean; naplacen: boolean | null }[]
  clanarine: { paket: string | null; cena: number | null; status: string; od: string | null; do: string | null; treninga: number | null; iskorisceno: number | null; pauzirana: string | null; dana_pauze: number | null }[]
  kupovine: { paket: string | null; cena: number | null; nacin: string | null; status: string; zatrazeno: string; placeno: string | null }[]
}

type Tab = 'pregled' | 'treninzi' | 'program' | 'ishrana' | 'napredak' | 'termini'

const statusTermina: Record<string, { t: string; ton: 'zelena' | 'zuta' | 'crvena' | 'siva' }> = {
  attended: { t: 'Došao', ton: 'zelena' }, booked: { t: 'Zakazan', ton: 'zuta' }, cancelled: { t: 'Otkazan', ton: 'siva' },
}
const MERE: [string, string][] = [
  ['tezina', 'Težina kg'], ['masti', 'Masti %'], ['struk', 'Struk'], ['grudi', 'Grudi'], ['gluteus', 'Gluteus'],
  ['ruka_d', 'Ruka D'], ['ruka_l', 'Ruka L'], ['butina_d', 'Butina D'], ['butina_l', 'Butina L'],
]
const IZVESTAJ_POLJA: [string, string][] = [
  ['tezina_kg', 'Težina'], ['struk_cm', 'Struk'], ['biceps_cm', 'Biceps'], ['butina_cm', 'Butina'], ['energija', 'Energija'],
  ['san', 'San'], ['stres', 'Stres'], ['apetit', 'Apetit'], ['ishrana', 'Ishrana'], ['koraci', 'Koraci'], ['voda_l', 'Voda l'],
]

export default function VezbacDosije({ id }: { id: string }) {
  const nav = useNavigate()
  const [d, setD] = useState<Dosije | null>(null)
  const [greska, setGreska] = useState(false)
  const [tab, setTab] = useState<Tab>('pregled')
  const [prikazano, setPrikazano] = useState(50)
  const [otvoren, setOtvoren] = useState<Trening | null>(null)
  const zatvori = useCallback(() => setOtvoren(null), [])

  useEffect(() => {
    let otkazano = false
    setD(null); setGreska(false)
    supabase.rpc('admin_vezbac_dosije', { p_athlete_id: id }).then(({ data, error }) => {
      if (otkazano) return
      const res = data as Dosije | null
      if (error || !res?.success) setGreska(true)
      else setD(res)
    })
    return () => { otkazano = true }
  }, [id])

  // Treninzi po mesecima, za pregled ritma.
  const poMesecima = useMemo(() => {
    const m = new Map<string, number>()
    for (const t of d?.treninzi ?? []) {
      if (!t.kraj) continue
      const k = t.kraj.slice(0, 7)
      m.set(k, (m.get(k) ?? 0) + 1)
    }
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12)
  }, [d])

  if (greska) {
    return (
      <Card className="flex flex-col items-center gap-3 border-dashed py-14 text-center">
        <TriangleAlert className="h-6 w-6 text-destructive" />
        <div className="text-sm text-muted-foreground">Dosije nije učitan. Osveži stranicu.</div>
      </Card>
    )
  }
  if (!d) {
    return <div className="flex items-center gap-2 py-16 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Učitavam dosije...</div>
  }

  const o = d.osnovno
  const b = d.brojke
  const num = (k: string) => (typeof b[k] === 'number' ? (b[k] as number) : Number(b[k]) || 0)
  const maxMesec = Math.max(1, ...poMesecima.map(([, n]) => n))

  const tabovi: { id: Tab; naziv: string; broj?: number }[] = [
    { id: 'pregled', naziv: 'Pregled' },
    { id: 'treninzi', naziv: 'Treninzi', broj: d.treninzi.length },
    { id: 'program', naziv: 'Program', broj: d.programi.length },
    { id: 'ishrana', naziv: 'Ishrana', broj: d.ishrana.length + d.unos_hrane.length },
    { id: 'napredak', naziv: 'Napredak', broj: d.mere.length + d.rekordi.length + d.izvestaji.length },
    { id: 'termini', naziv: 'Termini i članarine', broj: d.termini.length + d.clanarine.length },
  ]

  return (
    <div>
      <Tabovi tabovi={tabovi} aktivan={tab} promeni={setTab} />

      {tab === 'pregled' && (
        <div className="space-y-4 sm:space-y-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Brojka vrednost={fmtInt(num('treninga'))} oznaka="Završenih treninga" dodatno={`${fmtInt(num('treninga_30d'))} u 30 dana, ${fmtInt(num('treninga_7d'))} u 7 dana`} istaknuto />
            <Brojka vrednost={b.poslednji_trening ? prePre(String(b.poslednji_trening)) : 'nikad'} oznaka="Poslednji trening" dodatno={b.prvi_trening ? `prvi ${fmtDMY(String(b.prvi_trening))}` : undefined} />
            <Brojka vrednost={fmtInt(num('serija'))} oznaka="Urađenih serija" dodatno={`${fmtInt(num('volumen_ukupno'))} kg ukupno podignuto`} />
            <Brojka vrednost={trajanje(num('minuta_ukupno') * 60)} oznaka="Ukupno trenirao" dodatno={num('kcal_ukupno') ? `${fmtInt(num('kcal_ukupno'))} kcal` : undefined} />
            <Brojka vrednost={fmtInt(num('rekorda'))} oznaka="Ličnih rekorda" />
            <Brojka vrednost={fmtInt(num('nezavrsenih'))} oznaka="Nezavršenih treninga" />
            <Brojka vrednost={fmtInt(num('unosa_hrane'))} oznaka="Unosa hrane" />
            <Brojka vrednost={fmtInt(num('poruka'))} oznaka="Poruka sa trenerom" />
          </div>

          <div className="grid gap-4 sm:gap-6 md:grid-cols-2">
            <Sekcija naslov="Podaci">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm [&>dd]:min-w-0 [&>dd]:break-words">
                <dt className="text-muted-foreground">Trener</dt>
                <dd>{o.trener_id ? <button type="button" className="-my-2 inline-flex min-h-10 items-center text-left text-brand hover:underline md:my-0 md:min-h-0" onClick={() => nav(`/treneri/${o.trener_id}`)}>{o.trener ?? 'Trener'}</button> : 'Bez trenera'}</dd>
                <dt className="text-muted-foreground">Mejl</dt><dd className="text-foreground [overflow-wrap:anywhere] md:truncate">{o.mejl ?? '-'}</dd>
                <dt className="text-muted-foreground">Telefon</dt><dd className="text-foreground">{o.telefon ?? '-'}</dd>
                <dt className="text-muted-foreground">Cilj</dt><dd className="text-foreground">{GOAL_OPTIONS.find((g) => g.value === o.cilj)?.label ?? o.cilj ?? '-'}</dd>
                <dt className="text-muted-foreground">Visina i težina</dt><dd className="text-foreground">{o.visina ?? '-'} cm, {o.tezina ?? '-'} kg</dd>
                <dt className="text-muted-foreground">Godište, pol</dt><dd className="text-foreground">{o.godiste ?? '-'}, {o.pol === 'male' ? 'muški' : o.pol === 'female' ? 'ženski' : o.pol ?? '-'}</dd>
                <dt className="text-muted-foreground">Način rada</dt><dd className="text-foreground">{o.nacin_rada ?? 'uživo'}</dd>
                <dt className="text-muted-foreground">Puls max / mirovanja</dt><dd className="text-foreground">{o.max_puls ?? '-'} / {o.puls_mirovanja ?? '-'}</dd>
                <dt className="text-muted-foreground">Kod trenera od</dt><dd className="text-foreground">{fmtDMY(o.od)}</dd>
                <dt className="text-muted-foreground">Poslednji ulazak</dt><dd className="text-foreground">{kadAktivan(o.poslednji_ulazak ?? o.poslednja_prijava)}</dd>
              </dl>
              {o.napomena && <p className="mt-3 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">{o.napomena}</p>}
            </Sekcija>
            <div className="space-y-4 sm:space-y-6">
              <Sekcija naslov="Treninzi po mesecima">
                {poMesecima.length ? (
                  <div className="space-y-1.5">
                    {poMesecima.map(([m, n]) => (
                      <div key={m} className="flex items-center gap-3 text-sm">
                        <span className="w-16 shrink-0 tabular-nums text-muted-foreground">{m.slice(5)}.{m.slice(0, 4)}</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-brand" style={{ width: `${(n / maxMesec) * 100}%` }} />
                        </div>
                        <span className="w-8 shrink-0 text-right tabular-nums text-foreground">{n}</span>
                      </div>
                    ))}
                  </div>
                ) : <Prazno>Još nijedan završen trening.</Prazno>}
              </Sekcija>
              <Sekcija naslov="Uređaji">
                {d.uredjaji.length ? (
                  <ul className="space-y-2 text-sm">
                    {d.uredjaji.map((u, i) => (
                      <li key={i} className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-3">
                        <span className="text-foreground">{nazivPlatforme(u.platforma)}</span>
                        <span className="text-muted-foreground">od {fmtDMY(u.od)}, poslednje {kadAktivan(u.osvezen)}</span>
                      </li>
                    ))}
                  </ul>
                ) : <Prazno>Nema aplikaciju na telefonu.</Prazno>}
              </Sekcija>
            </div>
          </div>
        </div>
      )}

      {tab === 'treninzi' && (
        <div>
          <p className="mb-4 text-sm text-muted-foreground">Treninzi koje je klijent radio kroz FitLink. Klik otvara puls, kalorije i svaku seriju.</p>
          {d.treninzi.length ? (
            <div className="space-y-3">
              {d.treninzi.slice(0, prikazano).map((t) => (
                <TreningKartica key={t.id} t={t} otvori={() => setOtvoren(t)} />
              ))}
              {d.treninzi.length > prikazano && (
                <div className="pt-2 text-center">
                  <Button variant="outline" size="sm" onClick={() => setPrikazano((n) => n + 100)}>
                    Prikaži još ({fmtInt(d.treninzi.length - prikazano)})
                  </Button>
                </div>
              )}
            </div>
          ) : <Prazno>Nema nijedan trening.</Prazno>}
          {otvoren && <TreningProzor t={otvoren} zatvori={zatvori} />}
        </div>
      )}

      {tab === 'program' && (
        <Sekcija naslov="Programi" desno="Ono što klijent vidi danas, bez obrisanih vežbi">
          {d.programi.length ? (
            <div className="space-y-2">
              {d.programi.map((p) => (
                <Sklopivo key={p.id} otvoreno={p.aktivan} naslov={p.naziv}
                  podnaslov={[p.cilj, p.nivo, `${p.dani.length} dana`, p.trenutni_dan ? `sledeći dan ${p.trenutni_dan}` : null].filter(Boolean).join(' · ')}
                  desno={<span className="flex flex-col items-end gap-1">
                    {p.aktivan ? <Oznaka ton="zelena">aktivan</Oznaka> : <Oznaka>stari</Oznaka>}
                    {p.poslat ? `poslat ${fmtDMY(p.poslat)}` : <Oznaka ton="zuta">nacrt, klijent ga ne vidi</Oznaka>}
                  </span>}>
                  {p.opis && <p className="mb-3 text-sm text-muted-foreground">{p.opis}</p>}
                  <ProgramDani dani={p.dani} />
                </Sklopivo>
              ))}
            </div>
          ) : <Prazno>Nema dodeljen program.</Prazno>}
        </Sekcija>
      )}

      {tab === 'ishrana' && (
        <div className="space-y-4 sm:space-y-6">
          <Sekcija naslov="Plan ishrane od trenera">
            {d.ishrana.length ? (
              <div className="space-y-2">
                {d.ishrana.map((p) => (
                  <Sklopivo key={p.id} otvoreno={p.aktivan} naslov={p.naziv}
                    podnaslov={[p.cilj, p.kcal ? `cilj ${fmtInt(p.kcal)} kcal` : null, p.proteini ? `P ${fmtInt(p.proteini)} g` : null].filter(Boolean).join(' · ')}
                    desno={p.poslat ? `poslat ${fmtDMY(p.poslat)}` : <Oznaka ton="zuta">nacrt</Oznaka>}>
                    {p.napomena && <p className="mb-3 text-sm text-muted-foreground">{p.napomena}</p>}
                    <IshranaDani dani={p.dani} />
                  </Sklopivo>
                ))}
              </div>
            ) : <Prazno>Nema plan ishrane.</Prazno>}
          </Sekcija>
          <Sekcija naslov="Šta je klijent upisao da je jeo" desno="Poslednjih 120 dana sa unosom">
            {d.unos_hrane.length ? (
              <div className="space-y-2">
                {d.unos_hrane.map((u) => (
                  <Sklopivo key={u.dan} naslov={fmtDMY(u.dan)} desno={<Makroi kcal={u.kcal} p={u.proteini} u={u.ugljeni} m={u.masti} />}>
                    <Tabela slozi kolone={['Obrok', 'Namirnica', 'Grama', 'kcal']} minSirina={480}>
                      {u.stavke.map((s, i) => (
                        <tr key={i} className={tr}>
                          <td className={`${td} text-muted-foreground`}>{s.obrok ?? '-'}</td>
                          <td className={td}>{s.namirnica ?? '-'}</td>
                          <td className={`${td} tabular-nums`}>{fmtInt(s.grama)}</td>
                          <td className={`${td} tabular-nums`}>{fmtInt(s.kcal)}</td>
                        </tr>
                      ))}
                    </Tabela>
                  </Sklopivo>
                ))}
              </div>
            ) : <Prazno>Nije upisivao hranu.</Prazno>}
          </Sekcija>
        </div>
      )}

      {tab === 'napredak' && (
        <div className="space-y-4 sm:space-y-6">
          <Sekcija naslov="Mere">
            {d.mere.length ? (
              <Tabela slozi kolone={['Dan', ...MERE.map(([, n]) => n), 'Upisao']} minSirina={900}>
                {d.mere.map((m, i) => (
                  <tr key={i} className={tr}>
                    <td className={`${td} text-muted-foreground`}>{fmtDMY(String(m.dan))}</td>
                    {MERE.map(([k]) => <td key={k} className={`${td} tabular-nums`}>{m[k] == null ? '' : String(m[k])}</td>)}
                    <td className={`${td} text-xs text-muted-foreground`}>{m.uneo_trener ? 'trener' : 'klijent'}</td>
                  </tr>
                ))}
              </Tabela>
            ) : <Prazno>Nema upisanih mera.</Prazno>}
          </Sekcija>
          <Sekcija naslov="Lični rekordi" desno="Po proceni maksimuma za 1 ponavljanje">
            {d.rekordi.length ? (
              <Tabela slozi kolone={['Vežba', 'Najviše kg', 'Procena 1RM', 'Najveći volumen', 'Kad']} minSirina={640}>
                {d.rekordi.map((r, i) => (
                  <tr key={i} className={tr}>
                    <td className={td}><span><span className="text-foreground">{r.vezba ?? '-'}</span>{r.misic && <span className="ml-2 text-xs text-muted-foreground">{r.misic}</span>}</span></td>
                    <td className={`${td} tabular-nums`}>{r.kg != null ? `${r.kg} kg × ${r.ponavljanja ?? '-'}` : '-'}</td>
                    <td className={`${td} tabular-nums`}>{r.e1rm != null ? `${fmtInt(r.e1rm)} kg` : '-'}</td>
                    <td className={`${td} tabular-nums`}>{r.volumen != null ? `${fmtInt(r.volumen)} kg` : '-'}</td>
                    <td className={`${td} text-muted-foreground`}>{fmtDMY(r.kad)}</td>
                  </tr>
                ))}
              </Tabela>
            ) : <Prazno>Nema rekorda.</Prazno>}
          </Sekcija>
          <Sekcija naslov="Nedeljni izveštaji (online)">
            {d.izvestaji.length ? (
              <div className="space-y-2">
                {d.izvestaji.map((iz, i) => (
                  <Sklopivo key={i} naslov={`Nedelja od ${fmtDMY(String(iz.nedelja))}`}
                    desno={iz.pregledano_at ? 'trener pregledao' : <Oznaka ton="zuta">nije pregledan</Oznaka>}>
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-4">
                      {IZVESTAJ_POLJA.filter(([k]) => iz[k] != null).map(([k, n]) => (
                        <div key={k}><dt className="text-xs text-muted-foreground">{n}</dt><dd className="tabular-nums text-foreground">{String(iz[k])}</dd></div>
                      ))}
                    </dl>
                    {iz.napomena && <p className="mt-3 text-sm text-foreground">Klijent: {String(iz.napomena)}</p>}
                    {iz.odgovor && <p className="mt-1 text-sm text-brand">Trener: {String(iz.odgovor)}</p>}
                  </Sklopivo>
                ))}
              </div>
            ) : <Prazno>Nema nedeljnih izveštaja.</Prazno>}
          </Sekcija>
        </div>
      )}

      {tab === 'termini' && (
        <div className="space-y-4 sm:space-y-6">
          <Sekcija naslov="Članarine">
            {d.clanarine.length ? (
              <Tabela slozi kolone={['Paket', 'Cena', 'Status', 'Od', 'Do', 'Treninga']} minSirina={640}>
                {d.clanarine.map((c, i) => (
                  <tr key={i} className={tr}>
                    <td className={`${td} font-medium text-foreground`}><span>{c.paket ?? '-'}{c.pauzirana && <span className="ml-2"><Oznaka ton="zuta">pauzirana</Oznaka></span>}</span></td>
                    <td className={`${td} tabular-nums`}>{rsd(c.cena)}</td>
                    <td className={td}><Oznaka ton={c.status === 'active' ? 'zelena' : 'siva'}>{c.status === 'active' ? 'aktivna' : 'istekla'}</Oznaka></td>
                    <td className={`${td} text-muted-foreground`}>{fmtDMY(c.od)}</td>
                    <td className={`${td} text-muted-foreground`}>{fmtDMY(c.do)}</td>
                    <td className={`${td} tabular-nums`}>{c.treninga ? `${c.iskorisceno ?? 0} / ${c.treninga}` : 'bez ograničenja'}</td>
                  </tr>
                ))}
              </Tabela>
            ) : <Prazno>Nema članarina.</Prazno>}
          </Sekcija>
          <Sekcija naslov="Zahtevi za članarinu i uplate">
            {d.kupovine.length ? (
              <Tabela slozi kolone={['Zatraženo', 'Paket', 'Cena', 'Način', 'Status', 'Plaćeno']} minSirina={640}>
                {d.kupovine.map((k, i) => (
                  <tr key={i} className={tr}>
                    <td className={`${td} text-muted-foreground`}>{fmtDMY(k.zatrazeno)}</td>
                    <td className={td}>{k.paket ?? '-'}</td>
                    <td className={`${td} tabular-nums`}>{rsd(k.cena)}</td>
                    <td className={td}>{k.nacin ?? '-'}</td>
                    <td className={td}>{k.status}</td>
                    <td className={`${td} text-muted-foreground`}>{fmtDMY(k.placeno)}</td>
                  </tr>
                ))}
              </Tabela>
            ) : <Prazno>Nema zahteva.</Prazno>}
          </Sekcija>
          <Sekcija naslov="Termini" desno="Poslednjih 300">
            {d.termini.length ? (
              <Tabela slozi kolone={['Dan', 'Vreme', 'Vrsta', 'Status']} minSirina={520}>
                {d.termini.map((t, i) => {
                  const st = statusTermina[t.status] ?? { t: t.status, ton: 'siva' as const }
                  return (
                    <tr key={i} className={tr}>
                      <td className={`${td} text-muted-foreground`}>{fmtDMY(t.dan)}</td>
                      <td className={`${td} tabular-nums`}>{t.pocetak.slice(0, 5)}{t.minuta ? ` (${t.minuta} min)` : ''}</td>
                      <td className={td}>{t.vrsta ?? '-'}</td>
                      <td className={td}><span><Oznaka ton={st.ton}>{st.t}</Oznaka>{t.kasno_otkazan && <span className="ml-2"><Oznaka ton="crvena">kasno otkazan</Oznaka></span>}</span></td>
                    </tr>
                  )
                })}
              </Tabela>
            ) : <Prazno>Nema termina.</Prazno>}
          </Sekcija>
        </div>
      )}
    </div>
  )
}
