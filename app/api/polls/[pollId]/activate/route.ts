import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest, { params }: { params: Promise<{ pollId: string }> }) {
  const { pollId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { active } = await req.json()

  // Verify host owns the session this poll belongs to
  const { data: poll } = await supabase
    .from('polls')
    .select('session_id')
    .eq('id', pollId)
    .single()

  if (!poll) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const { data: session } = await supabase
    .from('sessions')
    .select('id')
    .eq('id', poll.session_id)
    .eq('host_id', user.id)
    .single()

  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  // Deactivate all other polls for this session first
  if (active) {
    await supabase
      .from('polls')
      .update({ is_active: false })
      .eq('session_id', poll.session_id)
  }

  const { data: updated, error } = await supabase
    .from('polls')
    .update({ is_active: active })
    .eq('id', pollId)
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ poll: updated })
}
