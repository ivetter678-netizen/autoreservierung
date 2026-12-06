import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function POST(req: Request) {
  const { name, license_plate, parking_spot, color, created_by } = await req.json();
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('vehicles')
    .insert({ name, license_plate, parking_spot, color, created_by })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json(data);
}

export async function PUT(req: Request) {
  const { id, name, license_plate, parking_spot, color } = await req.json();
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('vehicles')
    .update({ name, license_plate, parking_spot, color })
    .eq('id', id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json(data);
}

export async function DELETE(req: Request) {
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'ID fehlt' }, { status: 400 });
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('vehicles').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
