import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

async function verifyUser(supabase: ReturnType<typeof getSupabaseAdmin>, userId: string, pin?: string) {
  const { data: user } = await supabase.from('users').select('id, pin').eq('id', userId).single();
  if (!user) return false;
  if (user.pin && user.pin !== (pin || '')) return false;
  return true;
}

async function hasConflict(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  vehicleId: string,
  startTime: string,
  endTime: string,
  excludeId?: string
) {
  let query = supabase
    .from('reservations')
    .select('id, start_time, end_time, users(name)')
    .eq('vehicle_id', vehicleId)
    .lt('start_time', endTime)
    .gt('end_time', startTime);

  if (excludeId) query = query.neq('id', excludeId);
  const { data } = await query;
  return data && data.length > 0 ? data[0] : null;
}

export async function POST(req: Request) {
  const body = await req.json();
  const { vehicle_id, user_id, pin, start_time, end_time, note } = body;
  const supabase = getSupabaseAdmin();

  if (!(await verifyUser(supabase, user_id, pin))) {
    return NextResponse.json({ error: 'Ungültige PIN oder Nutzer.' }, { status: 401 });
  }

  const conflict = await hasConflict(supabase, vehicle_id, start_time, end_time);
  if (conflict) {
    return NextResponse.json({ error: 'Zeitraum überschneidet sich mit einer bestehenden Buchung.' }, { status: 409 });
  }

  const { data, error } = await supabase
    .from('reservations')
    .insert({ vehicle_id, user_id, start_time, end_time, note: note || null })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json(data);
}

export async function PUT(req: Request) {
  const body = await req.json();
  const { id, vehicle_id, current_user_id, pin, start_time, end_time, note } = body;
  const supabase = getSupabaseAdmin();

  if (!(await verifyUser(supabase, current_user_id, pin))) {
    return NextResponse.json({ error: 'Ungültige PIN.' }, { status: 401 });
  }

  const { data: existing } = await supabase.from('reservations').select('user_id').eq('id', id).single();
  if (!existing || existing.user_id !== current_user_id) {
    return NextResponse.json({ error: 'Nur eigene Reservierungen dürfen bearbeitet werden.' }, { status: 403 });
  }

  const conflict = await hasConflict(supabase, vehicle_id, start_time, end_time, id);
  if (conflict) {
    return NextResponse.json({ error: 'Zeitraum überschneidet sich mit einer bestehenden Buchung.' }, { status: 409 });
  }

  const { data, error } = await supabase
    .from('reservations')
    .update({ vehicle_id, start_time, end_time, note: note || null })
    .eq('id', id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json(data);
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  const currentUserId = searchParams.get('user_id');
  const pin = searchParams.get('pin') || undefined;
  const supabase = getSupabaseAdmin();

  if (!id || !currentUserId || !(await verifyUser(supabase, currentUserId, pin))) {
    return NextResponse.json({ error: 'Nicht autorisiert.' }, { status: 401 });
  }

  const { data: existing } = await supabase.from('reservations').select('user_id').eq('id', id).single();
  if (!existing || existing.user_id !== currentUserId) {
    return NextResponse.json({ error: 'Nur eigene Reservierungen dürfen gelöscht werden.' }, { status: 403 });
  }

  const { error } = await supabase.from('reservations').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
