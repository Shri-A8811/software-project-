import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider, useToast } from './components/ToastContext';
import { DashboardLayout, getNavItemsForRole } from './layouts/DashboardLayout';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { HarvestsPage } from './pages/HarvestsPage';
import { BookingsPage } from './pages/BookingsPage';
import { SchedulingPage } from './pages/SchedulingPage';
import { EquipmentPage } from './pages/EquipmentPage';
import { MaintenancePage } from './pages/MaintenancePage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';
import { GovernancePage } from './pages/GovernancePage';

const AppContent: React.FC = () => {
  const { isAuthenticated, isLoading, user, login, sessionExpired } = useAuth();
  const { showToast } = useToast();
  const [authView, setAuthView] = useState<'landing' | 'login' | 'register'>('landing');
  const [activeTab, setActiveTab] = useState<string>('dashboard');

  useEffect(() => {
    if (sessionExpired) {
      setAuthView('login');
    }
  }, [sessionExpired]);

  useEffect(() => {
    if (user?.role) {
      const allowed = new Set(getNavItemsForRole(user.role).map((n) => n.id));
      if (!allowed.has(activeTab)) {
        setActiveTab('dashboard');
      }
    }
  }, [user?.role, activeTab]);

  const handleQuickLogin = async (role: 'farmer' | 'factory_manager' | 'maintenance') => {
    const roleEmails: Record<string, string> = {
      farmer: 'farmer@agroflow.io',
      factory_manager: 'manager@agroflow.io',
      maintenance: 'maintenance@agroflow.io',
    };
    try {
      await login(roleEmails[role], 'Password123!');
      setActiveTab('dashboard');
    } catch (e: any) {
      showToast('Quick login failed: ' + (e.response?.data?.detail || e.message), 'error');
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#fbfbf9] flex flex-col items-center justify-center space-y-3">
        <div className="w-10 h-10 border-4 border-emerald-700 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">
          Initializing AgroFlow Session...
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    if (authView === 'login') {
      return (
        <LoginPage
          onSuccess={() => setActiveTab('dashboard')}
          onNavigateRegister={() => setAuthView('register')}
          onNavigateHome={() => setAuthView('landing')}
        />
      );
    }
    if (authView === 'register') {
      return (
        <RegisterPage
          onSuccess={() => setActiveTab('dashboard')}
          onNavigateLogin={() => setAuthView('login')}
          onNavigateHome={() => setAuthView('landing')}
        />
      );
    }
    return (
      <LandingPage
        onNavigateLogin={() => setAuthView('login')}
        onNavigateRegister={() => setAuthView('register')}
        onQuickLogin={handleQuickLogin}
      />
    );
  }

  const allowedIds = new Set(getNavItemsForRole(user?.role).map((n) => n.id));
  const safeTab = allowedIds.has(activeTab) ? activeTab : 'dashboard';

  const renderTabContent = () => {
    switch (safeTab) {
      case 'dashboard':
        return <DashboardPage onNavigateTab={setActiveTab} />;
      case 'harvests':
        return <HarvestsPage />;
      case 'bookings':
        return <BookingsPage />;
      case 'scheduling':
      case 'tracker':
      case 'machine_slots':
        return <SchedulingPage />;
      case 'equipment':
        return <EquipmentPage />;
      case 'maintenance':
        return <MaintenancePage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'governance':
        return <GovernancePage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage onNavigateTab={setActiveTab} />;
    }
  };

  return (
    <DashboardLayout activeTab={safeTab} setActiveTab={setActiveTab}>
      {renderTabContent()}
    </DashboardLayout>
  );
};

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ToastProvider>
  );
}
