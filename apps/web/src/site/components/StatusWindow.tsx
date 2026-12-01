'use client'

import { useEffect, useState, type ReactNode } from 'react'

/* Shows its children between `from` and `until` without a reload. The first render matches the server (`visible` is the
   server's decision), so there is no hydration mismatch; the browser then re-checks with its own clock at once and at each
   boundary. Pages are cached, so without this an ended or not-yet-started status could stay wrong until the next refresh. */
export default function StatusWindow({
  from,
  until,
  visible,
  children,
}: {
  from?: string
  until?: string
  visible: boolean
  children: ReactNode
}) {
  const [shown, setShown] = useState(visible)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    // setTimeout cannot wait longer than about 24 days, so a later boundary is checked again when that wait is over.
    // The first check runs in a timer (not in the effect body) so a wrong first render is corrected on load.
    const check = () => {
      const now = Date.now()
      const start = from ? Date.parse(from) : -Infinity
      const end = until ? Date.parse(until) : Infinity
      setShown(now >= start && now < end)
      const next = now < start ? start : end
      if (Number.isFinite(next) && next > now) timer = setTimeout(check, Math.min(next - now, 2_000_000_000))
    }
    timer = setTimeout(check, 0)
    return () => clearTimeout(timer)
  }, [from, until])
  return shown ? <>{children}</> : null
}
