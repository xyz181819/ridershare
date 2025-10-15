import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { Car } from 'lucide-react';

interface DriverSetupProps {
  onSetupComplete: () => void;
}

export default function DriverSetup({ onSetupComplete }: DriverSetupProps) {
  const { profile } = useAuth();
  const [vehicleType, setVehicleType] = useState('sedan');
  const [vehicleModel, setVehicleModel] = useState('');
  const [licensePlate, setLicensePlate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (!profile?.id) throw new Error('User not authenticated');

      const defaultLat = 40.7128 + (Math.random() - 0.5) * 0.1;
      const defaultLng = -74.006 + (Math.random() - 0.5) * 0.1;

      const { error: insertError } = await supabase.from('drivers').insert({
        id: profile.id,
        vehicle_type: vehicleType,
        vehicle_model: vehicleModel,
        license_plate: licensePlate,
        rating: 5.0,
        total_rides: 0,
        is_available: true,
        current_lat: defaultLat,
        current_lng: defaultLng,
      });

      if (insertError) throw insertError;
      onSetupComplete();
    } catch (err: any) {
      setError(err.message || 'Failed to setup driver profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-900 via-green-800 to-green-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">
        <div className="flex items-center justify-center mb-6">
          <Car className="w-12 h-12 text-green-600" />
        </div>
        <h1 className="text-3xl font-bold text-center text-slate-900 mb-2">
          Complete Your Driver Profile
        </h1>
        <p className="text-center text-slate-600 mb-8">
          Add your vehicle information to start accepting rides
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-slate-700 font-semibold mb-2">Vehicle Type</label>
            <select
              value={vehicleType}
              onChange={(e) => setVehicleType(e.target.value)}
              required
              className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-600"
            >
              <option value="sedan">Sedan</option>
              <option value="suv">SUV</option>
              <option value="van">Van</option>
              <option value="luxury">Luxury</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-2">Vehicle Model</label>
            <input
              type="text"
              value={vehicleModel}
              onChange={(e) => setVehicleModel(e.target.value)}
              placeholder="e.g., Toyota Camry 2022"
              required
              className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-600"
            />
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-2">License Plate</label>
            <input
              type="text"
              value={licensePlate}
              onChange={(e) => setLicensePlate(e.target.value.toUpperCase())}
              placeholder="e.g., ABC 1234"
              required
              className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-600"
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-green-600 text-white py-3 rounded-lg font-semibold hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Setting up...' : 'Complete Setup'}
          </button>
        </form>
      </div>
    </div>
  );
}
