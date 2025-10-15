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
            <h1 className="text-lg font-bold text-slate-900">RideShare</h1>
          </div>
          <button className="p-2 hover:bg-slate-100 rounded-full transition-colors">
            <User className="w-6 h-6 text-slate-900" />
          </button>
        </div>

        {showMenu && (
          <div className="mt-2 bg-white rounded-2xl shadow-lg p-4 max-w-md">
            <div className="space-y-2">
              <button
                onClick={() => {
                  setShowHistory(true);
                  setShowMenu(false);
                }}
                className="w-full text-left px-4 py-3 hover:bg-slate-100 rounded-lg transition-colors flex items-center gap-3"
              >
                <Clock className="w-5 h-5" />
                <span className="font-medium">Ride History</span>
              </button>
              <button
                onClick={signOut}
                className="w-full text-left px-4 py-3 hover:bg-red-50 rounded-lg transition-colors text-red-600 font-medium"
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
