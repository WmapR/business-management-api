import {
  lazy,
  Suspense,
  useState,
} from 'react'

import {
  LoaderCircle,
  Building2,
  AlertCircle,
  RefreshCw,
  LogOut,
} from 'lucide-react'

import LoginPage from './pages/LoginPage'

import MainLayout from './layouts/MainLayout'

import AuthProvider from './contexts/AuthProvider'

import { useAuth } from './hooks/useAuth'

import type { Session } from './contexts/AuthContext'


// ==========================================
// CARGA DIFERIDA DE MÓDULOS
// ==========================================

const DashboardPage = lazy(
  () => import('./pages/DashboardPage')
)

const CustomersPage = lazy(
  () => import('./pages/CustomersPage')
)

const ProductsPage = lazy(
  () => import('./pages/ProductsPage')
)

const OrdersPage = lazy(
  () => import('./pages/OrdersPage')
)

const InventoryPage = lazy(
  () => import('./pages/InventoryPage')
)

const UsersPage = lazy(
  () => import('./pages/UsersPage')
)

const SettingsPage = lazy(
  () => import('./pages/SettingsPage')
)


// ==========================================
// CARGA DE MÓDULOS
// ==========================================

function PageLoader() {

  return (

    <div className="flex min-h-[400px] flex-col items-center justify-center gap-4">

      <LoaderCircle
        size={36}
        className="animate-spin text-blue-600"
      />

      <p className="text-sm font-medium text-slate-500">
        Cargando módulo...
      </p>

    </div>

  )
}


// ==========================================
// INICIALIZACIÓN DEL SISTEMA
// ==========================================

function SystemLoader() {

  return (

    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-6 text-white">

      <div className="mb-6 rounded-2xl bg-blue-600 p-5 shadow-xl">

        <Building2 size={42} />

      </div>

      <h1 className="text-2xl font-bold tracking-wide">
        BUSINESS MANAGEMENT
      </h1>

      <p className="mt-2 text-sm text-slate-400">
        WMSI Software Solutions
      </p>

      <LoaderCircle
        size={32}
        className="mt-10 animate-spin text-blue-400"
      />

      <p className="mt-4 text-sm text-slate-400">
        Verificando sesión...
      </p>

    </div>

  )
}


// ==========================================
// ERROR DE CONEXIÓN
// ==========================================

function ConnectionError() {

  const {
    initializationError,
    retrySession,
    signOut,
  } = useAuth()

  return (

    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6">

      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xl">

        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-600">

          <AlertCircle size={32} />

        </div>

        <h1 className="text-xl font-bold text-slate-900">
          Servicio no disponible
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-slate-500">

          {initializationError}

          {' Verificá que el servidor esté funcionando.'}

        </p>

        <button
          onClick={retrySession}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 font-medium text-white hover:bg-blue-700"
        >

          <RefreshCw size={18} />

          Reintentar conexión

        </button>

        <button
          onClick={signOut}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-600 hover:bg-slate-50"
        >

          <LogOut size={18} />

          Volver al inicio de sesión

        </button>

      </div>

    </div>

  )
}


// ==========================================
// ÁREA AUTENTICADA
// ==========================================

interface WorkspaceProps {
  session: Session
}


function Workspace({
  session,
}: WorkspaceProps) {

  const { signOut } = useAuth()

  const isAdmin =
    session.user.role === 'admin'

  const token = session.token

  const [activePage, setActivePage] =
    useState(
      isAdmin ? 'dashboard' : 'customers'
    )


  function renderPage() {

    switch (activePage) {

      case 'dashboard':

        return isAdmin ? (

          <DashboardPage token={token} />

        ) : (

          <CustomersPage
            token={token}
            isAdmin={false}
          />

        )


      case 'customers':

        return (

          <CustomersPage
            token={token}
            isAdmin={isAdmin}
          />

        )


      case 'products':

        return (

          <ProductsPage
            token={token}
            isAdmin={isAdmin}
          />

        )


      case 'orders':

        return (

          <OrdersPage
            token={token}
            isAdmin={isAdmin}
          />

        )


      case 'inventory':

        return isAdmin ? (

          <InventoryPage token={token} />

        ) : (

          <CustomersPage
            token={token}
            isAdmin={false}
          />

        )


      case 'users':

        return isAdmin ? (

          <UsersPage
            token={token}
            currentUser={session.user}
            onLogout={signOut}
          />

        ) : (

          <CustomersPage
            token={token}
            isAdmin={false}
          />

        )


      case 'settings':

        return (

          <SettingsPage
            token={token}
            user={session.user}
            onLogout={signOut}
          />

        )


      default:

        return (

          <CustomersPage
            token={token}
            isAdmin={isAdmin}
          />

        )
    }
  }


  return (

    <MainLayout
      user={session.user}
      activePage={activePage}
      onNavigate={setActivePage}
      onLogout={signOut}
    >

      <Suspense fallback={<PageLoader />}>

        {renderPage()}

      </Suspense>

    </MainLayout>

  )
}


// ==========================================
// CONTROL PRINCIPAL DE ACCESO
// ==========================================

function AppContent() {

  const {
    session,
    initializing,
    initializationError,
    sessionMessage,
    signIn,
  } = useAuth()


  if (initializing) {

    return <SystemLoader />
  }


  if (initializationError) {

    return <ConnectionError />
  }


  if (!session) {

    return (

      <>

        {sessionMessage && (

          <div
            role="alert"
            className="fixed left-1/2 top-5 z-50 flex w-[90%] max-w-lg -translate-x-1/2 items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 shadow-lg"
          >

            <AlertCircle
              size={22}
              className="shrink-0"
            />

            {sessionMessage}

          </div>

        )}

        <LoginPage onLogin={signIn} />

      </>

    )
  }


  return (

    <Workspace
      key={session.user.id}
      session={session}
    />

  )
}


// ==========================================
// APLICACIÓN PRINCIPAL
// ==========================================

export default function App() {

  return (

    <AuthProvider>

      <AppContent />

    </AuthProvider>

  )
}