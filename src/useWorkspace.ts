import { useEffect, useRef, useState } from 'react'
import type { Ticket } from '../shared/model'
import { api, errorText } from './api'
import { blank, filterTickets, headings, type Filters, type Folder } from './filters'

type Data = { tickets: Ticket[]; ai: boolean }
export type Workspace = ReturnType<typeof useWorkspace>

export function useWorkspace() {
  const [data, setData] = useState<Data>({ tickets: [], ai: false })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState(blank)
  const [selected, setSelected] = useState(0)
  const [hidden, setHidden] = useState(localStorage.getItem('hideDemo') === 'yes')
  const [notice, setNotice] = useState('')
  const generation = useRef(0)
  const items = data.tickets.filter((t) => !hidden || !t.sample)
  const list = filterTickets(items, filters)
  const current = list.find((t) => t.id === selected) ?? list[0]
  const sampleCount = data.tickets.filter((t) => t.sample).length

  function showExamples(show: boolean) {
    localStorage.setItem('hideDemo', show ? 'no' : 'yes')
    setHidden(!show)
  }
  function navigate(folder: Folder, owner = '') {
    setFilters({ ...blank, folder, owner })
    setSelected(0)
    history.pushState(null, '', '#' + folder)
  }
  function select(id: number, replace = false) {
    setSelected(id)
    const hash = id ? '#ticket/' + id : '#' + filters.folder
    if (hash === location.hash) return
    if (replace) history.replaceState(null, '', hash)
    else history.pushState(null, '', hash)
  }
  function update(change: Partial<Filters>) {
    setFilters({ ...filters, ...change })
    if (!change.sort) select(0, true)
  }
  function follow(tickets: Ticket[]) {
    const key = location.hash.slice(1)
    const id = Number(/^ticket\/(\d+)$/.exec(key)?.[1])
    const found = tickets.find((t) => t.id === id)
    if (found?.sample) showExamples(true)
    if (id && !found) setNotice('Request not found.')
    const fallback = Object.hasOwn(headings, key) ? (key as Folder) : 'board'
    setFilters({ ...blank, folder: found?.decision ? 'library' : fallback })
    setSelected(found?.id || 0)
  }
  async function refresh(initial = false) {
    const seq = ++generation.current
    try {
      setError('')
      const response = await api<Data>('tickets')
      if (seq !== generation.current) return
      setData(response)
      if (initial) follow(response.tickets)
      else setNotice('Requests refreshed.')
    } catch (e) {
      if (seq === generation.current) setError(errorText(e))
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    void refresh(true)
  }, [])
  useEffect(() => {
    const sync = () => follow(data.tickets)
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [data.tickets])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 2700)
    return () => clearTimeout(timer)
  }, [notice])

  function saved(ticket: Ticket) {
    generation.current++
    setData((prev) => ({
      ...prev,
      tickets: [ticket, ...prev.tickets.filter((t) => t.id !== ticket.id)],
    }))
    setFilters({ ...blank, folder: ticket.decision ? 'library' : 'board' })
    select(ticket.id)
    setNotice(ticket.decision ? 'Decision saved.' : 'Request saved.')
    setError('')
  }

  async function clearSamples() {
    await api('samples', 'DELETE')
    generation.current++
    setData((prev) => ({ ...prev, tickets: prev.tickets.filter((t) => !t.sample) }))
    navigate('board')
    setNotice('Samples deleted.')
  }

  return {
    items,
    list,
    filters,
    current,
    selected,
    notice,
    hidden,
    sampleCount,
    loading,
    error,
    ai: data.ai,
    navigate,
    select,
    update,
    refresh,
    saved,
    clearSamples,
    showExamples,
  }
}
