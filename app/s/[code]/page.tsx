import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import GuestClient from './GuestClient'

export default async function GuestPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const supabase = await createClient()

  const { data: session } = await supabase
    .from('sessions')
    .select('*')
    .eq('code', code.toUpperCase())
    .single()

  if (!session) notFound()

  const { data: slides } = await supabase
    .from('slides')
    .select('*')
    .eq('session_id', session.id)
    .order('slide_index')

  return <GuestClient session={session} slides={slides ?? []} />
}
