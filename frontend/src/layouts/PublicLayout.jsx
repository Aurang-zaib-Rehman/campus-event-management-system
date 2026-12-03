import { Link, Outlet } from 'react-router-dom'
import Navbar from '../components/navigation/Navbar'

export default function PublicLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>
            UniEvents Campus Event Management, QR Ticketing &amp; Verifiable Certification Portal
          </p>
          <div className="flex items-center gap-4">
            <Link to="/" className="hover:text-slate-900 transition-colors">
              Events
            </Link>
            <Link to="/verify" className="hover:text-slate-900 transition-colors">
              Verify Certificate
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
