import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest, { params }: { params: Promise<{ pollId: string }> }) {
  const { pollId } = await params
  const supabase = await createClient()

  let body: unknown
  try { body = await req.json() } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const { guest_id, option_id } = body as { guest_id?: string; option_id?: string }
  if (!guest_id || !option_id || typeof guest_id !== 'string' || typeof option_id !== 'string')
    return NextResponse.json({ error: 'Missing fields' }, { status: 400 })

  // Fetch poll + its session_id in one query
  const { data: poll } = await supabase
    .from('polls')
    .select('is_active, options, session_id')
    .eq('id', pollId)
    .single()

  if (!poll) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (!poll.is_active) return NextResponse.json({ error: 'Poll not active' }, { status: 400 })

  // Security: verify guest_id actually belongs to this poll's session
  const { data: guestCheck } = await supabase
    .from('guests')
    .select('id')
    .eq('id', guest_id)
    .eq('session_id', poll.session_id)
    .single()

  if (!guestCheck) return NextResponse.json({ error: 'Guest not in session' }, { status: 403 })

  const validOption = (poll.options as { id: string }[]).some((o) => o.id === option_id)
  if (!validOption) return NextResponse.json({ error: 'Invalid option' }, { status: 400 })

  const { data: vote, error } = await supabase
    .from('poll_votes')
    .insert({ poll_id: pollId, guest_id, option_id })
    .select()
    .single()

  if (error) {
    if (error.code === '23505') return NextResponse.json({ error: 'Already voted' }, { status: 409 })
    return NextResponse.json({ error: 'Failed to record vote' }, { status: 500 })
  }

  return NextResponse.json({ vote })
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ pollId: string }> }) {
  const { pollId } = await params
  const supabase = await createClient()

  const { data: votes, error } = await supabase
    .from('poll_votes')
    .select('option_id')
    .eq('poll_id', pollId)

  if (error) return NextResponse.json({ error: 'Failed to fetch results' }, { status: 500 })

  const counts: Record<string, number> = {}
  for (const v of votes ?? []) {
    counts[v.option_id] = (counts[v.option_id] ?? 0) + 1
  }
  return NextResponse.json({ counts, total: votes?.length ?? 0 })
}
