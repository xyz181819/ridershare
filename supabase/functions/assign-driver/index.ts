import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface AssignDriverRequest {
  ride_id: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { ride_id }: AssignDriverRequest = await req.json();

    if (!ride_id) {
      return new Response(
        JSON.stringify({ error: 'ride_id is required' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const { data: ride, error: rideError } = await supabase
      .from('rides')
      .select('*')
      .eq('id', ride_id)
      .single();

    if (rideError || !ride) {
      return new Response(
        JSON.stringify({ error: 'Ride not found' }),
        {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (ride.status !== 'pending') {
      return new Response(
        JSON.stringify({ error: 'Ride is not pending' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const { data: availableDrivers, error: driversError } = await supabase
      .from('drivers')
      .select('*')
      .eq('is_available', true)
      .not('current_lat', 'is', null)
      .not('current_lng', 'is', null);

    if (driversError || !availableDrivers || availableDrivers.length === 0) {
      return new Response(
        JSON.stringify({ error: 'No available drivers found' }),
        {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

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

    let closestDriver = availableDrivers[0];
    let minDistance = calculateDistance(
      ride.pickup_lat,
      ride.pickup_lng,
      closestDriver.current_lat,
      closestDriver.current_lng
    );

    for (const driver of availableDrivers.slice(1)) {
      const distance = calculateDistance(
        ride.pickup_lat,
        ride.pickup_lng,
        driver.current_lat,
        driver.current_lng
      );
      if (distance < minDistance) {
        minDistance = distance;
        closestDriver = driver;
      }
    }

    const { error: updateError } = await supabase
      .from('rides')
      .update({
        driver_id: closestDriver.id,
        status: 'assigned',
      })
      .eq('id', ride_id);

    if (updateError) {
      return new Response(
        JSON.stringify({ error: 'Failed to assign driver' }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        driver_id: closestDriver.id,
        distance: minDistance,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Error assigning driver:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});