const PATHS = {
  tip: 'M4 12h13M12 6l6 6-6 6',
  buy: 'M7 4v15M3.5 15.5 7 19l3.5-3.5M17 20V5M13.5 8.5 17 5l3.5 3.5',
  about: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5.5M12 7.5v.01',
  token: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v10M9 9.5h4.5a2 2 0 0 1 0 4H10',
  markets: 'M4 19V5M4 19h16M8 15l3.5-4 3 2.5L20 7',
}

export const Icon = ({ name }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
)

export const Mark = () => <img src="/icon.svg" alt="" className="h-8 w-8" />
