import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase, Driver, Ride } from '../lib/supabase';
import { Car, MapPin, Navigation, Menu, Power, PowerOff, CheckCircle } from 'lucide-react';
import DriverSetup from './DriverSetup';
import Map from './Map';

export default function DriverDashboard() {
  const { profile, signOut } = useAuth();
  const [driver, setDriver] = useState<Driver | null>(null);
  const [activeRide, setActiveRide] = useState<Ride | null>(null);
  const [pendingRides, setPendingRides] = useState<Ride[]>([]);
  const [loading, setLoading] = useState(true);
  const [locationTracking, setLocationTracking] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  useEffect(() => {
    loadDriverInfo();
  }, [profile?.id]);

  useEffect(() => {
    if (driver) {
      loadRides();

      const subscription = supabase
        .channel('driver_rides')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'rides',
          },
          () => {
            loadRides();
          }
        )
        .subscribe();

      return () => {
        subscription.unsubscribe();
      };
    }
  }, [driver?.id]);

  useEffect(() => {
    if (driver && activeRide && activeRide.status === 'in_progress' && !locationTracking) {
      startLocationTracking();
    } else if (locationTracking && (!activeRide || activeRide.status !== 'in_progress')) {
      stopLocationTracking();
    }
  }, [driver, activeRide]);

  const loadDriverInfo = async () => {
    if (!profile?.id) return;

    try {
      const { data, error } = await supabase
        .from('drivers')
        .select('*')
        .eq('id', profile.id)
        .maybeSingle();

      if (error) throw error;
      setDriver(data as Driver | null);
    } catch (error) {
      console.error('Error loading driver info:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadRides = async () => {
    if (!driver?.id) return;

    try {
      const { data: assigned } = await supabase
        .from('rides')
        .select('*')
        .eq('driver_id', driver.id)
        .in('status', ['assigned', 'in_progress'])
        .order('requested_at', { ascending: false })
        .maybeSingle();

      setActiveRide(assigned as Ride | null);

      const { data: pending } = await supabase
        .from('rides')
        .select('*')
        .eq('status', 'pending')
        .order('requested_at', { ascending: false });

      setPendingRides((pending as Ride[]) || []);
    } catch (error) {
      console.error('Error loading rides:', error);
    }
  };

  const startLocationTracking = () => {
    if (!activeRide || !driver) return;

    setLocationTracking(true);
    const interval = setInterval(async () => {
      const lat = (driver.current_lat || 40.7128) + (Math.random() - 0.5) * 0.01;
      const lng = (driver.current_lng || -74.0060) + (Math.random() - 0.5) * 0.01;

      await supabase.from('ride_locations').insert({
        ride_id: activeRide.id,
        driver_id: driver.id,
        lat,
        lng,
      });

      await supabase
        .from('drivers')
        .update({ current_lat: lat, current_lng: lng })
        .eq('id', driver.id);
    }, 5000);

    (window as any).locationInterval = interval;
  };

  const stopLocationTracking = () => {
    if ((window as any).locationInterval) {
      clearInterval((window as any).locationInterval);
      (window as any).locationInterval = null;
      setLocationTracking(false);
    }
  };

  const acceptRide = async (rideId: string) => {
    try {
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/assign-driver`;
      const headers = {
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      };

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({ ride_id: rideId }),
      });

      if (response.ok) {
        loadRides();
      }
    } catch (error) {
      console.error('Error accepting ride:', error);
    }
  };

  const startRide = async () => {
    if (!activeRide) return;

    try {
      await supabase
        .from('rides')
        .update({
          status: 'in_progress',
          started_at: new Date().toISOString(),
        })
        .eq('id', activeRide.id);

      loadRides();
    } catch (error) {
      console.error('Error starting ride:', error);
    }
  };

  const completeRide = async () => {
    if (!activeRide) return;

    try {
      await supabase
        .from('rides')
        .update({
          status: 'completed',
          completed_at: new Date().toISOString(),
        })
        .eq('id', activeRide.id);

      await supabase
        .from('drivers')
        .update({
          total_rides: (driver?.total_rides || 0) + 1,
        })
        .eq('id', driver?.id);

      loadRides();
      loadDriverInfo();
    } catch (error) {
      console.error('Error completing ride:', error);
    }
  };

  const toggleAvailability = async () => {
    if (!driver) return;

    try {
      const newStatus = !driver.is_available;
      await supabase
        .from('drivers')
        .update({ is_available: newStatus })
        .eq('id', driver.id);

      setDriver({ ...driver, is_available: newStatus });
    } catch (error) {
      console.error('Error toggling availability:', error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-slate-600">Loading...</div>
      </div>
    );
  }

  if (!driver) {
    return <DriverSetup onSetupComplete={loadDriverInfo} />;
  }

  return (
    <div className="h-screen flex flex-col relative overflow-hidden">
      <div className="absolute top-0 left-0 right-0 z-10 p-4">
        <div className="bg-white rounded-full shadow-lg px-4 py-3 flex items-center justify-between max-w-md">
          <button
            onClick={() => setShowMenu(!showMenu)}
            className="p-2 hover:bg-slate-100 rounded-full transition-colors"
          >
            <Menu className="w-6 h-6 text-slate-900" />
          </button>
          <div className="flex-1 text-center">
            <h1 className="text-lg font-bold text-slate-900">Driver</h1>
          </div>
          <button
            onClick={toggleAvailability}
            className={`p-2 rounded-full transition-colors ${
              driver.is_available
                ? 'bg-green-100 text-green-700 hover:bg-green-200'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {driver.is_available ? <Power className="w-6 h-6" /> : <PowerOff className="w-6 h-6" />}
          </button>
        </div>

        {showMenu && (
          <div className="mt-2 bg-white rounded-2xl shadow-lg p-4 max-w-md">
            <div className="mb-4 pb-4 border-b border-slate-200">
              <p className="font-semibold text-slate-900">{profile?.full_name}</p>
              <p className="text-sm text-slate-600">{driver.vehicle_model}</p>
              <div className="mt-2 flex items-center gap-4 text-sm">
                <span className="font-bold text-slate-900">★ {driver.rating.toFixed(1)}</span>
                <span className="text-slate-600">{driver.total_rides} trips</span>
              </div>
            </div>
            <button
              onClick={signOut}
              className="w-full text-left px-4 py-3 hover:bg-red-50 rounded-lg transition-colors text-red-600 font-medium"
            >
              Sign Out
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 relative">
        <Map
          pickupLat={activeRide?.pickup_lat}
          pickupLng={activeRide?.pickup_lng}
          dropoffLat={activeRide?.dropoff_lat}
          dropoffLng={activeRide?.dropoff_lng}
        />
      </div>

      <div className="absolute bottom-0 left-0 right-0 z-10">
        {activeRide ? (
          <div className="bg-white rounded-t-3xl shadow-2xl">
            <div className="w-12 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 mb-4" />
            <div className="px-6 pb-6 space-y-4">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 mb-1">
                  {activeRide.status === 'assigned' ? 'Pick up rider' : 'Ride in progress'}
                </h2>
                <p className="text-slate-600">
                  {activeRide.status === 'assigned' ? 'Drive to pickup location' : 'Head to destination'}
                </p>
              </div>

              <div className="bg-slate-50 rounded-2xl p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center flex-shrink-0">
                    <MapPin className="w-4 h-4 text-white" />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs text-slate-500 mb-0.5">PICKUP</p>
                    <p className="font-medium text-slate-900">{activeRide.pickup_address}</p>
                  </div>
                </div>

                <div className="w-px h-4 bg-slate-300 ml-4" />

                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 bg-red-600 rounded-full flex items-center justify-center flex-shrink-0">
                    <Navigation className="w-4 h-4 text-white" />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs text-slate-500 mb-0.5">DROPOFF</p>
                    <p className="font-medium text-slate-900">{activeRide.dropoff_address}</p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between py-3 px-4 bg-slate-50 rounded-xl">
                <span className="text-slate-600">Fare</span>
                <span className="text-2xl font-bold text-slate-900">${activeRide.fare.toFixed(2)}</span>
              </div>

              {activeRide.status === 'assigned' && (
                <button
                  onClick={startRide}
                  className="w-full bg-black text-white py-5 rounded-xl font-bold text-lg hover:bg-slate-800 transition-colors flex items-center justify-center gap-2"
                >
                  <Car className="w-5 h-5" />
                  Start Ride
                </button>
              )}

              {activeRide.status === 'in_progress' && (
                <button
                  onClick={completeRide}
                  className="w-full bg-green-600 text-white py-5 rounded-xl font-bold text-lg hover:bg-green-700 transition-colors flex items-center justify-center gap-2"
                >
                  <CheckCircle className="w-5 h-5" />
                  Complete Ride
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-t-3xl shadow-2xl max-h-[70vh] overflow-y-auto">
            <div className="w-12 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 mb-4" />
            <div className="px-6 pb-6">
              <div className="mb-4">
                <h2 className="text-2xl font-bold text-slate-900 mb-1">
                  {driver.is_available ? 'Available Rides' : 'You are offline'}
                </h2>
                <p className="text-slate-600">
                  {driver.is_available
                    ? `${pendingRides.length} ride${pendingRides.length !== 1 ? 's' : ''} waiting`
                    : 'Go online to see available rides'}
                </p>
              </div>

              {driver.is_available && pendingRides.length === 0 && (
                <div className="text-center py-12">
                  <Car className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                  <p className="text-slate-600">No rides available right now</p>
                  <p className="text-sm text-slate-500 mt-2">New rides will appear here</p>
                </div>
              )}

              {driver.is_available && (
                <div className="space-y-3">
                  {pendingRides.map((ride) => (
                    <div
                      key={ride.id}
                      className="border-2 border-slate-200 rounded-2xl p-4 hover:border-slate-900 transition-all"
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1 space-y-2">
                          <div className="flex items-start gap-2">
                            <MapPin className="w-4 h-4 text-green-600 mt-1 flex-shrink-0" />
                            <div className="flex-1">
                              <p className="text-xs text-slate-500">PICKUP</p>
                              <p className="font-medium text-slate-900 text-sm">{ride.pickup_address}</p>
                            </div>
                          </div>
                          <div className="flex items-start gap-2">
                            <Navigation className="w-4 h-4 text-red-600 mt-1 flex-shrink-0" />
                            <div className="flex-1">
                              <p className="text-xs text-slate-500">DROPOFF</p>
                              <p className="font-medium text-slate-900 text-sm">{ride.dropoff_address}</p>
                            </div>
                          </div>
                        </div>
                        <div className="text-right ml-4">
                          <p className="text-2xl font-bold text-slate-900">${ride.fare.toFixed(2)}</p>
                          <p className="text-xs text-slate-600">{ride.distance.toFixed(1)} km</p>
                        </div>
                      </div>
                      <button
                        onClick={() => acceptRide(ride.id)}
                        className="w-full bg-black text-white py-3 rounded-xl font-bold hover:bg-slate-800 transition-colors"
                      >
                        Accept Ride
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
