import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type UserType = 'rider' | 'driver';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  user_type: UserType;
  created_at: string;
}

export interface Driver {
  id: string;
  vehicle_type: string;
  vehicle_model: string;
  license_plate: string;
  rating: number;
  total_rides: number;
  is_available: boolean;
  current_lat: number | null;
  current_lng: number | null;
  created_at: string;
}

export interface Ride {
  id: string;
  rider_id: string;
  driver_id: string | null;
  pickup_address: string;
  pickup_lat: number;
  pickup_lng: number;
  dropoff_address: string;
  dropoff_lat: number;
  dropoff_lng: number;
  status: 'pending' | 'assigned' | 'in_progress' | 'completed' | 'cancelled';
  fare: number;
  distance: number;
  requested_at: string;
  started_at: string | null;
  completed_at: string | null;
}

export interface RideLocation {
  id: string;
  ride_id: string;
  driver_id: string;
  lat: number;
  lng: number;
  timestamp: string;
}
