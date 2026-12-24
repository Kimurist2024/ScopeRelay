import { useEffect } from 'react'
import type { Workspace } from './useWorkspace'
import type { Overlay } from './Sidebar'

export function useShortcuts(board: Workspace, open: (name: Overlay) => void, dismiss: () => void) {
  useEffect(() => {
    function keydown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || document.querySelector('dialog[open]'))
        return
      if (e.target instanceof HTMLElement && e.target.matches('input,textarea,select,[contenteditable]'))
        return
      const key = e.key.toLowerCase()
      if (key === 'escape') return dismiss()
      if (key === 'n') return open('create')
      if (key === '?') return open('help')
      if (key === '/') {
        e.preventDefault()
        dismiss()
        board.select(0, true)
        requestAnimationFrame(() => document.getElementById('search')?.focus())
        return
      }
      if (key !== 'j' && key !== 'k') return
      const index = board.list.indexOf(board.current)
      const next = board.list[index + (key === 'j' ? 1 : -1)]
      if (next) board.select(next.id, true)
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [board, open, dismiss])
}
