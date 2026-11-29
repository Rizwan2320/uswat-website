'use client'

import { useEffect, useState, type ReactNode } from 'react'

/* Hides the banner at its "hide after" time without a reload. The first render matches the server (visible), so there is no
   hydration mismatch; the effect then hides it at once if the time has already passed, or when it arrives. Pages are
   cached, so without this an expired banner could stay up until the next refresh of the page. */
export default function BannerExpiry({ until, children }: { until?: string; children: ReactNode }) {
  const [gone, setGone] = useState(false)
  useEffect(() => {
    if (!until) return
    // setTimeout cannot wait longer than about 24 days, so a later end time is checked again when that wait is over.
    // The first check runs at once (in a timer, not in the effect body) so an already-expired banner goes away on load.
    let timer: ReturnType<typeof setTimeout>
    const check = () => {
      const left = Date.parse(until) - Date.now()
      if (left <= 0) setGone(true)
      else timer = setTimeout(check, Math.min(left, 2_000_000_000))
    }
    timer = setTimeout(check, 0)
    return () => clearTimeout(timer)
  }, [until])
  return gone ? null : <>{children}</>
}
