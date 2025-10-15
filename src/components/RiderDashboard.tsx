import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase, Ride } from '../lib/supabase';
import { Menu, User, Clock } from 'lucide-react';
import RideBooking from './RideBooking';
import RideHistory from './RideHistory';
import ActiveRide from './ActiveRide';
import Map from './Map';

export default function RiderDashboard() {
  const { profile, signOut } = useAuth();
  const [activeRide, setActiveRide] = useState<Ride | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [loading, setLoading] = useState(true);
  const [driverLocation, setDriverLocation] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    loadActiveRide();
    const subscription = supabase
      .channel('rides_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'rides',
          filter: `rider_id=eq.${profile?.id}`,
        },
        () => {
          loadActiveRide();
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [profile?.id]);

  useEffect(() => {
    if (activeRide) {
      const subscription = supabase
        .channel('location_updates')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'ride_locations',
            filter: `ride_id=eq.${activeRide.id}`,
          },
          async () => {
            const { data } = await supabase
              .from('ride_locations')
              .select('*')
              .eq('ride_id', activeRide.id)
              .order('timestamp', { ascending: false })
              .limit(1)
              .maybeSingle();

            if (data) {
              setDriverLocation({ lat: data.lat, lng: data.lng });
            }
          }
        )
        .subscribe();

      return () => {
        subscription.unsubscribe();
      };
    }
  }, [activeRide?.id]);

  const loadActiveRide = async () => {
    if (!profile?.id) return;

    try {
      const { data, error } = await supabase
        .from('rides')
        .select('*')
        .eq('rider_id', profile.id)
        .in('status', ['pending', 'assigned', 'in_progress'])
        .order('requested_at', { ascending: false })
        .maybeSingle();

      if (error) throw error;
      setActiveRide(data);
    } catch (error) {
      console.error('Error loading active ride:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRideBooked = (ride: Ride) => {
    setActiveRide(ride);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-slate-600">Loading...</div>
      </div>
    );
  }

  if (showHistory) {
    return <RideHistory onBack={() => setShowHistory(false)} />;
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
          <div className="flex-1 text-center">
            <h1 className="text-xl font-bold text-white tracking-tight">Ride</h1>
          </div>
          <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center">
            <User className="w-5 h-5 text-black" />
          </div>
        </div>

        {showMenu && (
          <div className="mt-3 bg-white rounded-2xl shadow-2xl overflow-hidden">
            <div className="bg-black px-6 py-5">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center">
                  <User className="w-8 h-8 text-black" />
                </div>
                <div>
                  <p className="font-bold text-white text-lg">{profile?.full_name || 'Rider'}</p>
                  <p className="text-slate-300 text-sm">{profile?.email}</p>
                </div>
              </div>
            </div>
            <div className="py-2">
              <button
                onClick={() => {
                  setShowHistory(true);
                  setShowMenu(false);
                }}
                className="w-full text-left px-6 py-4 hover:bg-slate-50 transition-colors flex items-center gap-3"
              >
                <Clock className="w-5 h-5 text-slate-600" />
                <span className="font-semibold text-slate-900">Your Trips</span>
              </button>
            </div>
            <div className="border-t border-slate-200">
              <button
                onClick={signOut}
                className="w-full text-left px-6 py-4 hover:bg-red-50 transition-colors text-red-600 font-semibold"
              >
                Sign Out
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 relative">
        <Map
          pickupLat={activeRide?.pickup_lat}
          pickupLng={activeRide?.pickup_lng}
          dropoffLat={activeRide?.dropoff_lat}
          dropoffLng={activeRide?.dropoff_lng}
          driverLat={driverLocation?.lat}
          driverLng={driverLocation?.lng}
          pickupAddress={activeRide?.pickup_address}
          dropoffAddress={activeRide?.dropoff_address}
        />
      </div>

      <div className="absolute bottom-0 left-0 right-0 z-10">
        {activeRide ? (
          <ActiveRide ride={activeRide} />
        ) : (
          <RideBooking onRideBooked={handleRideBooked} />
        )}
      </div>
    </div>
  );
}
