// Dosije trenera: sve sto je napravio i kako mu ide (admin_trener_dosije), samo za citanje.
// Aktivnost (admin_trener_aktivnost) se ucitava odvojeno, pa greska u jednom ne rusi drugo.
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2, TriangleAlert } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { fmtDMY, fmtDMYHM, fmtInt, kadAktivan, nazivPlatforme, prePre } from '@/lib/format'
import { Card } from '@/components/ui/card'
import {
  Brojka, mnozina, IshranaDani, Oznaka, Prazno, ProgramDani, Sekcija, Sklopivo, Tabela, Tabovi, rsd, td, tr,
} from '@/components/dosije/Delovi'
import type { DanIshrane, DanPrograma } from '@/components/dosije/Delovi'
import { normalizuj } from '@/lib/aktivnost'
import type { Aktivnost, RasporedRed } from '@/lib/aktivnost'
import { AktivnostTab, NaPrviPogled } from '@/components/dosije/Aktivnost'
import { RasporedNedelje, TerminiDetaljno } from '@/components/dosije/TerminiDetaljno'
import { KlijentiAktivnost } from '@/components/dosije/KlijentiAktivnost'
import type { IzDosijea } from '@/components/dosije/KlijentiAktivnost'
import { GreskaAktivnosti, UcitavaAktivnost } from '@/components/dosije/Grafikoni'

type Brojke = Record<string, number>
type Program = { id: string; naziv: string; opis: string | null; cilj: string | null; nivo: string | null; napravljen: string; dodeljen_puta: number; dani: DanPrograma[] }
type DodeljenProgram = { id: string; naziv: string; vezbac_id: string; vezbac: string | null; aktivan: boolean; dodeljen: string; poslat: string | null; dana: number; vezbi: number; treninga: number }
type Ishrana = { id: string; naziv: string; cilj: string | null; kcal: number | null; proteini: number | null; ugljeni: number | null; masti: number | null; napomena: string | null; napravljen: string; dodeljen_puta: number; dani: DanIshrane[] }
type DodeljenaIshrana = { id: string; naziv: string; vezbac_id: string; vezbac: string | null; kcal: number | null; aktivan: boolean; dodeljen: string; poslat: string | null }
type Uredjaj = { platforma: string; bundle: string | null; od: string; osvezen: string }
type Dosije = {
  success: boolean
  brojke: Brojke
  pretplata: { status: string; plan: string | null; access_until: string | null; trial_ends_at: string | null; last_payment_at: string | null; cancel_at_period_end: boolean | null; admin_note: string | null } | null
  uredjaji: Uredjaj[]
  programi: Program[]
  dodeljeni_programi: DodeljenProgram[]
  ishrana: Ishrana[]
  dodeljena_ishrana: DodeljenaIshrana[]
  vezbe_napravio: { id: string; naziv: string; misic: string | null; oprema: string | null; kategorija: string | null; javna: boolean; napravljena: string }[]
  namirnice_napravio: { id: string; naziv: string; kategorija: string | null; kcal: number | null; proteini: number | null; ugljeni: number | null; masti: number | null; javna: boolean; napravljena: string }[]
  termini: {
    vrste: { naziv: string; boja: string | null; mesta: number | null; minuta: number | null; arhivirana: boolean }[]
    raspored: { dan: number; pocetak: string; vrsta: string | null; aktivan: boolean }[]
    po_mesecima: { mesec: string; zakazano: number; doslo: number; otkazano: number; kasno_otkazano: number }[]
  }
  clanarine: {
    paketi: { naziv: string; treninga: number | null; dana: number | null; cena: number | null; aktivan: boolean; vrsta: string | null }[]
    kupovine: { vezbac_id: string; vezbac: string | null; paket: string | null; cena: number | null; nacin: string | null; status: string; zatrazeno: string; odluceno: string | null; placeno: string | null }[]
  }
  pozivi: { ime: string | null; mejl: string | null; status: string; poslat: string; iskoristio: string | null }[]
  mejlovi: { vrsta: string; korak: string | null; poslato: string; otvoren: string | null; kliknut: string | null; greska: string | null }[]
}
type Klijent = { athlete_id: string; full_name: string | null; joined_at: string; last_workout_at: string | null; workouts_30d: number; risk: string; membership: { plan_name: string | null; ends_on: string | null; days_left: number | null; sessions_total: number | null; sessions_used: number | null } | null; paid_total_rsd: number }

