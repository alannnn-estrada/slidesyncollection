import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ slideId: string }> },
) {
  const { slideId } = await params
  const supabase = await createClient()

  const { data: { user }, error: authErr } = await supabase.auth.getUser()
  if (authErr || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json() as { notes?: string | null }

  // Verify host owns the session that contains this slide
  const { data: slide } = await supabase
    .from('slides').select('session_id').eq('id', slideId).single()
  if (!slide) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const { data: session } = await supabase
    .from('sessions').select('id')
    .eq('id', slide.session_id).eq('host_id', user.id).single()
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const notes = typeof body.notes === 'string' ? body.notes.slice(0, 4000) : null
  const { error } = await supabase.from('slides').update({ notes }).eq('id', slideId)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ ok: true })
}
