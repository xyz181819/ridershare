import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase, Driver, Ride } from '../lib/supabase';
import { Car, MapPin, Navigation, Menu, User, CheckCircle } from 'lucide-react';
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

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/get-pending-rides`;
      const headers = {
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      };

      const response = await fetch(apiUrl, { headers });
      const data = await response.json();
      setPendingRides(data.rides || []);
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
    <div className="h-screen flex flex-col relative overflow-hidden bg-slate-50">
      <div className="absolute top-0 left-0 right-0 z-10 p-4">
        <div className="bg-black rounded-2xl shadow-2xl px-6 py-4 flex items-center justify-between">
          <button
            onClick={() => setShowMenu(!showMenu)}
            className="p-2 hover:bg-slate-800 rounded-lg transition-colors"
          >
            <Menu className="w-6 h-6 text-white" />
          </button>
          <div className="flex-1 flex items-center justify-center gap-3">
            <div className="w-2 h-2 rounded-full animate-pulse" style={{backgroundColor: driver.is_available ? '#10b981' : '#6b7280'}} />
            <span className="text-lg font-bold text-white">
              {driver.is_available ? 'Online' : 'Offline'}
            </span>
          </div>
          <button
            onClick={toggleAvailability}
            className={`px-4 py-2 rounded-lg font-semibold transition-all ${
              driver.is_available
                ? 'bg-white text-black hover:bg-slate-100'
                : 'bg-slate-800 text-white hover:bg-slate-700'
            }`}
          >
            {driver.is_available ? 'Go Offline' : 'Go Online'}
          </button>
        </div>

        {showMenu && (
          <div className="mt-3 bg-white rounded-2xl shadow-2xl overflow-hidden">
            <div className="bg-black px-6 py-5">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center">
                  <User className="w-8 h-8 text-black" />
                </div>
                <div>
                  <p className="font-bold text-white text-lg">{profile?.full_name}</p>
                  <p className="text-slate-300 text-sm">{driver.vehicle_model}</p>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-6">
                <div>
                  <p className="text-slate-400 text-xs">RATING</p>
                  <p className="text-white font-bold text-xl">★ {driver.rating.toFixed(1)}</p>
                </div>
                <div>
                  <p className="text-slate-400 text-xs">TRIPS</p>
                  <p className="text-white font-bold text-xl">{driver.total_rides}</p>
                </div>
              </div>
            </div>
            <button
              onClick={signOut}
              className="w-full text-left px-6 py-4 hover:bg-red-50 transition-colors text-red-600 font-semibold"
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
          <div className="bg-white rounded-t-3xl shadow-2xl border-t-4 border-black">
            <div className="w-16 h-1.5 bg-slate-300 rounded-full mx-auto mt-4 mb-5" />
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
                  className="w-full bg-black text-white py-5 rounded-2xl font-bold text-lg hover:bg-slate-900 transition-all shadow-lg hover:shadow-xl flex items-center justify-center gap-3"
                >
                  <Car className="w-6 h-6" />
                  Start Trip
                </button>
              )}

              {activeRide.status === 'in_progress' && (
                <button
                  onClick={completeRide}
                  className="w-full bg-green-600 text-white py-5 rounded-2xl font-bold text-lg hover:bg-green-700 transition-all shadow-lg hover:shadow-xl flex items-center justify-center gap-3"
                >
                  <CheckCircle className="w-6 h-6" />
                  Complete Trip
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-t-3xl shadow-2xl max-h-[70vh] overflow-y-auto border-t-4 border-black">
            <div className="w-16 h-1.5 bg-slate-300 rounded-full mx-auto mt-4 mb-5" />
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
                <div className="text-center py-16">
                  <div className="w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Car className="w-12 h-12 text-slate-400" />
                  </div>
                  <p className="text-slate-900 font-semibold text-lg">No ride requests</p>
                  <p className="text-sm text-slate-500 mt-2">You'll be notified when new requests come in</p>
                </div>
              )}

              {driver.is_available && (
                <div className="space-y-4">
                  {pendingRides.map((ride) => (
                    <div
                      key={ride.id}
                      className="border border-slate-200 rounded-2xl p-5 hover:border-black hover:shadow-lg transition-all bg-slate-50"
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
                        className="w-full bg-black text-white py-4 rounded-xl font-bold text-lg hover:bg-slate-900 transition-all shadow-md hover:shadow-lg"
                      >
                        Accept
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
