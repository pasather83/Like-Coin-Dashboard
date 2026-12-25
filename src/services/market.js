// Public market data. Prices come from Jupiter, price history from GeckoTerminal.
export const MARKET_TOKENS = [
  'So11111111111111111111111111111111111111112', // SOL
  'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', // JUP
  'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', // BONK
  'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm', // WIF
  'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL', // JTO
  'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3', // PYTH
  'DriFtupJYLTosbwoN8koMbEYSx54aFAVLddWsbksjwg7', // DRIFT
]

const getJson = async (url, signal) => {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`Market data returned ${response.status}`)
  return response.json()
}

export const fetchTokens = async (mints, signal) => {
  const found = await getJson(`https://lite-api.jup.ag/tokens/v2/search?query=${mints.join(',')}`, signal)
  return mints.map((mint) => found.find((t) => t.id === mint)).filter(Boolean)
}

const GECKO = 'https://api.geckoterminal.com/api/v2/networks/solana'
export const RANGES = {
  '1D': 'minute?aggregate=15&limit=96',
  '7D': 'hour?aggregate=1&limit=168',
  '1M': 'hour?aggregate=4&limit=180',
}

// The busiest pool is often brand new, so prefer the oldest one that still sees real trading.
export const pickPool = (list) => {
  const volume = (p) => Number(p.attributes.volume_usd?.h24) || 0
  const busiest = Math.max(...list.map(volume))
  return list
    .filter((p) => volume(p) >= busiest * 0.05)
    .sort((a, b) => new Date(a.attributes.pool_created_at) - new Date(b.attributes.pool_created_at))[0]
}

const pools = new Map()
const histories = new Map() // GeckoTerminal allows few requests, so reuse a chart for five minutes
export const fetchHistory = async (mint, range, signal) => {
  const key = `${mint}:${range}`
  const saved = histories.get(key)
  if (saved && Date.now() - saved.at < 300_000) return saved.points
  if (!pools.has(mint)) {
    const { data } = await getJson(`${GECKO}/tokens/${mint}/pools?page=1`, signal)
    if (!data?.length) return []
    pools.set(mint, pickPool(data).attributes.address)
  }
  const { data } = await getJson(`${GECKO}/pools/${pools.get(mint)}/ohlcv/${RANGES[range]}&currency=usd&token=${mint}`, signal)
  const points = data.attributes.ohlcv_list
    .map(([time, , , , close]) => ({ time: time * 1000, price: close }))
    .sort((a, b) => a.time - b.time)
  histories.set(key, { at: Date.now(), points })
  return points
}
