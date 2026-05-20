import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { session_id, question, options, slide_index } = await req.json()
  if (!session_id || !question || !options?.length)
    return NextResponse.json({ error: 'Missing fields' }, { status: 400 })

  // Verify host owns session
  const { data: session } = await supabase
    .from('sessions')
    .select('id')
    .eq('id', session_id)
    .eq('host_id', user.id)
    .single()

  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { data: poll, error } = await supabase
    .from('polls')
    .insert({ session_id, question, options, slide_index: slide_index ?? null })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ poll })
}
