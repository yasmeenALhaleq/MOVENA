import { lazy, Suspense } from 'react'
import { I18nProvider, useI18n } from './i18n/I18n'
import { StoreProvider } from './state/store'
import { useRoute } from './lib/router'
import { Home } from './pages/Home'
import { MoviePage } from './pages/Movie'
import { Review } from './pages/Review'
import { Payment } from './pages/Payment'
import { TicketPage } from './pages/Ticket'
import { Bookings } from './pages/Bookings'
import { Terms } from './pages/Terms'
import { Toast } from './components/ui'

// the 3D hall (three.js) loads only when someone reaches seat selection
const SeatsPage = lazy(() => import('./pages/Seats').then((m) => ({ default: m.SeatsPage })))

function Routes() {
  const route = useRoute()
  const [a, b] = route.path
  switch (a) {
    case 'movie':
      return <MoviePage key={b} id={b} route={route} />
    case 'seats':
      return (
        <Suspense fallback={<div className="min-h-screen bg-midnight" />}>
          <SeatsPage showId={decodeURIComponent(b ?? '')} />
        </Suspense>
      )
    case 'review':
      return <Review />
    case 'payment':
      return <Payment />
    case 'ticket':
      return <TicketPage code={b} />
    case 'bookings':
      return <Bookings />
    case 'terms':
      return <Terms />
    default:
      return <Home route={route} />
  }
}

function Shell() {
  const { lang } = useI18n()
  return (
    <div key={lang} className="min-h-screen overflow-x-clip">
      <Routes />
      <Toast />
    </div>
  )
}

export default function App() {
  return (
    <I18nProvider>
      <StoreProvider>
        <Shell />
      </StoreProvider>
    </I18nProvider>
  )
}
