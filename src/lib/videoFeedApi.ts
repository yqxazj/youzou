export interface TravelVideoPost {
  id: string
  title: string
  city: string
  spotIds: string[]
  foods: string[]
  tips: string[]
  comments: TravelVideoComment[]
  author: string
  likes: number
  videoTitle: string
  tags: string[]
  budget: 'economy' | 'comfort' | 'premium'
  crowd: 'friends' | 'couple' | 'family' | 'solo'
  viewerReaction?: 'like' | 'dislike' | null
  recommendationReasons?: string[]
  recommendationScore?: number
  recommendationBreakdown?: {
    popularity: number
    reactionBoost: number
    profileBoost: number
    exploreBoost: number
    seenPenalty: number
    finalScore: number
  }
}

export interface TravelVideoComment {
  id: string
  author: string
  content: string
  createdAt: string
  parentId: string | null
}

export interface FeedFilters {
  city?: string
  tag?: string
  budget?: string
  crowd?: string
  sessionId?: string
}

export interface FeedPreferenceProfile {
  cities: Record<string, number>
  tags: Record<string, number>
  budgets: Record<string, number>
  crowds: Record<string, number>
  sources: {
    cities: Record<string, string[]>
    tags: Record<string, string[]>
    budgets: Record<string, string[]>
    crowds: Record<string, string[]>
  }
  halfLifeDays: number
  exploreWeight: number
  dislikes: {
    cities: Record<string, number>
    tags: Record<string, number>
    budgets: Record<string, number>
    crowds: Record<string, number>
  }
}

export async function fetchTravelFeed(filters: FeedFilters = {}): Promise<TravelVideoPost[]> {
  const q = new URLSearchParams()
  if (filters.city) q.set('city', filters.city)
  if (filters.tag) q.set('tag', filters.tag)
  if (filters.budget) q.set('budget', filters.budget)
  if (filters.crowd) q.set('crowd', filters.crowd)
  if (filters.sessionId) q.set('sessionId', filters.sessionId)
  const query = q.toString()
  const resp = await fetch(`/api/feed/videos${query ? `?${query}` : ''}`)
  if (!resp.ok) {
    throw new Error(`feed request failed: ${resp.status}`)
  }
  const payload = (await resp.json()) as { ok?: boolean; items?: TravelVideoPost[] }
  if (!payload.ok || !payload.items) return []
  return payload.items
}

export async function postVideoComment(input: {
  postId: string
  author: string
  content: string
  parentId?: string
}) {
  const resp = await fetch(`/api/feed/videos/${encodeURIComponent(input.postId)}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      author: input.author,
      content: input.content,
      parentId: input.parentId ?? null,
    }),
  })
  if (!resp.ok) {
    throw new Error(`comment request failed: ${resp.status}`)
  }
  const payload = (await resp.json()) as { ok?: boolean }
  if (!payload.ok) {
    throw new Error('comment request rejected')
  }
}

export async function postVideoReaction(input: {
  postId: string
  sessionId: string
  reaction: 'like' | 'dislike' | ''
}) {
  const resp = await fetch(`/api/feed/videos/${encodeURIComponent(input.postId)}/reaction`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId: input.sessionId,
      reaction: input.reaction,
    }),
  })
  if (!resp.ok) {
    throw new Error(`reaction request failed: ${resp.status}`)
  }
  const payload = (await resp.json()) as { ok?: boolean }
  if (!payload.ok) {
    throw new Error('reaction request rejected')
  }
}

export async function postFeedImpressions(input: {
  sessionId: string
  postIds: string[]
}) {
  const resp = await fetch('/api/feed/impressions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!resp.ok) {
    throw new Error(`impression request failed: ${resp.status}`)
  }
}

export async function postDislikePreference(input: {
  sessionId: string
  kind: 'city' | 'tag' | 'crowd' | 'budget'
  value: string
}) {
  const resp = await fetch('/api/feed/preferences/dislike', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!resp.ok) {
    throw new Error(`dislike preference request failed: ${resp.status}`)
  }
}

export async function resetFeedProfile(sessionId: string) {
  const resp = await fetch('/api/feed/profile/reset', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId }),
  })
  if (!resp.ok) {
    throw new Error(`reset profile request failed: ${resp.status}`)
  }
}

export async function fetchFeedProfile(sessionId: string): Promise<FeedPreferenceProfile> {
  const resp = await fetch(`/api/feed/profile?sessionId=${encodeURIComponent(sessionId)}`)
  if (!resp.ok) {
    throw new Error(`fetch profile request failed: ${resp.status}`)
  }
  const payload = (await resp.json()) as { ok?: boolean; profile?: FeedPreferenceProfile }
  if (!payload.ok || !payload.profile) {
    throw new Error('fetch profile request rejected')
  }
  return payload.profile
}

export async function removePreferenceItem(input: {
  sessionId: string
  kind: 'city' | 'tag' | 'crowd' | 'budget'
  value: string
}) {
  const resp = await fetch('/api/feed/profile/remove', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!resp.ok) {
    throw new Error(`remove preference request failed: ${resp.status}`)
  }
}

export async function updateFeedSettings(input: {
  sessionId: string
  exploreWeight: number
}) {
  const resp = await fetch('/api/feed/profile/settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!resp.ok) {
    throw new Error(`update settings request failed: ${resp.status}`)
  }
}
