import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { WebSocketProvider } from './context/WebSocketContext';
import { BranchProvider } from './context/BranchContext';
import { Layout } from './components/layout/Layout';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { LiveMonitor } from './pages/LiveMonitor';
import { Sessions } from './pages/Sessions';
import { Clients } from './pages/Clients';
import { Payments } from './pages/Payments';
import { Tariffs } from './pages/Tariffs';
import { Devices } from './pages/Devices';
import { Captures } from './pages/Captures';
import { Reports } from './pages/Reports';
import { Settings } from './pages/Settings';
import { LaneDisplay } from './pages/LaneDisplay';

const MainApp: React.FC = () => {
  const { isAuthenticated, loading } = useAuth();
  const [currentTab, setCurrentTab] = useState('dashboard');

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white text-xs">
        Yuklanmoqda...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Login />;
  }

  const renderContent = () => {
    switch (currentTab) {
      case 'dashboard':
        return <Dashboard onNavigateToLive={() => setCurrentTab('live')} />;
      case 'live':
        return <LiveMonitor />;
      case 'sessions':
        return <Sessions />;
      case 'clients':
        return <Clients />;
      case 'payments':
        return <Payments />;
      case 'tariffs':
        return <Tariffs />;
      case 'devices':
        return <Devices />;
      case 'captures':
        return <Captures />;
      case 'reports':
        return <Reports />;
      case 'settings':
        return <Settings />;
      default:
        return <Dashboard onNavigateToLive={() => setCurrentTab('live')} />;
    }
  };

  return (
    <Layout currentTab={currentTab} onSelectTab={setCurrentTab}>
      {renderContent()}
    </Layout>
  );
};

export default function App() {
  // Gate monitor: public, no login / sidebar.
  if (window.location.pathname.startsWith('/display')) {
    return <LaneDisplay />;
  }
  return (
    <ThemeProvider>
      <AuthProvider>
        <BranchProvider>
          <WebSocketProvider>
            <MainApp />
          </WebSocketProvider>
        </BranchProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
