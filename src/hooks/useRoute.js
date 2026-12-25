import { useEffect, useState } from 'react'

const read = () => window.location.hash.replace(/^#\/?/, '') || 'tip'

export const useRoute = () => {
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const update = () => { setRoute(read()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  return route
}
