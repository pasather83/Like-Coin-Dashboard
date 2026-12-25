import { useState } from 'react'

export const Thumb = () => {
  const [count, setCount] = useState(0)
  const [pops, setPops] = useState([])

  const like = () => {
    setCount((c) => c + 1)
    setPops((p) => [...p.slice(-11), { id: crypto.randomUUID(), x: `${25 + Math.random() * 45}%` }])
  }

  return (
    <div className="hidden content-center gap-2 rounded-2xl bg-(--yellow) p-5 text-center text-[#0b0d12] lg:grid">
      <button className="thumb" onClick={like} aria-label="Press the thumb">
        <svg viewBox="0 0 240 240" aria-hidden="true">
          <rect x="28" y="108" width="52" height="114" rx="20" fill="#2b3fff" />
          <path
            d="M88 122c0-10 4-18 10-26l27-38c4-6 5-13 5-21 0-14 9-23 21-23 18 0 27 16 27 36 0 13-3 24-7 34h27c17 0 28 14 24 30l-17 72c-4 18-17 30-36 30h-45c-21 0-36-14-36-34z"
            fill="#0b0d12"
          />
        </svg>
        {pops.map((p) => (
          <span key={p.id} className="pop" style={{ '--x': p.x }} onAnimationEnd={() => setPops((all) => all.filter((o) => o.id !== p.id))}>
            +1
          </span>
        ))}
      </button>
      <p className="min-h-12 font-medium" aria-live="polite">
        {count === 0 ? 'Go on, press it.' : count < 5 ? 'Nice. That one was free.' : `${count} free ones. Now send a real tip.`}
      </p>
    </div>
  )
}
