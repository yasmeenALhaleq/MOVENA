import { useEffect, useState } from 'react'

/** Minimal hash router — keeps the app a single Vite page (works in Figma Make previews
 *  and on any static host without rewrites). */
export type Route = { path: string[]; query: URLSearchParams }

const parse = (): Route => {
  const h = location.hash.replace(/^#/, '') || '/'
  const [p, q] = h.split('?')
  return { path: p.split('/').filter(Boolean), query: new URLSearchParams(q ?? '') }
}

export function useRoute() {
  const [r, setR] = useState<Route>(parse)
  useEffect(() => {
    const on = () => {
      setR(parse())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return r
}

export const go = (to: string) => {
  location.hash = to
}

export const href = (to: string) => `#${to}`
