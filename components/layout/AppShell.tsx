'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import smartMoneyLogo from '@/public/logo.png'
import {
  LayoutDashboard,
  TrendingUp,
  TrendingDown,
  Target,
  PiggyBank,
  History,
  BarChart3,
  UserCog,
  Users,
  ShieldCheck,
  Tags,
  ClipboardList,
  LogOut,
  Menu,
  X,
} from 'lucide-react'
import type { ProfileRow } from '@/lib/database.types'

interface NavItem {
  href: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  tabKey?: string
}

const USER_NAV: NavItem[] = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/pemasukan', label: 'Pemasukan', icon: TrendingUp },
  { href: '/pengeluaran', label: 'Pengeluaran', icon: TrendingDown },
  { href: '/anggaran', label: 'Anggaran', icon: Target },
  { href: '/tabungan', label: 'Tabungan', icon: PiggyBank },
  { href: '/riwayat', label: 'Riwayat', icon: History },
  { href: '/laporan', label: 'Laporan', icon: BarChart3 },
  { href: '/profil', label: 'Profil & Izin', icon: UserCog },
]

const PARENT_NAV: NavItem[] = [
  { href: '/orangtua', label: 'Laporan Anak', icon: Users },
  { href: '/profil', label: 'Profil Akun', icon: UserCog },
]

const ADMIN_WEB_NAV: NavItem[] = [
  { href: '/admin', label: 'Ringkasan Web', icon: ShieldCheck, tabKey: 'overview' },
  { href: '/admin?tab=users', label: 'Manajemen Anggota', icon: Users, tabKey: 'users' },
  { href: '/admin?tab=content', label: 'Kategori & Tips', icon: Tags, tabKey: 'content' },
  { href: '/admin?tab=audit', label: 'Log Aktivitas', icon: ClipboardList, tabKey: 'audit' },
]

const ROLE_LABELS: Record<ProfileRow['role'], { text: string; badgeClass: string }> = {
  admin: { text: 'Admin Web', badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  user: { text: 'Pengguna', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  parent: { text: 'Orang Tua', badgeClass: 'bg-sky-50 text-sky-700 border-sky-200' },
}

export default function AppShell({
  profile,
  title,
  subtitle,
  activeAdminTab,
  headerAction,
  children,
}: {
  profile: ProfileRow
  title: string
  subtitle?: string
  activeAdminTab?: string
  headerAction?: React.ReactNode
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)

  const roleBadge = ROLE_LABELS[profile.role]
  const userInitial = profile.full_name.trim().charAt(0).toUpperCase() || 'U'

  function renderItem(item: NavItem, accent: 'emerald' | 'indigo' = 'emerald') {
    const isAdminRoute = item.href.startsWith('/admin')
    const isActive = isAdminRoute
      ? pathname === '/admin' && (activeAdminTab ?? 'overview') === (item.tabKey ?? 'overview')
      : pathname === item.href
    const Icon = item.icon
    const activeCls =
      accent === 'indigo'
        ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20'
        : 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20'

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setMobileOpen(false)}
        className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
          isActive
            ? activeCls
            : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
        }`}
      >
        <Icon className="w-4 h-4 shrink-0" />
        <span>{item.label}</span>
      </Link>
    )
  }

  const navLinks =
    profile.role === 'admin' ? (
      <nav className="space-y-5">
        <div className="space-y-1">
          <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-indigo-600 mb-1.5">
            Manajemen Web
          </p>
          {ADMIN_WEB_NAV.map((item) => renderItem(item, 'indigo'))}
        </div>

        <div className="space-y-1 pt-4 border-t border-slate-200/80">
          <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
            Mode Pribadi
          </p>
          {USER_NAV.map((item) => renderItem(item, 'emerald'))}
        </div>
      </nav>
    ) : (
      <nav className="space-y-1">
        {(profile.role === 'parent' ? PARENT_NAV : USER_NAV).map((item) =>
          renderItem(item, 'emerald')
        )}
      </nav>
    )

  return (
    <div className="min-h-screen bg-background flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200/80 px-4 py-5">
        <div className="flex items-center gap-3 px-2 pb-5 mb-4 border-b border-slate-100">
          <Image
            src={smartMoneyLogo}
            alt="Logo SmartMoney"
            width={40}
            height={40}
            className="w-10 h-10 shrink-0 object-contain drop-shadow-xs"
            priority
          />
          <div className="min-w-0">
            <p className="text-base font-bold text-slate-900 tracking-tight leading-none truncate">
              SmartMoney
            </p>
            <p className="text-[11px] text-slate-500 mt-1 truncate">Keuangan Pribadi &amp; Keluarga</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto pr-1">{navLinks}</div>

        <div className="pt-4 mt-3 border-t border-slate-200/80 space-y-2.5">
          <div className="rounded-xl bg-slate-50/90 border border-slate-200/70 p-3 flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-700 font-bold text-xs flex items-center justify-center shrink-0">
              {userInitial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1.5 mb-0.5">
                <p className="text-xs font-semibold text-slate-900 truncate">{profile.full_name}</p>
                <span
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold shrink-0 ${roleBadge.badgeClass}`}
                >
                  {roleBadge.text}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 truncate">{profile.email}</p>
            </div>
          </div>

          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </form>
        </div>
      </aside>

      {/* Mobile Topbar */}
      <header className="no-print lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <Image
            src={smartMoneyLogo}
            alt="Logo SmartMoney"
            width={32}
            height={32}
            className="w-8 h-8 shrink-0 object-contain"
            priority
          />
          <span className="font-bold text-slate-900 truncate">SmartMoney</span>
          <span
            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold shrink-0 ${roleBadge.badgeClass}`}
          >
            {roleBadge.text}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Menu navigasi"
          className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print lg:hidden fixed inset-0 top-[57px] z-20 bg-slate-900/30 backdrop-blur-[1px]">
          <div className="bg-white border-b border-slate-200 p-4 space-y-4 shadow-lg max-h-[85vh] overflow-y-auto">
            {navLinks}
            <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 truncate">{profile.full_name}</p>
                <p className="text-[11px] text-slate-500 truncate">{profile.email}</p>
              </div>
              <form action="/auth/signout" method="post">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Keluar</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 min-w-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-slate-200/80">
            <div className="min-w-0">
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{title}</h1>
              {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
            </div>
            {headerAction && <div className="no-print shrink-0">{headerAction}</div>}
          </div>
          {children}
        </div>
      </main>
    </div>
  )
}
