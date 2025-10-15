import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase, Ride } from '../lib/supabase';
import { MapPin, Navigation, ArrowRight } from 'lucide-react';

interface RideBookingProps {
  onRideBooked: (ride: Ride) => void;
}

export default function RideBooking({ onRideBooked }: RideBookingProps) {
  const { profile } = useAuth();
  const [pickupAddress, setPickupAddress] = useState('');
  const [dropoffAddress, setDropoffAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showDetails, setShowDetails] = useState(false);
  const [estimatedFare, setEstimatedFare] = useState<number | null>(null);
  const [estimatedDistance, setEstimatedDistance] = useState<number | null>(null);

  const calculateFare = (distance: number) => {
    const baseFare = 5;
    const perKm = 2.5;
    return baseFare + distance * perKm;
  };

  const geocodeAddress = async (address: string): Promise<{ lat: number; lng: number }> => {
    const baseLatitude = 40.7128;
    const baseLongitude = -74.0060;
    const randomOffset = () => (Math.random() - 0.5) * 0.1;

    return {
      lat: baseLatitude + randomOffset(),
      lng: baseLongitude + randomOffset(),
    };
  };

  const calculateDistance = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const handleEstimate = async () => {
    if (!pickupAddress || !dropoffAddress) return;

    try {
      const pickupCoords = await geocodeAddress(pickupAddress);
      const dropoffCoords = await geocodeAddress(dropoffAddress);
      const distance = calculateDistance(
        pickupCoords.lat,
        pickupCoords.lng,
        dropoffCoords.lat,
        dropoffCoords.lng
      );
      const fare = calculateFare(distance);

      setEstimatedDistance(Math.round(distance * 100) / 100);
      setEstimatedFare(Math.round(fare * 100) / 100);
      setShowDetails(true);
    } catch (err) {
      console.error('Error calculating estimate:', err);
    }
  };

  const handleSubmit = async () => {
    setError('');
    setLoading(true);

    try {
      if (!profile?.id) throw new Error('User not authenticated');

      const pickupCoords = await geocodeAddress(pickupAddress);
      const dropoffCoords = await geocodeAddress(dropoffAddress);
      const distance = calculateDistance(
        pickupCoords.lat,
        pickupCoords.lng,
        dropoffCoords.lat,
        dropoffCoords.lng
      );
      const fare = calculateFare(distance);

      const { data, error: insertError } = await supabase
        .from('rides')
        .insert({
          rider_id: profile.id,
          pickup_address: pickupAddress,
          pickup_lat: pickupCoords.lat,
          pickup_lng: pickupCoords.lng,
          dropoff_address: dropoffAddress,
          dropoff_lat: dropoffCoords.lat,
          dropoff_lng: dropoffCoords.lng,
          distance: Math.round(distance * 100) / 100,
          fare: Math.round(fare * 100) / 100,
          status: 'pending',
        })
        .select()
        .single();

      if (insertError) throw insertError;
      if (data) {
        onRideBooked(data as Ride);
        setPickupAddress('');
        setDropoffAddress('');
        setShowDetails(false);
        setEstimatedFare(null);
        setEstimatedDistance(null);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to book ride');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-t-3xl shadow-2xl border-t-4 border-black">
      <div className="w-16 h-1.5 bg-slate-300 rounded-full mx-auto mt-4 mb-5" />

      <div className="px-6 pb-6">
        {!showDetails ? (
          <div className="space-y-4">
            <h2 className="text-2xl font-bold text-slate-900">Where to?</h2>

            <div className="space-y-3">
              <div className="relative">
                <MapPin className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="text"
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                  placeholder="Enter pickup location"
                  className="w-full pl-12 pr-4 py-4 bg-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-black text-slate-900 placeholder-slate-500"
                />
              </div>

              <div className="relative">
                <Navigation className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="text"
                  value={dropoffAddress}
                  onChange={(e) => {
                    setDropoffAddress(e.target.value);
                    if (e.target.value && pickupAddress) {
                      handleEstimate();
                    }
                  }}
                  onBlur={handleEstimate}
                  placeholder="Where are you going?"
                  className="w-full pl-12 pr-4 py-4 bg-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-black text-slate-900 placeholder-slate-500"
                />
              </div>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-xl text-sm">
                {error}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <button
              onClick={() => setShowDetails(false)}
              className="text-slate-600 text-sm hover:text-slate-900"
            >
              ← Change destination
            </button>

            <div className="bg-slate-50 rounded-2xl p-4">
              <div className="flex items-start gap-3 mb-3">
                <MapPin className="w-5 h-5 text-green-600 mt-1 flex-shrink-0" />
                <div className="flex-1">
                  <p className="text-sm text-slate-500">Pickup</p>
                  <p className="font-medium text-slate-900">{pickupAddress}</p>
                </div>
              </div>

              <div className="w-px h-4 bg-slate-300 ml-2.5 my-1" />

              <div className="flex items-start gap-3">
                <Navigation className="w-5 h-5 text-red-600 mt-1 flex-shrink-0" />
                <div className="flex-1">
                  <p className="text-sm text-slate-500">Dropoff</p>
                  <p className="font-medium text-slate-900">{dropoffAddress}</p>
                </div>
              </div>
            </div>

            <div className="bg-black text-white rounded-2xl p-6 shadow-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-white rounded-xl flex items-center justify-center shadow-md">
                    <span className="text-3xl">🚗</span>
                  </div>
                  <div>
                    <h3 className="font-bold text-xl">Ride</h3>
                    <p className="text-sm text-slate-300 mt-0.5">
                      {estimatedDistance} km away
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-3xl font-bold">${estimatedFare?.toFixed(2)}</p>
                </div>
              </div>
            </div>

            <button
              onClick={handleSubmit}
              disabled={loading}
              className="w-full bg-black text-white py-5 rounded-2xl font-bold text-lg hover:bg-slate-900 transition-all shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
            >
              {loading ? (
                'Requesting...'
              ) : (
                <>
                  Confirm Ride
                  <ArrowRight className="w-6 h-6" />
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
