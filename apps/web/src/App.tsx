import type { PublicCafeSettingsDto } from '@cafe/shared';
import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { CartProvider } from './app/CartContext';
import { PublicSettingsProvider } from './app/PublicSettingsContext';
import { RequireStaffRole, StaffAuthProvider } from './app/StaffAuthContext';
import { TrackProvider } from './app/TrackContext';
import { CartDrawer } from './features/cart/CartDrawer';
import { ItemCustomizationModal } from './features/menu/ItemCustomizationModal';
import { ActiveBookingBanner } from './features/track/ActiveBookingBanner';
import { TrackOrderDrawer } from './features/track/TrackOrderDrawer';
import { PublicEditorialLayout } from './layouts/PublicEditorialLayout';
import { refreshScrollTriggers } from './lib/motion';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { ManagerOperationsPage } from './pages/admin/ManagerOperationsPage';
import { AboutPage } from './pages/public/AboutPage';
import { CheckoutPage } from './pages/public/CheckoutPage';
import { ContactPage } from './pages/public/ContactPage';
import { HomePage } from './pages/public/HomePage';
import { LocationPage } from './pages/public/LocationPage';
import { MenuPage } from './pages/public/MenuPage';
import { NotFoundPage } from './pages/public/NotFoundPage';
import { OpeningHoursPage } from './pages/public/OpeningHoursPage';
import { OrderTrackPage } from './pages/public/OrderTrackPage';
import { PoliciesPage } from './pages/public/PoliciesPage';
import { ReservePage } from './pages/public/ReservePage';
import { ReserveTrackPage } from './pages/public/ReserveTrackPage';
import { TrackPage } from './pages/public/TrackPage';

function ScrollManager() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView();
        const frame = window.requestAnimationFrame(() => {
          refreshScrollTriggers();
        });
        return () => {
          window.cancelAnimationFrame(frame);
        };
      }
    }
    window.scrollTo(0, 0);
    const frame = window.requestAnimationFrame(() => {
      refreshScrollTriggers();
    });
    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [pathname, hash]);

  return null;
}

export function AppShell({
  initialSettings,
  disableClientFetch = false,
}: {
  initialSettings?: PublicCafeSettingsDto;
  disableClientFetch?: boolean;
}) {
  return (
    <PublicSettingsProvider
      initialSettings={initialSettings}
      disableClientFetch={disableClientFetch}
    >
      <CartProvider disableClientFetch={disableClientFetch}>
        <TrackProvider>
          <StaffAuthProvider>
            <ScrollManager />
            <ActiveBookingBanner />
            <Routes>
              <Route path="/admin" element={<Navigate to="/admin/login" replace />} />
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route
                path="/admin/dashboard"
                element={
                  <RequireStaffRole allowedRoles={['admin']}>
                    <AdminDashboardPage />
                  </RequireStaffRole>
                }
              />
              <Route
                path="/admin/operations"
                element={
                  <RequireStaffRole allowedRoles={['admin', 'manager']}>
                    <ManagerOperationsPage />
                  </RequireStaffRole>
                }
              />
              <Route element={<PublicEditorialLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/menu" element={<MenuPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/orders/track/:token" element={<OrderTrackPage />} />
                <Route path="/reserve" element={<ReservePage />} />
                <Route
                  path="/reservations/track/:token"
                  element={<ReserveTrackPage />}
                />
                <Route path="/track" element={<TrackPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/hours" element={<OpeningHoursPage />} />
                <Route path="/location" element={<LocationPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/policies" element={<PoliciesPage />} />
                <Route path="/privacy" element={<PoliciesPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
            <ItemCustomizationModal />
            <CartDrawer />
            <TrackOrderDrawer />
          </StaffAuthProvider>
        </TrackProvider>
      </CartProvider>
    </PublicSettingsProvider>
  );
}

export function App({
  initialSettings,
  disableClientFetch = false,
}: {
  initialSettings?: PublicCafeSettingsDto;
  disableClientFetch?: boolean;
}) {
  return (
    <BrowserRouter>
      <AppShell
        initialSettings={initialSettings}
        disableClientFetch={disableClientFetch}
      />
    </BrowserRouter>
  );
}

export default App;
