import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { isStandaloneHtmlDocument, isRevealPresentation, injectRevealBridge } from '@/lib/presentation'

function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const arr = new Uint8Array(6)
  crypto.getRandomValues(arr)
  let code = ''
  for (const byte of arr) code += chars[byte % chars.length]
  return code
}

function generatePassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const arr = new Uint8Array(8)
  crypto.getRandomValues(arr)
  return Array.from(arr, b => chars[b % chars.length]).join('')
}

function isRevealJS(html: string): boolean {
  return isRevealPresentation(html)
}

function parseSlides(html: string): { contents: string[]; isReveal: boolean } {
  if (isRevealJS(html)) {
    return { contents: [injectRevealBridge(html)], isReveal: true }
  }

  if (isStandaloneHtmlDocument(html)) {
    return { contents: [html], isReveal: false }
  }

  const byDelim = html.split(/<!--\s*slide\s*-->/i).map((s) => s.trim()).filter(Boolean)
  if (byDelim.length > 1) return { contents: byDelim, isReveal: false }
  const sectionMatch = html.match(/<section[^>]*>[\s\S]*?<\/section>/gi)
  if (sectionMatch && sectionMatch.length > 1) {
    const contents = sectionMatch
      .map((s) => s.replace(/^<section[^>]*>|<\/section>$/gi, '').trim())
      .filter(Boolean)
    return { contents, isReveal: false }
  }
  return { contents: [html], isReveal: false }
}

function countRevealSlides(html: string): number {
  // Count only direct-child <section> elements inside .slides (horizontal slides).
  // Counting ALL <section> tags overcounts when vertical slides are nested.
  const slidesBlock = html.match(/<div[^>]+class="[^"]*\bslides\b[^"]*"[^>]*>([\s\S]*)/i)
  if (slidesBlock) {
    let depth = 0, count = 0, i = 0
    const inner = slidesBlock[1]
    while (i < inner.length) {
      if (/^<section[\s>]/i.test(inner.slice(i))) {
        if (depth === 0) count++
        depth++
        i += 8
      } else if (/^<\/section>/i.test(inner.slice(i))) {
        depth = Math.max(0, depth - 1)
        i += 10
      } else if (/^<\/div>/i.test(inner.slice(i)) && depth === 0) {
        break  // exited .slides div
      } else {
        i++
      }
    }
    if (count > 0) return count
  }
  // Fallback: count all top-level sections (works for simple presentations)
  const all = html.match(/<section\b/gi)
  return all ? all.length : 1
}

function sanitizeTitle(title: string): string {
  return title.trim().slice(0, 200)
}

const MAX_FILE_SIZE = 5 * 1024 * 1024

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const formData = await req.formData()
  const rawTitle = formData.get('title')
  const file = formData.get('file')
  const isPublicRaw = formData.get('is_public')

  if (typeof rawTitle !== 'string' || !rawTitle.trim())
    return NextResponse.json({ error: 'Title required' }, { status: 400 })
  if (!(file instanceof File))
    return NextResponse.json({ error: 'HTML file required' }, { status: 400 })
  if (file.size > MAX_FILE_SIZE)
    return NextResponse.json({ error: 'File too large (max 5 MB)' }, { status: 413 })

  const title = sanitizeTitle(rawTitle)
  const isPublic = isPublicRaw !== 'false'   // default public
  const joinPassword = isPublic ? null : generatePassword()

  const html = await file.text()
  const { contents, isReveal } = parseSlides(html)
  const totalSlides = isReveal ? countRevealSlides(html) : contents.length

  let code = generateCode()
  for (let i = 0; i < 10; i++) {
    const { data } = await supabase.from('sessions').select('id').eq('code', code).maybeSingle()
    if (!data) break
    code = generateCode()
  }

  const { data: session, error: sessionError } = await supabase
    .from('sessions')
    .insert({ host_id: user.id, title, code, total_slides: totalSlides, is_public: isPublic, join_password: joinPassword })
    .select()
    .single()

  if (sessionError) return NextResponse.json({ error: 'Failed to create session' }, { status: 500 })

  const slideRows = contents.map((content, slide_index) => ({ session_id: session.id, slide_index, content }))
  const { error: slidesError } = await supabase.from('slides').insert(slideRows)
  if (slidesError) return NextResponse.json({ error: 'Failed to save slides' }, { status: 500 })

  return NextResponse.json({ session })
}

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data, error } = await supabase
    .from('sessions')
    .select('*')
    .eq('host_id', user.id)
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: 'Failed to fetch sessions' }, { status: 500 })
  return NextResponse.json({ sessions: data })
}
