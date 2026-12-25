import { useState } from 'react'
import { price } from '../utils/number'

const W = 800
const H = 280

export const PriceChart = ({ points, label }) => {
  const [hover, setHover] = useState(null)
  const prices = points.map((p) => p.price)
  const low = Math.min(...prices)
  const high = Math.max(...prices)
  const x = (i) => (i / (points.length - 1)) * W
  const y = (value) => (high === low ? H / 2 : 12 + (1 - (value - low) / (high - low)) * (H - 24))
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.price).toFixed(1)}`).join('')
  const color = prices.at(-1) >= prices[0] ? 'var(--up)' : 'var(--down)'
  const active = points[hover]

  const move = (event) => {
    const box = event.currentTarget.getBoundingClientRect()
    const ratio = (event.clientX - box.left) / box.width
    setHover(Math.max(0, Math.min(points.length - 1, Math.round(ratio * (points.length - 1)))))
  }

  return (
    <figure>
      <figcaption className="muted flex min-h-6 justify-between gap-4 text-sm tabular-nums">
        {active
          ? <><span>{new Date(active.time).toLocaleString()}</span><span>{price(active.price)}</span></>
          : <><span>Low {price(low)}</span><span>High {price(high)}</span></>}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="mt-2 h-56 w-full touch-pan-y sm:h-72" role="img"
        aria-label={`${label} price from ${price(prices[0])} to ${price(prices.at(-1))}`} onPointerMove={move} onPointerLeave={() => setHover(null)}>
        {[0.25, 0.5, 0.75].map((g) => <path key={g} d={`M0 ${H * g}H${W}`} stroke="var(--line)" vectorEffect="non-scaling-stroke" />)}
        <path d={line} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        {active && <path d={`M${x(hover)} 0V${H}`} stroke="var(--muted)" vectorEffect="non-scaling-stroke" strokeDasharray="4 4" />}
      </svg>
      <p className="muted mt-1 flex justify-between text-sm">
        <span>{new Date(points[0].time).toLocaleDateString()}</span>
        <span>{new Date(points.at(-1).time).toLocaleDateString()}</span>
      </p>
    </figure>
  )
}
