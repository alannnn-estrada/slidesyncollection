'use client'

interface Props {
  label?: string
  size?: 'sm' | 'md' | 'lg'
}

export default function CatLoader({ label = 'Cargando…', size = 'md' }: Props) {
  const emojiSize = size === 'sm' ? 28 : size === 'lg' ? 56 : 40
  const labelSize = size === 'sm' ? 12 : size === 'lg' ? 16 : 14

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
      <span
        className="cat-bounce-anim"
        style={{ fontSize: emojiSize, lineHeight: 1 }}
        role="img"
        aria-label="Cargando"
      >
        🐱
      </span>
      {label && (
        <p style={{ fontSize: labelSize, color: 'var(--text-2)', margin: 0 }}>{label}</p>
      )}
    </div>
  )
}
