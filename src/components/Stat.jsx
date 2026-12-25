export const Stat = ({ label, children }) => (
  <div className="min-w-0">
    <dt className="muted text-sm">{label}</dt>
    <dd className="mt-0.5 font-semibold tabular-nums">{children}</dd>
  </div>
)
