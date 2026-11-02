import { useEffect, useState } from 'react'

export const listPageSize = 16

export function usePage(key: string) {
  const [page, setPage] = useState(0)
  useEffect(() => {
    setPage(0)
  }, [key])
  return [page, setPage] as const
}

export function pageOf<T>(items: T[], page: number) {
  const pages = Math.max(1, Math.ceil(items.length / listPageSize))
  const safe = Math.min(Math.max(0, page), pages - 1)
  const start = safe * listPageSize
  return items.slice(start, start + listPageSize)
}

export function PageBar({ page, total, onPage }: { page: number; total: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / listPageSize))
  if (total <= listPageSize) return null
  const safe = Math.min(Math.max(0, page), pages - 1)
  const start = safe * listPageSize + 1
  const end = Math.min(total, start + listPageSize - 1)
  return (
    <div className="list-pager">
      <button type="button" className="btn-line" disabled={safe <= 0} onClick={() => onPage(safe - 1)}>
        Previous
      </button>
      <span>
        {start}–{end} of {total}
      </span>
      <button type="button" className="btn-line" disabled={safe >= pages - 1} onClick={() => onPage(safe + 1)}>
        Next
      </button>
    </div>
  )
}
