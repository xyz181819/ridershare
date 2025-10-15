import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase, Ride } from '../lib/supabase';
import { ArrowLeft, MapPin, Target, Clock, DollarSign } from 'lucide-react';

interface RideHistoryProps {
  onBack: () => void;
}

export default function RideHistory({ onBack }: RideHistoryProps) {
  const { profile } = useAuth();
  const [rides, setRides] = useState<Ride[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadRideHistory();
  }, [profile?.id]);

  const loadRideHistory = async () => {
    if (!profile?.id) return;

    try {
      const { data, error } = await supabase
        .from('rides')
        .select('*')
        .eq('rider_id', profile.id)
        .order('requested_at', { ascending: false });

      if (error) throw error;
      setRides((data as Ride[]) || []);
    } catch (error) {
      console.error('Error loading ride history:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const styles = {
      completed: 'bg-green-100 text-green-800',
      cancelled: 'bg-red-100 text-red-800',
      in_progress: 'bg-blue-100 text-blue-800',
      assigned: 'bg-yellow-100 text-yellow-800',
      pending: 'bg-slate-100 text-slate-800',
    };
    return styles[status as keyof typeof styles] || styles.pending;
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <button
            onClick={onBack}
            className="flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors mb-2"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Dashboard
          </button>
          <h1 className="text-2xl font-bold text-slate-900">Ride History</h1>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        {loading ? (
          <div className="text-center py-12">
            <p className="text-slate-600">Loading ride history...</p>
          </div>
        ) : rides.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <Clock className="w-16 h-16 text-slate-300 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-slate-900 mb-2">No rides yet</h2>
            <p className="text-slate-600">Your ride history will appear here</p>
          </div>
        ) : (
          <div className="space-y-4">
            {rides.map((ride) => (
              <div key={ride.id} className="bg-white rounded-xl shadow-sm p-6">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <span
                      className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${getStatusBadge(
                        ride.status
                      )}`}
                    >
                      {ride.status.replace('_', ' ').toUpperCase()}
                    </span>
                    <p className="text-sm text-slate-600 mt-2">
                      {new Date(ride.requested_at).toLocaleDateString()} at{' '}
                      {new Date(ride.requested_at).toLocaleTimeString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-slate-900">${ride.fare.toFixed(2)}</p>
                    <p className="text-sm text-slate-600">{ride.distance.toFixed(2)} km</p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <MapPin className="w-5 h-5 text-blue-600 mt-1 flex-shrink-0" />
                    <div className="flex-1">
                      <p className="font-semibold text-slate-900">Pickup</p>
                      <p className="text-slate-600">{ride.pickup_address}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Target className="w-5 h-5 text-green-600 mt-1 flex-shrink-0" />
                    <div className="flex-1">
                      <p className="font-semibold text-slate-900">Destination</p>
                      <p className="text-slate-600">{ride.dropoff_address}</p>
                    </div>
                  </div>
                </div>

                {ride.completed_at && (
                  <div className="mt-4 pt-4 border-t border-slate-200">
                    <p className="text-sm text-slate-600">
                      Completed at {new Date(ride.completed_at).toLocaleTimeString()}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
