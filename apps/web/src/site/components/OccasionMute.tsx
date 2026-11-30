'use client'

import { useEffect } from 'react'

/* The muted look of a Quiet day is switched on by the server (a `data-occasion` attribute on the page body, see
   design/site.css). This removes it at the day's end time without a reload, so the page goes back to normal by itself. */
export default function OccasionMute({ until }: { until: number }) {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const check = () => {
      const left = until - Date.now()
      if (left <= 0) document.body.removeAttribute('data-occasion')
      else timer = setTimeout(check, Math.min(left, 2_000_000_000))
    }
    timer = setTimeout(check, 0)
    return () => clearTimeout(timer)
  }, [until])
  return null
}
