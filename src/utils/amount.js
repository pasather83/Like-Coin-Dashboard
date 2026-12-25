// Token amounts stay as BigInt so large balances never lose precision.
export const parseAmount = (text, decimals) => {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(text.trim())
  if (!match) throw new Error('Enter a valid amount.')
  const fraction = match[2] || ''
  if (fraction.length > decimals) throw new Error(`Use at most ${decimals} decimal places.`)
  const raw = BigInt(match[1] + fraction.padEnd(decimals, '0'))
  if (raw <= 0n) throw new Error('Enter an amount above zero.')
  return raw
}

export const formatAmount = (raw, decimals) => {
  const digits = (raw < 0n ? -raw : raw).toString().padStart(decimals + 1, '0')
  const split = digits.length - decimals
  const fraction = digits.slice(split).replace(/0+$/, '')
  const whole = BigInt(digits.slice(0, split)).toLocaleString('en-US')
  return `${raw < 0n ? '-' : ''}${whole}${fraction ? `.${fraction}` : ''}`
}
