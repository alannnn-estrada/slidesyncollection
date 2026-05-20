import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/** Heartbeat — guest POKEs this every 60 s to keep last_seen fresh */
export async function PATCH(
  _req: NextRequest,
  { params }: { params: Promise<{ guestId: string }> },
) {
  const { guestId } = await params
  const supabase = await createClient()

  const { error } = await supabase
    .from('guests')
    .update({ last_seen: new Date().toISOString() })
    .eq('id', guestId)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
