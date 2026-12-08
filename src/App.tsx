import { Routes, Route, Navigate } from 'react-router-dom'
import { RequireAdmin } from '@/components/RequireAdmin'
import { AdminLayout } from '@/components/layout/AdminLayout'
import Login from '@/pages/Login'
import Pregled from '@/pages/Pregled'
import Treneri from '@/pages/Treneri'
import TrenerDetalji from '@/pages/TrenerDetalji'
import Vezbaci from '@/pages/Vezbaci'
import VezbacDetalji from '@/pages/VezbacDetalji'
import Planovi from '@/pages/Planovi'
import TrenerPlanovi from '@/pages/TrenerPlanovi'
import Pretplate from '@/pages/Pretplate'
import Vezbe from '@/pages/Vezbe'
import Namirnice from '@/pages/Namirnice'
import Prijave from '@/pages/Prijave'
import UgcPrijave from '@/pages/UgcPrijave'
import Levak from '@/pages/Levak'
import Mejlovi from '@/pages/Mejlovi'
import Podrska from '@/pages/Podrska'
import Podesavanja from '@/pages/Podesavanja'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      {/* Sve ostalo je iza admin guard-a + app ljuske */}
      <Route element={<RequireAdmin />}>
        <Route element={<AdminLayout />}>
          <Route path="/" element={<Pregled />} />
          <Route path="/treneri" element={<Treneri />} />
          <Route path="/treneri/:id" element={<TrenerDetalji />} />
          <Route path="/vezbaci" element={<Vezbaci />} />
          <Route path="/vezbaci/:id" element={<VezbacDetalji />} />
          <Route path="/planovi" element={<Planovi />} />
          <Route path="/planovi/:id" element={<TrenerPlanovi />} />
          <Route path="/levak" element={<Levak />} />
          <Route path="/pretplate" element={<Pretplate />} />
          <Route path="/vezbe" element={<Vezbe />} />
          <Route path="/namirnice" element={<Namirnice />} />
          <Route path="/prijave" element={<Prijave />} />
          <Route path="/ugc-prijave" element={<UgcPrijave />} />
          <Route path="/mejlovi" element={<Mejlovi />} />
          <Route path="/podrska" element={<Podrska />} />
          <Route path="/podesavanja" element={<Podesavanja />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