type Tab = 'pregled' | 'aktivnost' | 'klijenti' | 'programi' | 'ishrana' | 'termini' | 'clanarine' | 'pozivi'

const statusKupovine: Record<string, { t: string; ton: 'zelena' | 'zuta' | 'crvena' | 'siva' }> = {
  confirmed: { t: 'Potvrđeno', ton: 'zelena' }, pending: { t: 'Čeka', ton: 'zuta' },
  rejected: { t: 'Odbijeno', ton: 'crvena' }, cancelled: { t: 'Otkazano', ton: 'siva' },
}
const statusPoziva: Record<string, string> = { accepted: 'Prihvaćen', pending: 'Čeka', cancelled: 'Otkazan' }
const statusPretplate: Record<string, string> = { active: 'Aktivna', trialing: 'Proba', canceled: 'Otkazana', past_due: 'Kasni uplata', incomplete: 'Nedovršena', unpaid: 'Neplaćena' }
const vrstaMejla: Record<string, string> = { proba: 'Proba', povratak: 'Povratak', aplikacija: 'Aplikacija' }

export default function TrenerDosije({ id }: { id: string }) {
  const nav = useNavigate()
  const [d, setD] = useState<Dosije | null>(null)
  const [klijenti, setKlijenti] = useState<Klijent[] | null>(null)
  const [greska, setGreska] = useState(false)
  const [tab, setTab] = useState<Tab>('pregled')
  // undefined = ucitava, null = greska
  const [akt, setAkt] = useState<Aktivnost | null | undefined>(undefined)
  const [aktPokusaj, setAktPokusaj] = useState(0)

  useEffect(() => {
    let otkazano = false
    setAkt(undefined)
    supabase.rpc('admin_trener_aktivnost', { p_trainer_id: id }).then(
      ({ data, error }) => {
        if (otkazano) return
        const res = data as { success?: boolean } | null
        setAkt(error || !res || res.success === false ? null : normalizuj(res))
      },
      () => { if (!otkazano) setAkt(null) },
    )
    return () => { otkazano = true }
  }, [id, aktPokusaj])

  // Placeno i naziv paketa iz admin_trainer_athletes_detail, uz aktivnost klijenata.
  const izDosijea = useMemo<IzDosijea | undefined>(() => (
    klijenti ? new Map(klijenti.map((k) => [k.athlete_id, { placeno: k.paid_total_rsd ?? null, paket: k.membership?.plan_name ?? null }])) : undefined
  ), [klijenti])

  useEffect(() => {
    let otkazano = false
    setD(null); setGreska(false)
    Promise.all([
      supabase.rpc('admin_trener_dosije', { p_trainer_id: id }),
      supabase.rpc('admin_trainer_athletes_detail', { p_trainer_id: id }),
    ]).then(([a, b]) => {
      if (otkazano) return
      const res = a.data as Dosije | null
      if (a.error || !res?.success) { setGreska(true); return }
      setD(res)
      const kl = b.data as { success?: boolean; athletes?: Klijent[] } | null
      setKlijenti(kl?.success && Array.isArray(kl.athletes) ? kl.athletes : [])
    })
    return () => { otkazano = true }
  }, [id])

  if (!d && !greska) {
    return <div className="flex items-center gap-2 py-16 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Učitavam dosije...</div>
  }

  const greskaDosijea = (
    <Card className="flex flex-col items-center gap-3 border-dashed py-14 text-center">
      <TriangleAlert className="h-6 w-6 text-destructive" />
      <div className="text-sm text-muted-foreground">Dosije nije učitan. Osveži stranicu.</div>
    </Card>
  )
  const stanjeAkt = akt === undefined ? <UcitavaAktivnost /> : akt === null ? <GreskaAktivnosti ponovo={() => setAktPokusaj((n) => n + 1)} /> : null

  const b = d?.brojke
  const tabovi: { id: Tab; naziv: string; broj?: number }[] = [
    { id: 'pregled', naziv: 'Pregled' },
    { id: 'aktivnost', naziv: 'Aktivnost' },
    { id: 'klijenti', naziv: 'Klijenti', broj: b?.klijenata ?? (akt ? akt.klijenti_zbir.ukupno ?? akt.klijenti.length : undefined) },
    ...(d && b ? [
      { id: 'programi' as const, naziv: 'Programi', broj: b.sablona_programa + b.dodeljenih_programa },
      { id: 'ishrana' as const, naziv: 'Ishrana', broj: b.sablona_ishrane + b.dodeljenih_ishrana },
    ] : []),
    { id: 'termini', naziv: 'Termini', broj: b?.termina_ukupno ?? akt?.termini.ukupno ?? undefined },
    ...(d ? [
      { id: 'clanarine' as const, naziv: 'Članarine', broj: d.clanarine.kupovine.length },
      { id: 'pozivi' as const, naziv: 'Pozivi i mejlovi', broj: d.pozivi.length + d.mejlovi.length },
    ] : []),
  ]
  // Raspored iz aktivnosti (svez), a iz dosijea ako aktivnost nije stigla.
  const raspored: RasporedRed[] = akt && akt.termini.raspored.length
    ? akt.termini.raspored
    : (d?.termini.raspored ?? []).map((r) => ({ dan: r.dan, vreme: r.pocetak, vrsta: r.vrsta, aktivan: r.aktivan }))

  return (
    <div>
      <Tabovi tabovi={tabovi} aktivan={tab} promeni={setTab} />

      {tab === 'pregled' && (
        <div className="space-y-6">
          {akt ? <NaPrviPogled a={akt} /> : stanjeAkt}
          {!d || !b ? greskaDosijea : <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Brojka vrednost={fmtInt(b.klijenata)} oznaka="Klijenata" dodatno={`${fmtInt(b.poziva_prihvaceno)} od ${fmtInt(b.poziva)} poziva prihvaćeno`} istaknuto />
            <Brojka vrednost={fmtInt(b.treninga_klijenata)} oznaka="Treninga klijenata" dodatno={`${fmtInt(b.treninga_30d)} u poslednjih 30 dana`} />
            <Brojka vrednost={rsd(b.zarada_placeno_rsd)} oznaka="Naplaćeno kroz aplikaciju" dodatno={`${rsd(b.zarada_30d_rsd)} u 30 dana`} />
            <Brojka vrednost={fmtInt(b.clanarina_aktivnih)} oznaka="Aktivnih članarina" />
            <Brojka vrednost={fmtInt(b.sablona_programa)} oznaka="Programa napravio" dodatno={`${fmtInt(b.dodeljenih_programa)} dodeljeno klijentima`} />
            <Brojka vrednost={fmtInt(b.sablona_ishrane)} oznaka="Planova ishrane" dodatno={`${fmtInt(b.dodeljenih_ishrana)} dodeljeno`} />
            <Brojka vrednost={fmtInt(b.termina_ukupno)} oznaka="Termina" dodatno={`${fmtInt(b.termina_nadolazecih)} zakazano unapred`} />
            <Brojka vrednost={fmtInt(b.poruka)} oznaka="Poruka sa klijentima" dodatno={`${fmtInt(b.poruka_od_trenera)} poslao trener`} />
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <Sekcija naslov="Pretplata na FitLink">
              {d.pretplata ? (
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <dt className="text-muted-foreground">Status</dt><dd className="text-foreground">{statusPretplate[d.pretplata.status] ?? d.pretplata.status}{d.pretplata.plan ? `, ${d.pretplata.plan === 'monthly' ? 'mesečna' : d.pretplata.plan === 'yearly' ? 'godišnja' : d.pretplata.plan}` : ''}</dd>
                  <dt className="text-muted-foreground">Pristup do</dt><dd className="text-foreground">{fmtDMY(d.pretplata.access_until)}</dd>
                  <dt className="text-muted-foreground">Kraj probe</dt><dd className="text-foreground">{fmtDMY(d.pretplata.trial_ends_at)}</dd>
                  <dt className="text-muted-foreground">Poslednja uplata</dt><dd className="text-foreground">{fmtDMY(d.pretplata.last_payment_at)}</dd>
                  {d.pretplata.cancel_at_period_end && <><dt className="text-muted-foreground">Otkazuje</dt><dd className="text-amber-700">na kraju perioda</dd></>}
                  {d.pretplata.admin_note && <><dt className="text-muted-foreground">Beleška</dt><dd className="text-foreground">{d.pretplata.admin_note}</dd></>}
                </dl>
              ) : <Prazno>Nema probe ni pretplate.</Prazno>}
            </Sekcija>
            <Sekcija naslov="Uređaji sa aplikacijom">
              {d.uredjaji.length ? (
                <ul className="space-y-2 text-sm">
                  {d.uredjaji.map((u, i) => (
                    <li key={i} className="flex justify-between gap-3">
                      <span className="text-foreground">{nazivPlatforme(u.platforma)}</span>
                      <span className="text-muted-foreground">od {fmtDMY(u.od)}, poslednje {kadAktivan(u.osvezen)}</span>
                    </li>
                  ))}
                </ul>
              ) : <Prazno>Nikad nije ušao u aplikaciju na telefonu.</Prazno>}
            </Sekcija>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Brojka vrednost={fmtInt(b.vezbi_napravio)} oznaka="Svojih vežbi" />
            <Brojka vrednost={fmtInt(b.namirnica_napravio)} oznaka="Svojih namirnica" />
            <Brojka vrednost={fmtInt(b.treninga_uneo_trener)} oznaka="Treninga upisao sam" />
            <Brojka vrednost={fmtInt(b.nedeljnih_izvestaja)} oznaka="Nedeljnih izveštaja" />
          </div>

          {(d.vezbe_napravio.length > 0 || d.namirnice_napravio.length > 0) && (
            <div className="grid gap-6 md:grid-cols-2">
              <Sekcija naslov="Vežbe koje je napravio">
                {d.vezbe_napravio.length ? (
                  <ul className="space-y-1.5 text-sm">
                    {d.vezbe_napravio.map((v) => (
                      <li key={v.id} className="flex justify-between gap-3">
                        <span className="text-foreground">{v.naziv}</span>
                        <span className="text-xs text-muted-foreground">{[v.misic, v.oprema].filter(Boolean).join(', ')} · {fmtDMY(v.napravljena)}</span>
                      </li>
                    ))}
                  </ul>
                ) : <Prazno>Nijedna.</Prazno>}
              </Sekcija>
              <Sekcija naslov="Namirnice koje je napravio">
                {d.namirnice_napravio.length ? (
                  <ul className="space-y-1.5 text-sm">
                    {d.namirnice_napravio.map((f) => (
                      <li key={f.id} className="flex justify-between gap-3">
                        <span className="text-foreground">{f.naziv}</span>
                        <span className="text-xs tabular-nums text-muted-foreground">{fmtInt(f.kcal)} kcal/100 g · {fmtDMY(f.napravljena)}</span>
                      </li>
                    ))}
                  </ul>
                ) : <Prazno>Nijedna.</Prazno>}
              </Sekcija>
            </div>
          )}
          </>}
        </div>
      )}

      {tab === 'aktivnost' && (akt ? <AktivnostTab a={akt} /> : stanjeAkt)}

      {tab === 'klijenti' && akt && (
        <Sekcija naslov="Klijenti po aktivnosti" desno="Dodir otvara dosije klijenta">
          <KlijentiAktivnost klijenti={akt.klijenti} zbir={akt.klijenti_zbir} sada={akt.sada} dodatno={izDosijea} />
        </Sekcija>
      )}
      {tab === 'klijenti' && !akt && (
        <div className="space-y-4">
        {stanjeAkt}
        <Sekcija naslov="Klijenti" desno="Klik na red otvara dosije klijenta">
          {klijenti && klijenti.length ? (
            <Tabela kolone={['Klijent', 'Od', 'Poslednji trening', 'Treninga 30 dana', 'Članarina', 'Plaćeno']} minSirina={760}>
              {klijenti.map((k) => (
                <tr key={k.athlete_id} className={`${tr} cursor-pointer hover:bg-muted/40`} onClick={() => nav(`/vezbaci/${k.athlete_id}`)}>
                  <td className={td}><span className="font-medium text-foreground">{k.full_name ?? 'Bez imena'}</span></td>
                  <td className={`${td} text-muted-foreground`}>{fmtDMY(k.joined_at)}</td>
                  <td className={td}>
                    <span className={k.risk === 'high' ? 'text-red-700' : k.risk === 'medium' ? 'text-amber-700' : 'text-foreground'}>
                      {k.last_workout_at ? prePre(k.last_workout_at) : 'nikad'}
                    </span>
                  </td>
                  <td className={`${td} tabular-nums`}>{fmtInt(k.workouts_30d)}</td>
                  <td className={`${td} text-muted-foreground`}>
                    {k.membership ? `${k.membership.plan_name ?? ''}${k.membership.ends_on ? `, do ${fmtDMY(k.membership.ends_on)}` : ''}${k.membership.sessions_total ? ` (${k.membership.sessions_used ?? 0}/${k.membership.sessions_total})` : ''}` : '-'}
                  </td>
                  <td className={`${td} tabular-nums`}>{rsd(k.paid_total_rsd)}</td>
                </tr>
              ))}
            </Tabela>
          ) : <Prazno>{klijenti ? 'Nema klijenata.' : 'Spisak klijenata nije učitan.'}</Prazno>}
        </Sekcija>
        </div>
      )}

      {tab === 'programi' && d && (
        <div className="space-y-6">
          <Sekcija naslov="Šabloni programa" desno={`${d.programi.length} ukupno`}>
            {d.programi.length ? (
              <div className="space-y-2">
                {d.programi.map((p) => (
                  <Sklopivo key={p.id} naslov={p.naziv}
                    podnaslov={[p.cilj, p.nivo, mnozina(p.dani.length, 'dan', 'dana', 'dana'), mnozina(p.dani.reduce((a, x) => a + x.vezbe.length, 0), 'vežba', 'vežbe', 'vežbi')].filter(Boolean).join(' · ')}
                    desno={<>napravljen {fmtDMY(p.napravljen)}<br />dodeljen {fmtInt(p.dodeljen_puta)} puta</>}>
                    {p.opis && <p className="mb-3 text-sm text-muted-foreground">{p.opis}</p>}
                    <ProgramDani dani={p.dani} />
                  </Sklopivo>
                ))}
              </div>
            ) : <Prazno>Nije napravio nijedan šablon programa.</Prazno>}
          </Sekcija>
          <Sekcija naslov="Programi dodeljeni klijentima" desno="Sadržaj vidiš u dosijeu klijenta">
            {d.dodeljeni_programi.length ? (
              <Tabela kolone={['Program', 'Klijent', 'Dodeljen', 'Poslat', 'Dana / vežbi', 'Treninga']} minSirina={760}>
                {d.dodeljeni_programi.map((p) => (
                  <tr key={p.id} className={`${tr} cursor-pointer hover:bg-muted/40`} onClick={() => nav(`/vezbaci/${p.vezbac_id}`)}>
                    <td className={td}>
                      <span className="font-medium text-foreground">{p.naziv}</span>
                      {p.aktivan && <span className="ml-2"><Oznaka ton="zelena">aktivan</Oznaka></span>}
                    </td>
                    <td className={td}>{p.vezbac ?? '-'}</td>
                    <td className={`${td} text-muted-foreground`}>{fmtDMY(p.dodeljen)}</td>
                    <td className={td}>{p.poslat ? fmtDMY(p.poslat) : <Oznaka ton="zuta">nacrt</Oznaka>}</td>
                    <td className={`${td} tabular-nums`}>{p.dana} / {p.vezbi}</td>
                    <td className={`${td} tabular-nums`}>{fmtInt(p.treninga)}</td>
                  </tr>
                ))}
              </Tabela>
            ) : <Prazno>Nijedan program nije dodeljen.</Prazno>}
          </Sekcija>
        </div>
      )}

      {tab === 'ishrana' && d && (
        <div className="space-y-6">
          <Sekcija naslov="Šabloni ishrane" desno={`${d.ishrana.length} ukupno`}>
            {d.ishrana.length ? (
              <div className="space-y-2">
                {d.ishrana.map((p) => (
                  <Sklopivo key={p.id} naslov={p.naziv}
                    podnaslov={[p.cilj, p.kcal ? `cilj ${fmtInt(p.kcal)} kcal` : null, p.proteini ? `P ${fmtInt(p.proteini)} g` : null, `${p.dani.length} dana`].filter(Boolean).join(' · ')}
                    desno={<>napravljen {fmtDMY(p.napravljen)}<br />dodeljen {fmtInt(p.dodeljen_puta)} puta</>}>
                    {p.napomena && <p className="mb-3 text-sm text-muted-foreground">{p.napomena}</p>}
                    <IshranaDani dani={p.dani} />
                  </Sklopivo>
                ))}
              </div>
            ) : <Prazno>Nije napravio nijedan plan ishrane.</Prazno>}
          </Sekcija>
          <Sekcija naslov="Ishrana dodeljena klijentima">
            {d.dodeljena_ishrana.length ? (
              <Tabela kolone={['Plan', 'Klijent', 'Cilj kcal', 'Dodeljen', 'Poslat']}>
                {d.dodeljena_ishrana.map((p) => (
                  <tr key={p.id} className={`${tr} cursor-pointer hover:bg-muted/40`} onClick={() => nav(`/vezbaci/${p.vezbac_id}`)}>
                    <td className={td}>
                      <span className="font-medium text-foreground">{p.naziv}</span>
                      {p.aktivan && <span className="ml-2"><Oznaka ton="zelena">aktivan</Oznaka></span>}
                    </td>
                    <td className={td}>{p.vezbac ?? '-'}</td>
                    <td className={`${td} tabular-nums`}>{fmtInt(p.kcal)}</td>
                    <td className={`${td} text-muted-foreground`}>{fmtDMY(p.dodeljen)}</td>
                    <td className={td}>{p.poslat ? fmtDMY(p.poslat) : <Oznaka ton="zuta">nacrt</Oznaka>}</td>
                  </tr>
                ))}
              </Tabela>
            ) : <Prazno>Nijedan plan ishrane nije dodeljen.</Prazno>}
          </Sekcija>
        </div>
      )}

      {tab === 'termini' && (
        <div className="space-y-6">
          {akt ? <TerminiDetaljno a={akt} /> : stanjeAkt}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {d ? <Sekcija naslov="Vrste termina">
              {d.termini.vrste.length ? (
                <ul className="space-y-2 text-sm">
                  {d.termini.vrste.map((v, i) => (
                    <li key={i} className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-2 text-foreground">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: v.boja ?? 'var(--muted-foreground)' }} />
                        {v.naziv}{v.arhivirana && <Oznaka>arhivirana</Oznaka>}
                      </span>
                      <span className="text-xs text-muted-foreground">{v.minuta ?? '-'} min · {v.mesta ?? '-'} mesta</span>
                    </li>
                  ))}
                </ul>
              ) : <Prazno>Nije podesio vrste termina.</Prazno>}
            </Sekcija> : null}
            {/* weekday u bazi: 0 = ponedeljak ... 6 = nedelja (kao u aplikaciji). */}
            {(d || akt) && (
              <Sekcija naslov="Nedeljni raspored">
                <RasporedNedelje redovi={raspored} />
              </Sekcija>
            )}
          </div>
          {d && <Sekcija naslov="Termini po mesecima">
            {d.termini.po_mesecima.length ? (
              <Tabela kolone={['Mesec', 'Zakazano', 'Došlo', 'Otkazano', 'Kasno otkazano']} minSirina={520}>
                {d.termini.po_mesecima.map((m) => (
                  <tr key={m.mesec} className={tr}>
                    <td className={td}>{m.mesec.slice(5)}.{m.mesec.slice(0, 4)}</td>
                    <td className={`${td} tabular-nums`}>{fmtInt(m.zakazano)}</td>
                    <td className={`${td} tabular-nums`}>{fmtInt(m.doslo)}</td>
                    <td className={`${td} tabular-nums`}>{fmtInt(m.otkazano)}</td>
                    <td className={`${td} tabular-nums`}>{fmtInt(m.kasno_otkazano)}</td>
                  </tr>
                ))}
              </Tabela>
            ) : <Prazno>Nema termina.</Prazno>}
          </Sekcija>}
        </div>
      )}

      {tab === 'clanarine' && d && (
        <div className="space-y-6">
          <Sekcija naslov="Paketi">
            {d.clanarine.paketi.length ? (
              <Tabela kolone={['Paket', 'Vrsta', 'Treninga', 'Traje', 'Cena', '']} minSirina={560}>
                {d.clanarine.paketi.map((p, i) => (
                  <tr key={i} className={tr}>
                    <td className={`${td} font-medium text-foreground`}>{p.naziv}</td>
                    <td className={td}>{p.vrsta ?? '-'}</td>
                    <td className={`${td} tabular-nums`}>{p.treninga ? fmtInt(p.treninga) : 'bez ograničenja'}</td>
                    <td className={`${td} tabular-nums`}>{p.dana ? `${p.dana} dana` : '-'}</td>
                    <td className={`${td} tabular-nums`}>{rsd(p.cena)}</td>
                    <td className={td}>{!p.aktivan && <Oznaka>ugašen</Oznaka>}</td>
                  </tr>
                ))}
              </Tabela>
            ) : <Prazno>Nije napravio pakete.</Prazno>}
          </Sekcija>
          <Sekcija naslov="Kupovine članarina" desno="Poslednjih 200">
            {d.clanarine.kupovine.length ? (
              <Tabela kolone={['Zatraženo', 'Klijent', 'Paket', 'Cena', 'Način', 'Status', 'Plaćeno']} minSirina={820}>
                {d.clanarine.kupovine.map((k, i) => {
                  const st = statusKupovine[k.status] ?? { t: k.status, ton: 'siva' as const }
                  return (
                    <tr key={i} className={`${tr} cursor-pointer hover:bg-muted/40`} onClick={() => nav(`/vezbaci/${k.vezbac_id}`)}>
                      <td className={`${td} text-muted-foreground`}>{fmtDMY(k.zatrazeno)}</td>
                      <td className={td}>{k.vezbac ?? '-'}</td>
                      <td className={td}>{k.paket ?? '-'}</td>
                      <td className={`${td} tabular-nums`}>{rsd(k.cena)}</td>
                      <td className={td}>{k.nacin ?? '-'}</td>
                      <td className={td}><Oznaka ton={st.ton}>{st.t}</Oznaka></td>
                      <td className={`${td} text-muted-foreground`}>{fmtDMY(k.placeno)}</td>
                    </tr>
                  )
                })}
              </Tabela>
            ) : <Prazno>Nema kupovina.</Prazno>}
          </Sekcija>
        </div>
      )}

      {tab === 'pozivi' && d && (
        <div className="space-y-6">
          <Sekcija naslov="Pozivi klijentima">
            {d.pozivi.length ? (
              <Tabela kolone={['Poslat', 'Ime', 'Mejl', 'Status', 'Nalog']} minSirina={680}>
                {d.pozivi.map((p, i) => (
                  <tr key={i} className={tr}>
                    <td className={`${td} text-muted-foreground`}>{fmtDMY(p.poslat)}</td>
                    <td className={td}>{p.ime ?? '-'}</td>
                    <td className={`${td} text-muted-foreground`}>{p.mejl ?? '-'}</td>
                    <td className={td}><Oznaka ton={p.status === 'accepted' ? 'zelena' : p.status === 'pending' ? 'zuta' : 'siva'}>{statusPoziva[p.status] ?? p.status}</Oznaka></td>
                    <td className={td}>{p.iskoristio ?? ''}</td>
                  </tr>
                ))}
              </Tabela>
            ) : <Prazno>Nije poslao nijedan poziv.</Prazno>}
          </Sekcija>
          <Sekcija naslov="Mejlovi koje je dobio od FitLink-a">
            {d.mejlovi.length ? (
              <Tabela kolone={['Poslato', 'Vrsta', 'Mejl', 'Otvoren', 'Kliknut']} minSirina={680}>
                {d.mejlovi.map((m, i) => (
                  <tr key={i} className={tr}>
                    <td className={`${td} text-muted-foreground`}>{fmtDMYHM(m.poslato)}</td>
                    <td className={td}>{vrstaMejla[m.vrsta] ?? m.vrsta}</td>
                    <td className={td}>{m.korak ?? '-'}{m.greska && <span className="ml-2"><Oznaka ton="crvena">{m.greska}</Oznaka></span>}</td>
                    <td className={td}>{m.otvoren ? fmtDMY(m.otvoren) : '-'}</td>
                    <td className={td}>{m.kliknut ? fmtDMY(m.kliknut) : '-'}</td>
                  </tr>
                ))}
              </Tabela>
            ) : <Prazno>Nije dobio nijedan mejl.</Prazno>}
          </Sekcija>
        </div>
      )}
    </div>
  )
}
