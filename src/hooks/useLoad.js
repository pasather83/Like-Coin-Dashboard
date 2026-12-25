import { useCallback, useEffect, useState } from 'react'

// Runs a loader, optionally repeating while the page is visible. `load` must be stable (useCallback).
export const useLoad = (load, everyMs) => {
  const [state, setState] = useState({ data: null, error: false, from: null })
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  useEffect(() => {
    const controller = new AbortController()
    const run = () =>
      load(controller.signal)
        .then((data) => !controller.signal.aborted && setState({ data, error: false, from: load }))
        .catch((err) => {
          if (controller.signal.aborted) return
          console.error('Loading failed:', err)
          setState((s) => ({ data: s.from === load ? s.data : null, error: true, from: load }))
        })
    run()
    const timer = everyMs && setInterval(() => !document.hidden && run(), everyMs)
    return () => { controller.abort(); clearInterval(timer) }
  }, [load, everyMs, attempt])

  const current = state.from === load
  return { data: current ? state.data : null, error: current && state.error, retry }
}
