'use client'

import { useEffect, useState } from 'react'

interface Props {
  code: string
}

export default function QRDisplay({ code }: Props) {
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [joinUrl, setJoinUrl] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setJoinUrl(`${window.location.origin}/s/${code}`)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [code])

  useEffect(() => {
    if (!joinUrl) return
    import('qrcode').then((QRCode) => {
      QRCode.toDataURL(joinUrl, {
        width: 256,
        margin: 2,
        color: { dark: '#ffffff', light: '#090910' },
      }).then(setQrDataUrl)
    })
  }, [joinUrl])

  return (
    <div className="flex flex-col items-center gap-3">
      {qrDataUrl ? (
        <img src={qrDataUrl} alt="QR join" className="w-45 h-45 rounded-xl" width={180} height={180} />
      ) : (
        <div className="w-45 h-45 rounded-xl glass animate-pulse" />
      )}
      <div className="text-center">
        <p className="text-3xl font-bold font-mono tracking-widest gradient-text">{code}</p>
        <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
          {joinUrl || `…/s/${code}`}
        </p>
      </div>
    </div>
  )
}
