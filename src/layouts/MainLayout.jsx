import { useLayoutEffect } from 'react'
import { Outlet, useMatch } from 'react-router-dom'
import Header from '../components/layout/Header'
import Footer from '../components/layout/Footer'
import ChatWidget from '../components/chat/ChatWidget'
import FloatingContactWidget from '../components/contact/FloatingContactWidget'
import CompareBar from '../features/vehicle-compare/components/CompareBar'
import { useAuthStore } from '../store/useAuthStore'
import { useSavedCarsStore } from '../features/saved-cars/store/useSavedCarsStore'
import { SELL_CAR_PATH } from '../router/paths'

export default function MainLayout() {
  const isSelling = useMatch(SELL_CAR_PATH)
  // Trang mua xe đã có mục liên hệ riêng; dãy nút nổi che mất ô nhập trên điện thoại.
  const isBuying = [useMatch('/xe/:stockCode/mua'), useMatch('/don-mua/*')].some(Boolean)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const roleName = useAuthStore((state) => state.user?.roleName)
  const activateAuthenticated = useSavedCarsStore((state) => state.activateAuthenticated)
  const deactivateAuthenticated = useSavedCarsStore((state) => state.deactivateAuthenticated)

  useLayoutEffect(() => {
    if (isAuthenticated && roleName === 'CUSTOMER') activateAuthenticated()
    else deactivateAuthenticated()
  }, [isAuthenticated, roleName, activateAuthenticated, deactivateAuthenticated])

  return (
    <>
      <Header />
      <main style={{ flex: 1 }}>
        <Outlet />
      </main>
      <Footer />
      {!isSelling && (
        <>
          {!isBuying && <FloatingContactWidget />}
          <ChatWidget />
          <CompareBar />
        </>
      )}
    </>
  )
}

