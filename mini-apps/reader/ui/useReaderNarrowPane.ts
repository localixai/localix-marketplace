import { useEffect, useState, type RefObject } from 'react'

import type { ReaderChapter, ReaderDocument } from '../shared/contracts'

/** True while the pane is too narrow to keep the book panel docked beside the page. The
 *  workspace element only exists once a chapter renders, so the observer re-binds on both. */
export function useReaderNarrowPane(
  workspaceRef: RefObject<HTMLDivElement | null>,
  chapter: ReaderChapter | null,
  document: ReaderDocument | null,
): boolean {
  const [narrowPane, setNarrowPane] = useState(false)
  useEffect(() => {
    const root = workspaceRef.current
    if (!root) return
    const sync = () => setNarrowPane(root.clientWidth <= 704)
    const observer = new ResizeObserver(sync)
    observer.observe(root)
    sync()
    return () => observer.disconnect()
  }, [chapter, document, workspaceRef])
  return narrowPane
}
