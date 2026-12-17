import { useAuth } from '../context/AuthContext';
import StudentDashboard from './student/StudentDashboard';
import LecturerDashboard from './lecturer/LecturerDashboard';
import AdminDashboard from './admin/AdminDashboard';

export default function Dashboard() {
  const { user } = useAuth();
  const role = user?.role || 'dosen';

  if (role === 'mahasiswa') return <StudentDashboard />;
  if (role === 'admin') return <AdminDashboard />;
  return <LecturerDashboard />;
}
