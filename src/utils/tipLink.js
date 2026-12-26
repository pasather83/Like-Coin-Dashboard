import { cleanText, parseRecipient } from '../services/token'

export const NAME_LIMIT = 30

export const makeTipLink = (address, amount, name) => {
  const url = new URL(window.location.origin)
  url.searchParams.set('to', address)
  if (amount) url.searchParams.set('amount', amount)
  if (name) url.searchParams.set('name', name)
  return url.toString()
}

// Anyone can craft a link, so only a valid wallet address is accepted from it.
export const readTipLink = (search) => {
  const params = new URLSearchParams(search)
  if (!params.has('to')) return { to: '', amount: '', name: '', invalid: false }
  try {
    const to = parseRecipient(params.get('to')).toBase58()
    const amount = /^\d{1,12}(\.\d{1,9})?$/.test(params.get('amount') || '') ? params.get('amount') : ''
    return { to, amount, name: cleanText(params.get('name') || '', NAME_LIMIT), invalid: false }
  } catch {
    return { to: '', amount: '', name: '', invalid: true }
  }
}
