import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const body = await req.json()
  const { session_id, fingerprint, nickname } = body

  if (!session_id || !fingerprint)
    return NextResponse.json({ error: 'Missing fields' }, { status: 400 })

  // Verify session exists
  const { data: session } = await supabase
    .from('sessions')
    .select('id')
    .eq('id', session_id)
    .single()

  if (!session) return NextResponse.json({ error: 'Session not found' }, { status: 404 })

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? null

  // Upsert by (session_id, fingerprint) — returns existing or new row
  const { data: guest, error } = await supabase
    .from('guests')
    .upsert(
      { session_id, fingerprint, ip, nickname: nickname ?? null },
      { onConflict: 'session_id,fingerprint', ignoreDuplicates: false }
    )
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Update last_seen
  await supabase.from('guests').update({ last_seen: new Date().toISOString() }).eq('id', guest.id)

  return NextResponse.json({ guest })
}
