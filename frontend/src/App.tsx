import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Loader2 } from 'lucide-react';

import AppLayout from '@/components/layout/AppLayout';
import Login from '@/pages/Login';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
import Dashboard from '@/pages/Dashboard';
import Patients from '@/pages/Patients';
import PatientDetail from '@/pages/PatientDetail';
import Appointments from '@/pages/Appointments';
import CalendarPage from '@/pages/CalendarPage';
import WhatsAppPage from '@/pages/WhatsAppPage';
import Reminders from '@/pages/Reminders';
import Waitlist from '@/pages/Waitlist';
import Reports from '@/pages/Reports';
import Settings from '@/pages/Settings';
import Users from '@/pages/Users';
import AuditLogs from '@/pages/AuditLogs';
import NotFound from '@/pages/NotFound';

function ProtectedRoute({ permission, children }: { permission?: string; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F8FA]">
        <Loader2 className="h-8 w-8 animate-spin text-brand-500" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (permission && !user.permissions.includes(permission)) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<ProtectedRoute permission="dashboard:view"><Dashboard /></ProtectedRoute>} />
        <Route path="patients" element={<ProtectedRoute permission="patients:view"><Patients /></ProtectedRoute>} />
        <Route path="patients/:id" element={<ProtectedRoute permission="patients:view"><PatientDetail /></ProtectedRoute>} />
        <Route path="appointments" element={<ProtectedRoute permission="appointments:view"><Appointments /></ProtectedRoute>} />
        <Route path="calendar" element={<ProtectedRoute permission="calendar:view"><CalendarPage /></ProtectedRoute>} />
        <Route path="whatsapp" element={<ProtectedRoute permission="whatsapp:view"><WhatsAppPage /></ProtectedRoute>} />
        <Route path="reminders" element={<ProtectedRoute permission="reminders:view"><Reminders /></ProtectedRoute>} />
        <Route path="waitlist" element={<ProtectedRoute permission="waitlist:view"><Waitlist /></ProtectedRoute>} />
        <Route path="reports" element={<ProtectedRoute permission="reports:view"><Reports /></ProtectedRoute>} />
        <Route path="settings" element={<ProtectedRoute permission="settings:view"><Settings /></ProtectedRoute>} />
        <Route path="users" element={<ProtectedRoute permission="users:view"><Users /></ProtectedRoute>} />
        <Route path="audit-logs" element={<ProtectedRoute permission="audit:view"><AuditLogs /></ProtectedRoute>} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
