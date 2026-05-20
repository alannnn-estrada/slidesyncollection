import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ pollId: string }> },
) {
  const { pollId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Verify host owns the poll's session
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

  // ON DELETE CASCADE takes care of poll_votes
  const { error } = await supabase.from('polls').delete().eq('id', pollId)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ ok: true })
}
