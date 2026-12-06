import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET() {
  const supabase = getSupabaseAdmin();
  const [usersRes, vehiclesRes, reservationsRes] = await Promise.all([
    supabase.from('users').select('id, name, role, pin, color').order('created_at', { ascending: true }),
    supabase.from('vehicles').select('*').order('created_at', { ascending: true }),
    supabase.from('reservations').select('*').order('start_time', { ascending: true }),
  ]);

  if (usersRes.error || vehiclesRes.error || reservationsRes.error) {
    return NextResponse.json({ error: 'Datenbankfehler beim Laden' }, { status: 500 });
  }

  return NextResponse.json({
    users: usersRes.data,
    vehicles: vehiclesRes.data,
    reservations: reservationsRes.data,
  });
}
