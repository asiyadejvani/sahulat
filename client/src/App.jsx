/**
 * All routes. ProtectedRoute hides pages by role (UI only;
 * the API enforces the same rules on the server).
 */
import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import Login from './pages/auth/Login';
import Signup from './pages/auth/Signup';
import Track from './pages/Track';
import Services from './pages/customer/Services';
import ServiceProviders from './pages/customer/ServiceProviders';
import MyBookings from './pages/customer/MyBookings';
import Receipt from './pages/customer/Receipt';
import Wallet from './pages/customer/Wallet';
import BookingDetail from './pages/BookingDetail';
import Profile from './pages/Profile';
import Jobs from './pages/provider/Jobs';
import Apply from './pages/provider/Apply';
import Dashboard from './pages/admin/Dashboard';
import AdminBookings from './pages/admin/AdminBookings';
import AdminProviders from './pages/admin/AdminProviders';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Public */}
        <Route index element={<Home />} />
        <Route path="login" element={<Login />} />
        <Route path="signup" element={<Signup />} />
        <Route path="track" element={<Track />} />
        <Route path="track/:trackingNumber" element={<Track />} />
        <Route path="services" element={<Services />} />
        <Route path="services/:id" element={<ServiceProviders />} />

        {/* Any logged-in role (server checks ownership) */}
        <Route element={<ProtectedRoute />}>
          <Route path="profile" element={<Profile />} />
          <Route path="bookings/:id" element={<BookingDetail />} />
          <Route path="receipt/:bookingId" element={<Receipt />} />
        </Route>

        <Route element={<ProtectedRoute roles={['Customer']} />}>
          <Route path="bookings" element={<MyBookings />} />
          <Route path="wallet" element={<Wallet />} />
        </Route>

        <Route element={<ProtectedRoute roles={['Provider']} />}>
          <Route path="provider/jobs" element={<Jobs />} />
          <Route path="provider/apply" element={<Apply />} />
        </Route>

        <Route element={<ProtectedRoute roles={['Admin']} />}>
          <Route path="admin" element={<Dashboard />} />
          <Route path="admin/bookings" element={<AdminBookings />} />
          <Route path="admin/providers" element={<AdminProviders />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
