'use client'

import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function LogoutButton() {
  const router = useRouter()

  async function logout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/')
    router.refresh()
  }

  return (
    <button
      onClick={logout}
      className="px-3 py-2 rounded-xl text-sm glass"
      style={{ color: 'var(--muted)' }}
    >
      Salir
    </button>
  )
}
