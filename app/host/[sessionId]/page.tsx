import { redirect, notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import HostClient from './HostClient'

export default async function HostPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: session } = await supabase
    .from('sessions')
    .select('*')
    .eq('id', sessionId)
    .eq('host_id', user.id)
    .single()

  if (!session) notFound()

  const { data: slides } = await supabase
    .from('slides')
    .select('*')
    .eq('session_id', sessionId)
    .order('slide_index')

  const { data: polls } = await supabase
    .from('polls')
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at')

  return (
    <HostClient
      session={session}
      slides={slides ?? []}
      initialPolls={polls ?? []}
    />
  )
}
