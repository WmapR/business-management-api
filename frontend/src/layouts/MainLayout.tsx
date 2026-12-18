
import type { ReactNode } from 'react'

import {
  Building2,
  LayoutDashboard,
  Users,
  Package,
  ShoppingCart,
  Warehouse,
  ShieldCheck,
  Settings,
  LogOut,
  Bell,
  Menu,
  X,
} from 'lucide-react'

import { useState } from 'react'
import type { User } from '../services/authService'

interface MainLayoutProps {
  user: User
  activePage: string
  onNavigate: (page: string) => void
  onLogout: () => void
  children: ReactNode
}

const menuItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, admin: true },
  { id: 'customers', label: 'Clientes', icon: Users, admin: false },
  { id: 'products', label: 'Productos', icon: Package, admin: false },
  { id: 'orders', label: 'Pedidos', icon: ShoppingCart, admin: false },
  { id: 'inventory', label: 'Inventario', icon: Warehouse, admin: true },
  { id: 'users', label: 'Usuarios', icon: ShieldCheck, admin: true },
  { id: 'settings', label: 'Configuración', icon: Settings, admin: false },
]

export default function MainLayout({
  user,
  activePage,
  onNavigate,
  onLogout,
  children,
}: MainLayoutProps) {

  const [mobileOpen, setMobileOpen] = useState(false)

  const visibleItems = menuItems.filter(
    item => !item.admin || user.role === 'admin'
  )

  return (
    <div className="min-h-screen bg-slate-100">

      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-slate-950 text-white flex flex-col transition-transform lg:translate-x-0 ${
        mobileOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>

        <div className="h-24 flex items-center gap-3 px-6 border-b border-slate-800">

          <div className="bg-blue-600 p-3 rounded-xl">
            <Building2 size={25} />
          </div>

          <div>
            <h1 className="font-bold tracking-wide">
              BUSINESS
            </h1>
            <p className="text-[10px] tracking-[0.25em] text-slate-400">
              MANAGEMENT
            </p>
          </div>

          <button
            className="lg:hidden ml-auto"
            aria-label="Cerrar menú"
            onClick={() => setMobileOpen(false)}
          >
            <X size={20} />
          </button>

        </div>

        <nav className="flex-1 px-4 py-7 overflow-y-auto">

          <p className="text-[11px] font-semibold tracking-widest text-slate-500 px-3 mb-4">
            GESTIÓN GENERAL
          </p>

          <div className="space-y-1.5">

            {visibleItems.map(({ id, label, icon: Icon }) => (

              <button
                key={id}
                onClick={() => {
                  onNavigate(id)
                  setMobileOpen(false)
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                  activePage === id
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-950/30'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon size={20} />
                {label}
              </button>

            ))}

          </div>

        </nav>

        <div className="p-4 border-t border-slate-800">

          <button
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-slate-400 hover:bg-red-500/10 hover:text-red-400 text-sm"
          >
            <LogOut size={19} />
            Cerrar sesión
          </button>

          <p className="text-[10px] text-slate-600 text-center mt-5">
            WMSI SOFTWARE SOLUTIONS
          </p>

          <p className="text-[10px] text-slate-600 text-center mt-1">
            Business Management · v1.0
          </p>

        </div>

      </aside>

      <div className="lg:ml-64">

        <header className="h-20 bg-white border-b border-slate-200 flex items-center justify-between px-5 lg:px-8 sticky top-0 z-20">

          <div className="flex items-center gap-4">

            <button
              className="lg:hidden text-slate-600"
              aria-label="Abrir menú"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={24} />
            </button>

            <div>
              <h2 className="font-semibold text-slate-800">
                Panel de administración
              </h2>
              <p className="text-xs text-slate-400">
                Business Management System
              </p>
            </div>

          </div>

          <div className="flex items-center gap-5">

            <Bell size={21} className="hidden sm:block text-slate-400" />

            <div className="flex items-center gap-3">

              <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                {user.username.charAt(0).toUpperCase()}
              </div>

              <div className="hidden sm:block">
                <p className="text-sm font-semibold text-slate-800">
                  {user.username}
                </p>
                <p className="text-xs text-slate-500">
                  {user.role === 'admin'
                    ? 'Administrador'
                    : 'Usuario'}
                </p>
              </div>

            </div>

          </div>

        </header>

        <main className="p-5 lg:p-8">
          {children}
        </main>

      </div>

    </div>
  )
}
