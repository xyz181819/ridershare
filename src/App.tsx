import { useAuth } from './contexts/AuthContext';
import Auth from './components/Auth';
import RiderDashboard from './components/RiderDashboard';
import DriverDashboard from './components/DriverDashboard';

function App() {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-slate-600">Loading...</div>
      </div>
    );
  }

  if (!user || !profile) {
    return <Auth />;
  }

  return profile.user_type === 'driver' ? <DriverDashboard /> : <RiderDashboard />;
}

export default App;
