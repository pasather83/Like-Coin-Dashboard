import { explorerUrl } from '../config'

export const TxLink = ({ signature, children }) => (
  <a href={explorerUrl('tx', signature)} target="_blank" rel="noreferrer">{children}</a>
)
