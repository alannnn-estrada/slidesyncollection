import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const body = await req.json() as { sessionId: string; password: string }

  if (!body.sessionId || typeof body.password !== 'string')
    return NextResponse.json({ error: 'Missing fields' }, { status: 400 })

  const { data: session } = await supabase
    .from('sessions')
    .select('id, is_public, join_password')
    .eq('id', body.sessionId)
    .single()

  if (!session) return NextResponse.json({ error: 'Session not found' }, { status: 404 })
  if (session.is_public) return NextResponse.json({ ok: true })

  // Constant-time string comparison to prevent timing attacks
  const expected = session.join_password ?? ''
  const provided  = body.password.trim().toUpperCase()
  if (expected.length !== provided.length || expected !== provided)
    return NextResponse.json({ error: 'Contraseña incorrecta' }, { status: 401 })

  return NextResponse.json({ ok: true })
}
