import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import LandingPage from './pages/LandingPage';
import AuthPage from './pages/AuthPage';
import Dashboard from './pages/Dashboard';
import Documents from './pages/Documents';
import SignDocument from './pages/SignDocument';
import Profile from './pages/Profile';
import Verify from './pages/Verify';
import SubmitDocument from './pages/student/SubmitDocument';
import MySubmissions from './pages/student/MySubmissions';
import ForceChangePassword from './pages/lecturer/ForceChangePassword';
import IncomingRequests from './pages/lecturer/IncomingRequests';
import ManageUsers from './pages/admin/ManageUsers';
import ManageMasterData from './pages/admin/ManageMasterData';
import AllDocuments from './pages/admin/AllDocuments';

function Splash() {
  return (
    <div className="min-h-screen flex items-center justify-center font-body text-body-md text-light-on-surface-variant" role="status">
      Memuat…
    </div>
  );
}

function Protected({ children, allowMustChange = false }) {
  const { user, loading } = useAuth();
  if (loading) return <Splash />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.must_change_password && !allowMustChange) {
    return <Navigate to="/ganti-kata-sandi" replace />;
  }
  return children;
}

function RoleRoute({ roles, children }) {
  const { user } = useAuth();
  const role = user?.role || 'dosen';
  if (!roles.includes(role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

function GuestOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Splash />;
  if (!user) return children;
  return <Navigate to={user.must_change_password ? '/ganti-kata-sandi' : '/dashboard'} replace />;
}

function HomeRoute() {
  const { user, loading } = useAuth();
  if (loading) return <Splash />;
  if (!user) return <LandingPage />;
  return <Navigate to={user.must_change_password ? '/ganti-kata-sandi' : '/dashboard'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRoute />} />
      <Route path="/verifikasi" element={<Verify />} />
      <Route path="/verify" element={<Verify />} />
      <Route path="/verify/:token" element={<Verify />} />
      <Route path="/login" element={<GuestOnly><AuthPage initialMode="login" /></GuestOnly>} />
      <Route path="/daftar" element={<GuestOnly><AuthPage initialMode="register" /></GuestOnly>} />
      <Route
        path="/ganti-kata-sandi"
        element={
          <Protected allowMustChange>
            <ForceChangePassword />
          </Protected>
        }
      />
      <Route element={<Protected><Layout /></Protected>}>
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="profil" element={<Profile />} />

        {/* Mahasiswa */}
        <Route
          path="ajukan-surat"
          element={
            <RoleRoute roles={['mahasiswa']}>
              <SubmitDocument />
            </RoleRoute>
          }
        />
        <Route
          path="pengajuan-saya"
          element={
            <RoleRoute roles={['mahasiswa']}>
              <MySubmissions />
            </RoleRoute>
          }
        />

        {/* Dosen */}
        <Route
          path="dokumen"
          element={
            <RoleRoute roles={['dosen']}>
              <Documents />
            </RoleRoute>
          }
        />
        <Route
          path="permintaan-masuk"
          element={
            <RoleRoute roles={['dosen']}>
              <IncomingRequests />
            </RoleRoute>
          }
        />
        <Route
          path="tanda-tangani"
          element={
            <RoleRoute roles={['dosen']}>
              <SignDocument />
            </RoleRoute>
          }
        />

        {/* Admin */}
        <Route
          path="kelola-pengguna"
          element={
            <RoleRoute roles={['admin']}>
              <ManageUsers />
            </RoleRoute>
          }
        />
        <Route
          path="kelola-referensi"
          element={
            <RoleRoute roles={['admin']}>
              <ManageMasterData />
            </RoleRoute>
          }
        />
        <Route
          path="semua-dokumen"
          element={
            <RoleRoute roles={['admin']}>
              <AllDocuments />
            </RoleRoute>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
