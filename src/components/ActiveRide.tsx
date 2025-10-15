import { useEffect, useState } from 'react';
import { supabase, Ride, Driver } from '../lib/supabase';
import { MapPin, Navigation, User, Car, Phone, MessageCircle } from 'lucide-react';

interface ActiveRideProps {
  ride: Ride;
}

export default function ActiveRide({ ride }: ActiveRideProps) {
  const [driver, setDriver] = useState<Driver | null>(null);

  useEffect(() => {
    if (ride.driver_id) {
      loadDriver();
    }
  }, [ride.driver_id]);

  const loadDriver = async () => {
    if (!ride.driver_id) return;

    try {
      const { data: driverData } = await supabase
        .from('drivers')
        .select('*')
        .eq('id', ride.driver_id)
        .maybeSingle();

      if (driverData) {
        setDriver(driverData as Driver);
      }
    } catch (error) {
      console.error('Error loading driver:', error);
    }
  };

  const getStatusMessage = () => {
    switch (ride.status) {
      case 'pending':
        return {
          title: 'Finding your driver...',
          subtitle: 'This usually takes a few moments',
          showDriver: false
        };
      case 'assigned':
        return {
          title: 'Your driver is on the way',
          subtitle: 'Arriving in 5-10 minutes',
          showDriver: true
        };
      case 'in_progress':
        return {
          title: 'Ride in progress',
          subtitle: 'Enjoy your ride',
          showDriver: true
        };
      default:
        return {
          title: 'Ride status',
          subtitle: '',
          showDriver: false
        };
    }
  };

  const status = getStatusMessage();

  return (
    <div className="bg-white rounded-t-3xl shadow-2xl">
      <div className="w-12 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 mb-4" />

      <div className="px-6 pb-6 space-y-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 mb-1">{status.title}</h2>
          <p className="text-slate-600">{status.subtitle}</p>
        </div>

        {status.showDriver && driver && (
          <div className="bg-slate-50 rounded-2xl p-4">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-16 h-16 bg-slate-900 rounded-full flex items-center justify-center flex-shrink-0">
                <User className="w-8 h-8 text-white" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-bold text-lg text-slate-900">
                    Driver #{driver.id.slice(0, 6)}
                  </h3>
                  <span className="px-2 py-0.5 bg-yellow-100 text-yellow-800 text-xs font-bold rounded">
                    ★ {driver.rating.toFixed(1)}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Car className="w-4 h-4" />
                  <span>{driver.vehicle_model} • {driver.license_plate}</span>
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <button className="flex-1 bg-slate-900 text-white py-3 rounded-xl font-semibold hover:bg-slate-800 transition-colors flex items-center justify-center gap-2">
                <Phone className="w-5 h-5" />
                Call
              </button>
              <button className="flex-1 bg-slate-900 text-white py-3 rounded-xl font-semibold hover:bg-slate-800 transition-colors flex items-center justify-center gap-2">
                <MessageCircle className="w-5 h-5" />
                Message
              </button>
            </div>
          </div>
        )}

        {ride.status === 'pending' && (
          <div className="bg-slate-50 rounded-2xl p-6">
            <div className="flex justify-center items-center gap-2 mb-3">
              <div className="w-3 h-3 bg-slate-900 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <div className="w-3 h-3 bg-slate-900 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <div className="w-3 h-3 bg-slate-900 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
            <p className="text-center text-slate-600 text-sm">Matching you with the best available driver</p>
          </div>
        )}

        <div className="bg-slate-50 rounded-2xl p-4 space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center flex-shrink-0">
              <MapPin className="w-4 h-4 text-white" />
            </div>
            <div className="flex-1">
              <p className="text-xs text-slate-500 mb-0.5">PICKUP</p>
              <p className="font-medium text-slate-900">{ride.pickup_address}</p>
            </div>
          </div>

          <div className="w-px h-4 bg-slate-300 ml-4" />

          <div className="flex items-start gap-3">
            <div className="w-8 h-8 bg-red-600 rounded-full flex items-center justify-center flex-shrink-0">
              <Navigation className="w-4 h-4 text-white" />
            </div>
            <div className="flex-1">
              <p className="text-xs text-slate-500 mb-0.5">DROPOFF</p>
              <p className="font-medium text-slate-900">{ride.dropoff_address}</p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between py-3 px-4 bg-slate-50 rounded-xl">
          <span className="text-slate-600">Fare</span>
          <span className="text-2xl font-bold text-slate-900">${ride.fare.toFixed(2)}</span>
        </div>
      </div>
    </div>
  );
}
