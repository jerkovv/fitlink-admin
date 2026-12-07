import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Menu, X, LogOut } from 'lucide-react'
import { NAV_ITEMS } from '@/lib/nav'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { LogoCeo } from '@/components/Logo'

function Wordmark() {
  return (
    <div className="flex items-center gap-2">
      <LogoCeo className="h-[18px] w-auto text-foreground" />
      <span className="ml-0.5 rounded-md bg-accent px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent-foreground">
        Admin
      </span>
    </div>
  )
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-1 px-3">
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/'}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              // Na telefonu visi red (44px) za prst, na racunaru kao ranije.
              'flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-[15px] font-medium transition-colors lg:min-h-0 lg:text-sm',
              isActive
                ? 'bg-accent text-accent-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )
          }
        >
          <item.icon className="h-4 w-4 shrink-0" />
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}

function SidebarFooter() {
  const { user, signOut } = useAuth()
  return (
    <div className="border-t border-border p-3">
      <div className="truncate px-2 pb-2 text-xs text-muted-foreground">{user?.email}</div>
      <Button
        variant="ghost"
        size="sm"
        className="w-full justify-start text-muted-foreground hover:text-foreground"
        onClick={signOut}
      >
        <LogOut className="h-4 w-4" />
        Odjava
      </Button>
    </div>
  )
}

export function AdminLayout() {
  const { user, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const zatvoriRef = useRef<HTMLButtonElement>(null)
  const meniRef = useRef<HTMLButtonElement>(null)

  // Zatvori mobilni drawer na svaku promenu rute.
  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  // Otvoren meni: Escape zatvara, strana ispod se ne pomera, fokus ide na dugme za zatvaranje
  // i vraca se na dugme menija kad se zatvori.
  useEffect(() => {
    if (!open) return
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', esc)
    const staro = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    zatvoriRef.current?.focus()
    const meni = meniRef.current
    return () => {
      window.removeEventListener('keydown', esc)
      document.body.style.overflow = staro
      meni?.focus({ preventScroll: true })
    }
  }, [open])

  // Sirok ekran: meni nema smisla, zatvori ga ako je ostao otvoren posle okretanja ekrana.
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const promena = () => {
      if (mq.matches) setOpen(false)
    }
    mq.addEventListener('change', promena)
    return () => mq.removeEventListener('change', promena)
  }, [])

  return (
    <div className="min-h-screen">
      {/* Desktop bocna navigacija (fiksna, 240px) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-border bg-[#0d0a18]/90 backdrop-blur lg:flex">
        <div className="flex h-16 items-center px-5">
          <Wordmark />
        </div>
        <div className="flex-1 overflow-y-auto py-2">
          <NavList />
        </div>
        <SidebarFooter />
      </aside>

      {/* Mobilni drawer: ceo meni sa leve strane */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Meni">
          <div
            data-slot="nav-drawer-overlay"
            className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <aside
            data-slot="nav-drawer"
            className="absolute inset-y-0 left-0 flex w-[min(18rem,85vw)] flex-col border-r border-border bg-background pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pt-[env(safe-area-inset-top)] shadow-2xl"
          >
            <div className="flex h-14 shrink-0 items-center justify-between pl-5 pr-2">
              <Wordmark />
              <button
                ref={zatvoriRef}
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Zatvori meni"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain py-2">
              <NavList onNavigate={() => setOpen(false)} />
            </div>
            <SidebarFooter />
          </aside>
        </div>
      )}

      {/* Glavna kolona */}
      <div className="flex min-h-screen min-w-0 flex-col lg:pl-60">
        <header className="sticky top-0 z-20 border-b border-border bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur">
          <div className="flex h-14 items-center gap-2 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] lg:h-16 lg:gap-3 lg:px-8">
            <button
              ref={meniRef}
              type="button"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
              onClick={() => setOpen(true)}
              aria-label="Otvori meni"
              aria-expanded={open}
            >
              <Menu className="h-5 w-5" />
            </button>
            <NavLink to="/" className="flex h-10 items-center lg:hidden" aria-label="FitLink Admin, pregled">
              <Wordmark />
            </NavLink>
            <div className="ml-auto flex items-center gap-3">
              <span className="hidden text-sm text-muted-foreground sm:inline">{user?.email}</span>
              {/* Na telefonu je odjava u meniju, da traka ostane cista. */}
              <Button variant="outline" size="sm" onClick={signOut} className="hidden sm:inline-flex">
                <LogOut className="h-4 w-4" />
                Odjava
              </Button>
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-x-clip px-4 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-5 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
