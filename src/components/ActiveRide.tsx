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
    <div className="bg-white rounded-t-3xl shadow-2xl border-t-4 border-black">
      <div className="w-16 h-1.5 bg-slate-300 rounded-full mx-auto mt-4 mb-5" />

      <div className="px-6 pb-6 space-y-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 mb-1">{status.title}</h2>
          <p className="text-slate-600">{status.subtitle}</p>
        </div>

        {status.showDriver && driver && (
          <div className="bg-black rounded-2xl p-5 shadow-lg">
            <div className="flex items-center gap-4 mb-5">
              <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center flex-shrink-0 shadow-md">
                <User className="w-10 h-10 text-black" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1.5">
                  <h3 className="font-bold text-xl text-white">
                    Driver #{driver.id.slice(0, 6)}
                  </h3>
                  <span className="px-2.5 py-1 bg-white text-black text-xs font-bold rounded-lg">
                    ★ {driver.rating.toFixed(1)}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm text-slate-300">
                  <Car className="w-4 h-4" />
                  <span>{driver.vehicle_model} • {driver.license_plate}</span>
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <button className="flex-1 bg-white text-black py-3.5 rounded-xl font-bold hover:bg-slate-100 transition-all shadow-md flex items-center justify-center gap-2">
                <Phone className="w-5 h-5" />
                Call
              </button>
              <button className="flex-1 bg-white text-black py-3.5 rounded-xl font-bold hover:bg-slate-100 transition-all shadow-md flex items-center justify-center gap-2">
                <MessageCircle className="w-5 h-5" />
                Message
              </button>
            </div>
          </div>
        )}

        {ride.status === 'pending' && (
          <div className="bg-slate-100 rounded-2xl p-8">
            <div className="flex justify-center items-center gap-3 mb-4">
              <div className="w-4 h-4 bg-black rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <div className="w-4 h-4 bg-black rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <div className="w-4 h-4 bg-black rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
            <p className="text-center text-slate-900 font-semibold">Finding your driver</p>
            <p className="text-center text-slate-600 text-sm mt-1">This usually takes a moment</p>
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

        <div className="flex items-center justify-between py-4 px-5 bg-black rounded-2xl shadow-lg">
          <span className="text-slate-300 font-semibold">Total Fare</span>
          <span className="text-3xl font-bold text-white">${ride.fare.toFixed(2)}</span>
        </div>
      </div>
    </div>
  );
}
