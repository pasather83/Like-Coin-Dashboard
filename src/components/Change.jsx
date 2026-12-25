import { percent } from '../utils/number'

export const Change = ({ value }) => (
  <span className={value > 0 ? 'text-(--up)' : value < 0 ? 'text-(--down)' : 'muted'}>{percent(value)}</span>
)
