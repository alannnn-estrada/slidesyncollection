import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import ProjectorClient from './ProjectorClient'

export default async function ProjectorPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params
  const supabase = await createClient()

  const { data: session } = await supabase
    .from('sessions')
    .select('*')
    .eq('id', sessionId)
    .single()

  if (!session) notFound()

  const { data: slides } = await supabase
    .from('slides')
    .select('*')
    .eq('session_id', sessionId)
    .order('slide_index')

  return <ProjectorClient session={session} slides={slides ?? []} />
}
