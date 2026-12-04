import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ThemeProvider } from './contexts/ThemeContext';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AdminLayout from './layouts/AdminLayout';
import Login from './pages/Login';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Members = lazy(() => import('./pages/Members'));
const Scheduler = lazy(() => import('./pages/Scheduler'));
const Communication = lazy(() => import('./pages/Communication'));
const Settings = lazy(() => import('./pages/Settings'));
const Journal = lazy(() => import('./pages/Journal'));
const SystemLogs = lazy(() => import('./pages/SystemLogs'));
const Transactions = lazy(() => import('./pages/Transactions'));
const Register = lazy(() => import('./pages/Register'));
const CardsManagement = lazy(() => import('./pages/CardsManagement'));

function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-[50vh]">
      <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
    </div>
  );
}

function App() {
  return (
    <ThemeProvider defaultTheme="light">
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              
              <Route path="/" element={
                <ProtectedRoute>
                  <AdminLayout />
                </ProtectedRoute>
              }>
                <Route index element={<Dashboard />} />
                <Route path="membres" element={<Members />} />
                <Route path="cartes" element={<CardsManagement />} />
                <Route path="transactions" element={<Transactions />} />
                <Route path="planificateur" element={<Scheduler />} />
                <Route path="communication" element={<Communication />} />
                <Route path="journal" element={<Journal />} />
                <Route path="system-logs" element={<SystemLogs />} />
                <Route path="parametres" element={<Settings />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
