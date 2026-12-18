'use client'
// Small data-loading helpers. Pages fetch in the browser (static export), so
// "refresh after a change" means re-running the page's queries.
import { createContext, useCallback, useContext, useEffect, useState } from 'react'

const RefreshContext = createContext<{ key: number; refresh: () => void }>({ key: 0, refresh: () => {} })

export function RefreshProvider({ children }: { children: React.ReactNode }) {
  const [key, setKey] = useState(0)
  const refresh = useCallback(() => setKey(k => k + 1), [])
  return <RefreshContext.Provider value={{ key, refresh }}>{children}</RefreshContext.Provider>
}

/** Call after a write to re-run every page query (replaces router.refresh()). */
export function useRefresh() {
  return useContext(RefreshContext).refresh
}

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const { key } = useContext(RefreshContext)
  const [state, setState] = useState<{ data: T | null; error: unknown; loading: boolean }>({
    data: null, error: null, loading: true,
  })

  useEffect(() => {
    let cancelled = false
    fn().then(
      data => { if (!cancelled) setState({ data, error: null, loading: false }) },
      error => { if (!cancelled) setState({ data: null, error, loading: false }) },
    )
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, key])

  return state
}

export function Loading() {
  return <div className="p-8 text-center text-sm text-brand-mid">Loading…</div>
}

export function NotFound({ what }: { what: string }) {
  return <div className="p-8 text-center text-sm text-brand-mid">{what} not found.</div>
}
