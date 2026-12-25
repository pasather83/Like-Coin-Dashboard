const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 })

export const count = (n) => (Number.isFinite(n) ? compact.format(n) : '–')
export const usd = (n) => (Number.isFinite(n) ? `$${compact.format(n)}` : '–')
export const price = (n) => {
  if (!Number.isFinite(n)) return '–'
  if (n >= 1) return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  return `$${n.toLocaleString('en-US', { maximumSignificantDigits: 4, maximumFractionDigits: 12 })}`
}
export const percent = (n) => (Number.isFinite(n) ? `${n > 0 ? '+' : ''}${n.toFixed(2)}%` : '–')
export const shorten = (address) => `${address.slice(0, 4)}…${address.slice(-4)}`
