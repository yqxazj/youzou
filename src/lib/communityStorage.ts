import type { PlannedRoute, SharedRoute } from '../types'

const KEY = 'youzou_shared_routes_v1'

function loadAll(): SharedRoute[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const arr = JSON.parse(raw) as SharedRoute[]
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

function saveAll(list: SharedRoute[]) {
  localStorage.setItem(KEY, JSON.stringify(list))
}

export function listSharedRoutes(): SharedRoute[] {
  return loadAll().sort((a, b) => b.likes - a.likes || b.createdAt.localeCompare(a.createdAt))
}

export function shareRoute(author: string, title: string, snapshot: PlannedRoute): SharedRoute {
  const list = loadAll()
  const id = `share-${Date.now()}`
  const item: SharedRoute = {
    id,
    title: title.trim() || snapshot.title,
    author: author.trim() || '匿名旅人',
    createdAt: new Date().toISOString(),
    likes: 0,
    ratingSum: 0,
    ratingCount: 0,
    featured: false,
    snapshot,
  }
  list.unshift(item)
  saveAll(list)
  return item
}

export function likeRoute(id: string): SharedRoute | null {
  const list = loadAll()
  const idx = list.findIndex((x) => x.id === id)
  if (idx < 0) return null
  list[idx] = { ...list[idx], likes: list[idx].likes + 1 }
  if (list[idx].likes >= 12 && !list[idx].featured) {
    list[idx] = { ...list[idx], featured: true }
  }
  saveAll(list)
  return list[idx]
}

export function rateRoute(id: string, stars: 1 | 2 | 3 | 4 | 5): SharedRoute | null {
  const list = loadAll()
  const idx = list.findIndex((x) => x.id === id)
  if (idx < 0) return null
  const cur = list[idx]
  list[idx] = {
    ...cur,
    ratingSum: cur.ratingSum + stars,
    ratingCount: cur.ratingCount + 1,
  }
  saveAll(list)
  return list[idx]
}
