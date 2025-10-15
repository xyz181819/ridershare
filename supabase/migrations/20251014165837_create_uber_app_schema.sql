/*
  # Uber-like App Database Schema

  ## Overview
  This migration creates a complete database schema for an Uber-like ride-sharing application
  with support for riders, drivers, rides, and real-time location tracking.

  ## New Tables

  ### 1. `profiles`
  User profiles for both riders and drivers
  - `id` (uuid, primary key) - Links to auth.users
  - `email` (text) - User email
  - `full_name` (text) - User's full name
  - `phone` (text) - Contact number
  - `user_type` (text) - Either 'rider' or 'driver'
  - `created_at` (timestamptz) - Account creation timestamp

  ### 2. `drivers`
  Extended information for drivers
  - `id` (uuid, primary key) - Links to profiles
  - `vehicle_type` (text) - Car type (sedan, suv, etc)
  - `vehicle_model` (text) - Vehicle model
  - `license_plate` (text) - License plate number
  - `rating` (numeric) - Driver rating (0-5)
  - `total_rides` (integer) - Total completed rides
  - `is_available` (boolean) - Current availability status
  - `current_lat` (numeric) - Current latitude
  - `current_lng` (numeric) - Current longitude
  - `created_at` (timestamptz)

  ### 3. `rides`
  Ride requests and history
  - `id` (uuid, primary key)
  - `rider_id` (uuid) - Links to profiles
  - `driver_id` (uuid) - Links to drivers (nullable until assigned)
  - `pickup_address` (text) - Pickup location address
  - `pickup_lat` (numeric) - Pickup latitude
  - `pickup_lng` (numeric) - Pickup longitude
  - `dropoff_address` (text) - Destination address
  - `dropoff_lat` (numeric) - Destination latitude
  - `dropoff_lng` (numeric) - Destination longitude
  - `status` (text) - pending, assigned, in_progress, completed, cancelled
  - `fare` (numeric) - Ride fare
  - `distance` (numeric) - Estimated distance in km
  - `requested_at` (timestamptz)
  - `started_at` (timestamptz)
  - `completed_at` (timestamptz)

  ### 4. `ride_locations`
  Real-time location tracking during rides
  - `id` (uuid, primary key)
  - `ride_id` (uuid) - Links to rides
  - `driver_id` (uuid) - Links to drivers
  - `lat` (numeric) - Current latitude
  - `lng` (numeric) - Current longitude
  - `timestamp` (timestamptz) - Location update time

  ## Security
  - Enable RLS on all tables
  - Riders can view/update their own profile and rides
  - Drivers can view/update their own profile, driver info, and assigned rides
  - Drivers can update their location
  - Public can view available drivers (for matching)
  - Ride locations viewable by rider and assigned driver only

  ## Indexes
  - Index on driver availability and location for efficient matching
  - Index on ride status for quick lookups
  - Index on rider_id and driver_id for ride history
*/

-- Create profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL,
  phone text NOT NULL,
  user_type text NOT NULL CHECK (user_type IN ('rider', 'driver')),
  created_at timestamptz DEFAULT now()
);

-- Create drivers table
CREATE TABLE IF NOT EXISTS drivers (
  id uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  vehicle_type text NOT NULL,
  vehicle_model text NOT NULL,
  license_plate text NOT NULL,
  rating numeric DEFAULT 5.0 CHECK (rating >= 0 AND rating <= 5),
  total_rides integer DEFAULT 0,
  is_available boolean DEFAULT true,
  current_lat numeric,
  current_lng numeric,
  created_at timestamptz DEFAULT now()
);

-- Create rides table
CREATE TABLE IF NOT EXISTS rides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rider_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  driver_id uuid REFERENCES drivers(id) ON DELETE SET NULL,
  pickup_address text NOT NULL,
  pickup_lat numeric NOT NULL,
  pickup_lng numeric NOT NULL,
  dropoff_address text NOT NULL,
  dropoff_lat numeric NOT NULL,
  dropoff_lng numeric NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'assigned', 'in_progress', 'completed', 'cancelled')),
  fare numeric DEFAULT 0,
  distance numeric DEFAULT 0,
  requested_at timestamptz DEFAULT now(),
  started_at timestamptz,
  completed_at timestamptz
);

-- Create ride_locations table for real-time tracking
CREATE TABLE IF NOT EXISTS ride_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id uuid NOT NULL REFERENCES rides(id) ON DELETE CASCADE,
  driver_id uuid NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
  lat numeric NOT NULL,
  lng numeric NOT NULL,
  timestamp timestamptz DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_drivers_available ON drivers(is_available, current_lat, current_lng);
CREATE INDEX IF NOT EXISTS idx_rides_status ON rides(status);
CREATE INDEX IF NOT EXISTS idx_rides_rider ON rides(rider_id);
CREATE INDEX IF NOT EXISTS idx_rides_driver ON rides(driver_id);
CREATE INDEX IF NOT EXISTS idx_ride_locations_ride ON ride_locations(ride_id);

-- Enable Row Level Security
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE rides ENABLE ROW LEVEL SECURITY;
ALTER TABLE ride_locations ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Drivers policies
CREATE POLICY "Anyone can view available drivers"
  ON drivers FOR SELECT
  TO authenticated
  USING (is_available = true);

CREATE POLICY "Drivers can view own info"
  ON drivers FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Drivers can update own info"
  ON drivers FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Drivers can insert own info"
  ON drivers FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Rides policies
CREATE POLICY "Riders can view own rides"
  ON rides FOR SELECT
  TO authenticated
  USING (auth.uid() = rider_id);

CREATE POLICY "Drivers can view assigned rides"
  ON rides FOR SELECT
  TO authenticated
  USING (auth.uid() = driver_id);

CREATE POLICY "Riders can create rides"
  ON rides FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = rider_id);

CREATE POLICY "Riders can update own rides"
  ON rides FOR UPDATE
  TO authenticated
  USING (auth.uid() = rider_id)
  WITH CHECK (auth.uid() = rider_id);

CREATE POLICY "Drivers can update assigned rides"
  ON rides FOR UPDATE
  TO authenticated
  USING (auth.uid() = driver_id)
  WITH CHECK (auth.uid() = driver_id);

-- Ride locations policies
CREATE POLICY "Riders can view ride locations"
  ON ride_locations FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM rides
      WHERE rides.id = ride_locations.ride_id
      AND rides.rider_id = auth.uid()
    )
  );

CREATE POLICY "Drivers can view own ride locations"
  ON ride_locations FOR SELECT
  TO authenticated
  USING (auth.uid() = driver_id);

CREATE POLICY "Drivers can insert ride locations"
  ON ride_locations FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = driver_id);

CREATE POLICY "Drivers can update ride locations"
  ON ride_locations FOR UPDATE
  TO authenticated
  USING (auth.uid() = driver_id)
  WITH CHECK (auth.uid() = driver_id);