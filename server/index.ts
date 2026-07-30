import dotenv from 'dotenv'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import express from 'express'

dotenv.config({ path: '.env.local' })
dotenv.config()

const app = express()
const port = Number(process.env.AMAP_API_PORT ?? 8787)
app.use(express.json())

const webKey = process.env.AMAP_WEBSERVICE_KEY ?? ''
const webSecurity = process.env.AMAP_WEBSERVICE_SECURITY_JS_CODE ?? ''

type BudgetTag = 'economy' | 'comfort' | 'premium'
type CrowdTag = 'friends' | 'couple' | 'family' | 'solo'
type ReactionValue = 'like' | 'dislike'

interface FeedComment {
  id: string
  author: string
  content: string
  createdAt: string
  parentId: string | null
}

interface FeedPost {
  id: string
  title: string
  city: string
  spotIds: string[]
  foods: string[]
  tips: string[]
  author: string
  likes: number
  videoTitle: string
  tags: string[]
  budget: BudgetTag
  crowd: CrowdTag
  comments: FeedComment[]
}

interface FeedStore {
  posts: FeedPost[]
  reactions: Record<string, Record<string, ReactionValue>>
  impressions: Record<string, Record<string, number>>
  behaviorLogs: Record<string, BehaviorEvent[]>
  settings: Record<string, { exploreWeight: number }>
  dislikes: Record<
    string,
    {
      cities: Record<string, number>
      tags: Record<string, number>
      crowds: Record<string, number>
      budgets: Record<string, number>
    }
  >
}

type ProfileKind = 'city' | 'tag' | 'budget' | 'crowd'

interface BehaviorEvent {
  kind: ProfileKind
  value: string
  weight: number
  source: 'reaction' | 'dislike_reason' | 'impression'
  ts: number
}

interface RankedPost extends FeedPost {
  viewerReaction: ReactionValue | null
  recommendationReasons: string[]
  recommendationScore: number
  recommendationBreakdown: {
    popularity: number
    reactionBoost: number
    profileBoost: number
    exploreBoost: number
    seenPenalty: number
    finalScore: number
  }
}

interface PreferenceProfileResponse {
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

const seedPosts: FeedPost[] = [
  {
    id: 'v-bj-1',
    title: '北京一日暴走：故宫 + 天坛怎么排不累',
    city: '北京',
    spotIds: ['bj-gugong', 'bj-tiantan'],
    foods: ['四季民福烤鸭', '老北京炸酱面'],
    tips: ['故宫早场入园', '午后去天坛避开高峰'],
    author: '阿柚旅拍',
    likes: 2891,
    videoTitle: '北京 故宫 天坛 一日游',
    tags: ['历史', '拍照', '地标'],
    budget: 'comfort',
    crowd: 'friends',
    comments: [
      {
        id: 'c-bj-1',
        author: '北方小赵',
        content: '跟着这条线走真的顺，拍照也很出片。',
        createdAt: new Date('2026-04-12T08:30:00.000Z').toISOString(),
        parentId: null,
      },
      {
        id: 'c-bj-2',
        author: '慢游玩家',
        content: '故宫里最好带水，步行量不小。',
        createdAt: new Date('2026-04-12T10:00:00.000Z').toISOString(),
        parentId: null,
      },
    ],
  },
  {
    id: 'v-sh-1',
    title: '魔都夜游：外滩夜景 + 豫园美食',
    city: '上海',
    spotIds: ['sh-thebund', 'sh-yuyuan'],
    foods: ['南翔小笼', '生煎包'],
    tips: ['黄昏先去外滩', '晚饭后逛豫园夜景'],
    author: '小鹿看城',
    likes: 3520,
    videoTitle: '上海 外滩 豫园 夜景 美食',
    tags: ['夜景', '美食', '城市漫步'],
    budget: 'comfort',
    crowd: 'couple',
    comments: [
      {
        id: 'c-sh-1',
        author: '糯米糍',
        content: '这个顺序很合理，地铁也方便。',
        createdAt: new Date('2026-04-11T12:30:00.000Z').toISOString(),
        parentId: null,
      },
      {
        id: 'c-sh-2',
        author: '花卷同学',
        content: '豫园人多，建议错峰。',
        createdAt: new Date('2026-04-11T13:00:00.000Z').toISOString(),
        parentId: null,
      },
    ],
  },
  {
    id: 'v-hz-1',
    title: '杭州松弛感半日：灵隐寺 + 西湖',
    city: '杭州',
    spotIds: ['hz-lingyin', 'hz-westlake'],
    foods: ['龙井虾仁', '片儿川'],
    tips: ['灵隐寺上午去', '下午西湖环湖慢走'],
    author: '饭饭出发',
    likes: 1902,
    videoTitle: '杭州 灵隐寺 西湖 慢游',
    tags: ['松弛', '亲子', '自然'],
    budget: 'economy',
    crowd: 'family',
    comments: [
      {
        id: 'c-hz-1',
        author: '小木船',
        content: '节奏舒服，适合带父母。',
        createdAt: new Date('2026-04-10T09:00:00.000Z').toISOString(),
        parentId: null,
      },
      {
        id: 'c-hz-2',
        author: '江南路人',
        content: '西湖傍晚太美了。',
        createdAt: new Date('2026-04-10T10:40:00.000Z').toISOString(),
        parentId: null,
      },
    ],
  },
  {
    id: 'v-cd-1',
    title: '成都打卡：熊猫基地 + 锦里夜游',
    city: '成都',
    spotIds: ['cd-panda', 'cd-jinli'],
    foods: ['火锅', '钵钵鸡', '三大炮'],
    tips: ['熊猫基地尽量早到', '晚饭后逛锦里更有氛围'],
    author: '川川旅行志',
    likes: 4120,
    videoTitle: '成都 熊猫基地 锦里 一日游',
    tags: ['网红', '亲子', '小吃'],
    budget: 'premium',
    crowd: 'friends',
    comments: [
      {
        id: 'c-cd-1',
        author: '芝士莓莓',
        content: '熊猫真的可爱，早上状态最好。',
        createdAt: new Date('2026-04-08T11:10:00.000Z').toISOString(),
        parentId: null,
      },
      {
        id: 'c-cd-2',
        author: '晚饭吃啥',
        content: '锦里晚上很热闹。',
        createdAt: new Date('2026-04-08T12:30:00.000Z').toISOString(),
        parentId: null,
      },
    ],
  },
]

const storeDir = path.resolve(process.cwd(), 'server', 'data')
const storeFile = path.resolve(storeDir, 'feed-store.json')

function initStore(): FeedStore {
  const fallback: FeedStore = {
    posts: seedPosts,
    reactions: {},
    impressions: {},
    behaviorLogs: {},
    settings: {},
    dislikes: {},
  }
  try {
    if (!fs.existsSync(storeDir)) {
      fs.mkdirSync(storeDir, { recursive: true })
    }
    if (!fs.existsSync(storeFile)) {
      fs.writeFileSync(storeFile, JSON.stringify(fallback, null, 2), 'utf-8')
      return fallback
    }
    const raw = fs.readFileSync(storeFile, 'utf-8')
    const parsed = JSON.parse(raw) as FeedStore
    if (!Array.isArray(parsed.posts)) return fallback
    if (!parsed.reactions || typeof parsed.reactions !== 'object') {
      parsed.reactions = {}
    }
    if (!parsed.impressions || typeof parsed.impressions !== 'object') {
      parsed.impressions = {}
    }
    if (!parsed.behaviorLogs || typeof parsed.behaviorLogs !== 'object') {
      parsed.behaviorLogs = {}
    }
    if (!parsed.settings || typeof parsed.settings !== 'object') {
      parsed.settings = {}
    }
    if (!parsed.dislikes || typeof parsed.dislikes !== 'object') {
      parsed.dislikes = {}
    }
    return parsed
  } catch {
    return fallback
  }
}

const feedStore: FeedStore = initStore()
const HALF_LIFE_DAYS = 14
const HALF_LIFE_MS = HALF_LIFE_DAYS * 24 * 60 * 60 * 1000

function persistStore() {
  fs.writeFileSync(storeFile, JSON.stringify(feedStore, null, 2), 'utf-8')
}

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function pushBehaviorEvents(sessionId: string, events: BehaviorEvent[]) {
  if (!feedStore.behaviorLogs[sessionId]) {
    feedStore.behaviorLogs[sessionId] = []
  }
  feedStore.behaviorLogs[sessionId].push(...events)
  // 控制日志大小，避免本地文件无限增长。
  if (feedStore.behaviorLogs[sessionId].length > 4000) {
    feedStore.behaviorLogs[sessionId] = feedStore.behaviorLogs[sessionId].slice(-3000)
  }
}

function buildPreferenceProfile(sessionId: string) {
  const myReactions = feedStore.reactions[sessionId] ?? {}
  const myDislikes = feedStore.dislikes[sessionId] ?? {
    cities: {},
    tags: {},
    crowds: {},
    budgets: {},
  }
  const tagScore: Record<string, number> = {}
  const cityScore: Record<string, number> = {}
  const budgetScore: Record<string, number> = {}
  const crowdScore: Record<string, number> = {}
  const sourceMap = {
    cities: {} as Record<string, string[]>,
    tags: {} as Record<string, string[]>,
    budgets: {} as Record<string, string[]>,
    crowds: {} as Record<string, string[]>,
  }

  for (const [postId, reaction] of Object.entries(myReactions)) {
    const post = feedStore.posts.find((x) => x.id === postId)
    if (!post) continue
    const w = reaction === 'like' ? 2 : -1
    cityScore[post.city] = (cityScore[post.city] ?? 0) + w
    budgetScore[post.budget] = (budgetScore[post.budget] ?? 0) + w
    crowdScore[post.crowd] = (crowdScore[post.crowd] ?? 0) + w
    for (const t of post.tags) {
      tagScore[t] = (tagScore[t] ?? 0) + w
    }
  }
  for (const [k, v] of Object.entries(myDislikes.cities)) cityScore[k] = (cityScore[k] ?? 0) - v * 3
  for (const [k, v] of Object.entries(myDislikes.tags)) tagScore[k] = (tagScore[k] ?? 0) - v * 3
  for (const [k, v] of Object.entries(myDislikes.budgets)) budgetScore[k] = (budgetScore[k] ?? 0) - v * 2
  for (const [k, v] of Object.entries(myDislikes.crowds)) crowdScore[k] = (crowdScore[k] ?? 0) - v * 2

  const logs = feedStore.behaviorLogs[sessionId] ?? []
  const now = Date.now()
  const addSource = (bucket: Record<string, string[]>, key: string, label: string) => {
    if (!bucket[key]) bucket[key] = []
    if (!bucket[key].includes(label)) bucket[key].push(label)
  }

  for (const e of logs) {
    const age = Math.max(0, now - e.ts)
    const decay = Math.pow(0.5, age / HALF_LIFE_MS)
    const delta = e.weight * decay
    if (e.kind === 'city') {
      cityScore[e.value] = (cityScore[e.value] ?? 0) + delta
      addSource(sourceMap.cities, e.value, `${e.source}(${delta.toFixed(2)})`)
    } else if (e.kind === 'tag') {
      tagScore[e.value] = (tagScore[e.value] ?? 0) + delta
      addSource(sourceMap.tags, e.value, `${e.source}(${delta.toFixed(2)})`)
    } else if (e.kind === 'budget') {
      budgetScore[e.value] = (budgetScore[e.value] ?? 0) + delta
      addSource(sourceMap.budgets, e.value, `${e.source}(${delta.toFixed(2)})`)
    } else {
      crowdScore[e.value] = (crowdScore[e.value] ?? 0) + delta
      addSource(sourceMap.crowds, e.value, `${e.source}(${delta.toFixed(2)})`)
    }
  }

  return { tagScore, cityScore, budgetScore, crowdScore, sourceMap }
}

function coldStartDiverse(posts: FeedPost[]) {
  const byCity = new Map<string, FeedPost[]>()
  for (const post of [...posts].sort((a, b) => b.likes - a.likes)) {
    const arr = byCity.get(post.city) ?? []
    arr.push(post)
    byCity.set(post.city, arr)
  }
  const cityKeys = [...byCity.keys()]
  const out: FeedPost[] = []
  let keepPicking = true
  while (keepPicking) {
    keepPicking = false
    for (const city of cityKeys) {
      const q = byCity.get(city)
      if (q && q.length > 0) {
        out.push(q.shift()!)
        keepPicking = true
      }
    }
  }
  return out
}

function rankPosts(posts: FeedPost[], sessionId: string): RankedPost[] {
  const myReactions = feedStore.reactions[sessionId] ?? {}
  const myImpressions = feedStore.impressions[sessionId] ?? {}
  const profile = buildPreferenceProfile(sessionId)
  const reactionCount = Object.keys(myReactions).length
  const exploreWeight = feedStore.settings[sessionId]?.exploreWeight ?? 1

  if (reactionCount === 0) {
    return coldStartDiverse(posts).map((post, idx) => {
      const popularity = post.likes + post.comments.length * 10
      const seenPenalty = (myImpressions[post.id] ?? 0) * 120
      const finalScore = popularity - seenPenalty
      return {
        ...post,
        viewerReaction: null,
        recommendationReasons:
          idx < 2 ? ['新用户冷启动：先给你热门且多样化内容'] : ['当前热门且互动高'],
        recommendationScore: finalScore,
        recommendationBreakdown: {
          popularity,
          reactionBoost: 0,
          profileBoost: 0,
          exploreBoost: 0,
          seenPenalty,
          finalScore,
        },
      }
    })
  }

  const scoreOf = (post: FeedPost) => {
    const reaction = myReactions[post.id] ?? null
    const reactionBoost = reaction === 'like' ? 2000 : reaction === 'dislike' ? -5000 : 0
    const seenPenalty = (myImpressions[post.id] ?? 0) * 180
    const popularity = post.likes + post.comments.length * 10
    const profileBoost =
      (profile.cityScore[post.city] ?? 0) * 120 +
      (profile.budgetScore[post.budget] ?? 0) * 80 +
      (profile.crowdScore[post.crowd] ?? 0) * 80 +
      post.tags.reduce((s, t) => s + (profile.tagScore[t] ?? 0) * 60, 0)
    // 探索机制：适度给“你少接触但可能相关”的内容一个曝光机会，避免信息茧房。
    const hasStrongKnownTag = post.tags.some((t) => (profile.tagScore[t] ?? 0) > 1)
    const unknownTagCount = post.tags.filter((t) => (profile.tagScore[t] ?? 0) === 0).length
    const exploreBoostRaw = !hasStrongKnownTag ? Math.min(260, unknownTagCount * 90) : 0
    const exploreBoost = exploreBoostRaw * exploreWeight
    const finalScore = popularity + reactionBoost + profileBoost + exploreBoost - seenPenalty
    return { popularity, reactionBoost, profileBoost, exploreBoost, seenPenalty, finalScore }
  }

  return posts
    .map((post) => {
      const reaction = myReactions[post.id] ?? null
      const reasons: string[] = []
      if ((profile.cityScore[post.city] ?? 0) > 0) reasons.push(`你偏好 ${post.city} 玩法`)
      if ((profile.budgetScore[post.budget] ?? 0) > 0) reasons.push(`预算偏好与该视频一致`)
      if ((profile.crowdScore[post.crowd] ?? 0) > 0) reasons.push(`你常看同类出行人群内容`)
      for (const t of post.tags) {
        if ((profile.tagScore[t] ?? 0) > 0) {
          reasons.push(`你偏好标签：${t}`)
          break
        }
      }
      if ((myImpressions[post.id] ?? 0) > 0) reasons.push('同类新内容（已看过旧内容后推荐）')
      if (reasons.length < 2 && post.tags.some((t) => (profile.tagScore[t] ?? 0) === 0)) {
        reasons.push('为你探索新类型，避免内容重复')
      }
      if ((profile.cityScore[post.city] ?? 0) < 0) reasons.push('已避开你不感兴趣城市后保留的优质内容')
      if (reasons.length === 0) reasons.push('当前热门且互动高')
      const score = scoreOf(post)
      return {
        ...post,
        viewerReaction: reaction,
        recommendationReasons: reasons.slice(0, 2),
        recommendationScore: Math.round(score.finalScore),
        recommendationBreakdown: {
          popularity: Math.round(score.popularity),
          reactionBoost: Math.round(score.reactionBoost),
          profileBoost: Math.round(score.profileBoost),
          exploreBoost: Math.round(score.exploreBoost),
          seenPenalty: Math.round(score.seenPenalty),
          finalScore: Math.round(score.finalScore),
        },
      }
    })
    .sort((a, b) => b.recommendationScore - a.recommendationScore)
}

function withAmapAuth(pathname: string, params: Record<string, string>) {
  const payload: Record<string, string> = { ...params, key: webKey }
  if (!webSecurity) return payload

  const keys = Object.keys(payload).sort()
  const query = keys.map((k) => `${k}=${payload[k]}`).join('&')
  const sig = crypto
    .createHash('md5')
    .update(`${pathname}?${query}${webSecurity}`)
    .digest('hex')
  return { ...payload, sig }
}

async function amapGet(pathname: string, params: Record<string, string>) {
  if (!webKey) {
    throw new Error('Missing AMAP_WEBSERVICE_KEY')
  }
  const signed = withAmapAuth(pathname, params)
  const q = new URLSearchParams(signed)
  const url = `https://restapi.amap.com${pathname}?${q.toString()}`
  const resp = await fetch(url)
  if (!resp.ok) {
    throw new Error(`Amap upstream status ${resp.status}`)
  }
  return resp.json() as Promise<Record<string, unknown>>
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'youzou-amap-proxy',
    hasKey: Boolean(webKey),
    hasSecurity: Boolean(webSecurity),
  })
})

app.get('/api/amap/weather', async (req, res) => {
  const city = String(req.query.city ?? '').trim()
  if (!city) {
    return res.status(400).json({ ok: false, message: 'city is required' })
  }
  try {
    const data = await amapGet('/v3/weather/weatherInfo', { city, extensions: 'base' })
    return res.json({ ok: true, data })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'unknown error'
    return res.status(500).json({ ok: false, message })
  }
})

app.get('/api/amap/geocode', async (req, res) => {
  const address = String(req.query.address ?? '').trim()
  if (!address) {
    return res.status(400).json({ ok: false, message: 'address is required' })
  }
  try {
    const data = await amapGet('/v3/geocode/geo', { address })
    return res.json({ ok: true, data })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'unknown error'
    return res.status(500).json({ ok: false, message })
  }
})

app.get('/api/amap/place-search', async (req, res) => {
  const keywords = String(req.query.keywords ?? '').trim()
  const city = String(req.query.city ?? '').trim()
  const citylimit = String(req.query.citylimit ?? '').trim()
  if (!keywords) {
    return res.status(400).json({ ok: false, message: 'keywords is required' })
  }
  try {
    const data = await amapGet('/v3/place/text', {
      keywords,
      city,
      citylimit: citylimit === 'true' ? 'true' : 'false',
      offset: '10',
      page: '1',
      extensions: 'base',
    })
    return res.json({ ok: true, data })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'unknown error'
    return res.status(500).json({ ok: false, message })
  }
})

app.get('/api/feed/videos', (req, res) => {
  const city = String(req.query.city ?? '').trim()
  const budget = String(req.query.budget ?? '').trim()
  const tag = String(req.query.tag ?? '').trim()
  const crowd = String(req.query.crowd ?? '').trim()
  const sessionId = String(req.query.sessionId ?? '').trim()

  let items = [...feedStore.posts]
  if (city) items = items.filter((x) => x.city === city)
  if (budget) items = items.filter((x) => x.budget === budget)
  if (crowd) items = items.filter((x) => x.crowd === crowd)
  if (tag) items = items.filter((x) => x.tags.includes(tag))

  const ranked = sessionId
    ? rankPosts(items, sessionId)
    : items.map((x) => ({
        ...x,
        viewerReaction: null,
        recommendationReasons: ['当前热门且互动高'],
        recommendationScore: x.likes + x.comments.length * 10,
        recommendationBreakdown: {
          popularity: x.likes + x.comments.length * 10,
          reactionBoost: 0,
          profileBoost: 0,
          exploreBoost: 0,
          seenPenalty: 0,
          finalScore: x.likes + x.comments.length * 10,
        },
      }))
  return res.json({ ok: true, items: ranked })
})

app.get('/api/feed/profile', (req, res) => {
  const sessionId = String(req.query.sessionId ?? '').trim()
  if (!sessionId) {
    return res.status(400).json({ ok: false, message: 'sessionId is required' })
  }
  const profile = buildPreferenceProfile(sessionId)
  const dislikes = feedStore.dislikes[sessionId] ?? {
    cities: {},
    tags: {},
    crowds: {},
    budgets: {},
  }
  const out: PreferenceProfileResponse = {
    cities: profile.cityScore,
    tags: profile.tagScore,
    budgets: profile.budgetScore,
    crowds: profile.crowdScore,
    sources: profile.sourceMap,
    halfLifeDays: HALF_LIFE_DAYS,
    exploreWeight: feedStore.settings[sessionId]?.exploreWeight ?? 1,
    dislikes,
  }
  return res.json({ ok: true, profile: out })
})

app.post('/api/feed/profile/settings', (req, res) => {
  const sessionId = String(req.body?.sessionId ?? '').trim()
  const exploreWeightRaw = Number(req.body?.exploreWeight)
  if (!sessionId) {
    return res.status(400).json({ ok: false, message: 'sessionId is required' })
  }
  if (!Number.isFinite(exploreWeightRaw)) {
    return res.status(400).json({ ok: false, message: 'exploreWeight must be a number' })
  }
  const exploreWeight = Math.max(0, Math.min(2, exploreWeightRaw))
  feedStore.settings[sessionId] = { exploreWeight }
  persistStore()
  return res.json({ ok: true, settings: feedStore.settings[sessionId] })
})

app.post('/api/feed/profile/remove', (req, res) => {
  const sessionId = String(req.body?.sessionId ?? '').trim()
  const kind = String(req.body?.kind ?? '').trim()
  const value = String(req.body?.value ?? '').trim()
  if (!sessionId || !kind || !value) {
    return res.status(400).json({ ok: false, message: 'sessionId/kind/value are required' })
  }

  const dislikes = feedStore.dislikes[sessionId]
  if (dislikes) {
    if (kind === 'city') delete dislikes.cities[value]
    else if (kind === 'tag') delete dislikes.tags[value]
    else if (kind === 'crowd') delete dislikes.crowds[value]
    else if (kind === 'budget') delete dislikes.budgets[value]
  }

  const reactions = feedStore.reactions[sessionId]
  if (reactions) {
    for (const [postId, reaction] of Object.entries(reactions)) {
      const post = feedStore.posts.find((x) => x.id === postId)
      if (!post) continue
      if (reaction !== 'dislike') continue
      const hit =
        (kind === 'city' && post.city === value) ||
        (kind === 'budget' && post.budget === value) ||
        (kind === 'crowd' && post.crowd === value) ||
        (kind === 'tag' && post.tags.includes(value))
      if (hit) delete reactions[postId]
    }
  }
  const logs = feedStore.behaviorLogs[sessionId]
  if (logs) {
    feedStore.behaviorLogs[sessionId] = logs.filter(
      (e) => !(e.kind === kind && e.value === value),
    )
  }
  persistStore()
  return res.json({ ok: true })
})

app.post('/api/feed/videos/:id/comments', (req, res) => {
  const postId = String(req.params.id ?? '')
  const post = feedStore.posts.find((x) => x.id === postId)
  if (!post) {
    return res.status(404).json({ ok: false, message: 'post not found' })
  }
  const author = String(req.body?.author ?? '').trim() || '匿名用户'
  const content = String(req.body?.content ?? '').trim()
  const parentIdRaw = req.body?.parentId
  const parentId = typeof parentIdRaw === 'string' && parentIdRaw.trim() ? parentIdRaw : null

  if (!content) {
    return res.status(400).json({ ok: false, message: 'content is required' })
  }
  if (parentId && !post.comments.some((c) => c.id === parentId)) {
    return res.status(400).json({ ok: false, message: 'parent comment not found' })
  }

  const comment: FeedComment = {
    id: uid('cm'),
    author,
    content,
    createdAt: new Date().toISOString(),
    parentId,
  }
  post.comments.push(comment)
  persistStore()
  return res.json({ ok: true, comment })
})

app.post('/api/feed/videos/:id/reaction', (req, res) => {
  const postId = String(req.params.id ?? '')
  const post = feedStore.posts.find((x) => x.id === postId)
  if (!post) {
    return res.status(404).json({ ok: false, message: 'post not found' })
  }
  const sessionId = String(req.body?.sessionId ?? '').trim()
  const reaction = String(req.body?.reaction ?? '').trim() as ReactionValue | ''
  if (!sessionId) {
    return res.status(400).json({ ok: false, message: 'sessionId is required' })
  }
  if (reaction !== 'like' && reaction !== 'dislike' && reaction !== '') {
    return res.status(400).json({ ok: false, message: 'reaction must be like/dislike/empty' })
  }

  if (!feedStore.reactions[sessionId]) {
    feedStore.reactions[sessionId] = {}
  }
  if (!reaction) {
    delete feedStore.reactions[sessionId][postId]
  } else {
    feedStore.reactions[sessionId][postId] = reaction
    const dimEvents: BehaviorEvent[] = [
      { kind: 'city', value: post.city, weight: reaction === 'like' ? 1.2 : -0.7, source: 'reaction', ts: Date.now() },
      { kind: 'budget', value: post.budget, weight: reaction === 'like' ? 0.9 : -0.6, source: 'reaction', ts: Date.now() },
      { kind: 'crowd', value: post.crowd, weight: reaction === 'like' ? 0.9 : -0.6, source: 'reaction', ts: Date.now() },
      ...post.tags.map((t) => ({
        kind: 'tag' as const,
        value: t,
        weight: reaction === 'like' ? 0.8 : -0.5,
        source: 'reaction' as const,
        ts: Date.now(),
      })),
    ]
    pushBehaviorEvents(sessionId, dimEvents)
  }
  persistStore()
  return res.json({ ok: true })
})

app.post('/api/feed/impressions', (req, res) => {
  const sessionId = String(req.body?.sessionId ?? '').trim()
  const postIds = Array.isArray(req.body?.postIds) ? req.body.postIds : []
  if (!sessionId) {
    return res.status(400).json({ ok: false, message: 'sessionId is required' })
  }
  if (!feedStore.impressions[sessionId]) {
    feedStore.impressions[sessionId] = {}
  }
  for (const raw of postIds) {
    const id = String(raw ?? '').trim()
    if (!id) continue
    feedStore.impressions[sessionId][id] = (feedStore.impressions[sessionId][id] ?? 0) + 1
    const post = feedStore.posts.find((x) => x.id === id)
    if (post) {
      pushBehaviorEvents(sessionId, [
        { kind: 'city', value: post.city, weight: -0.03, source: 'impression', ts: Date.now() },
      ])
    }
  }
  persistStore()
  return res.json({ ok: true })
})

app.post('/api/feed/preferences/dislike', (req, res) => {
  const sessionId = String(req.body?.sessionId ?? '').trim()
  const kind = String(req.body?.kind ?? '').trim()
  const value = String(req.body?.value ?? '').trim()
  if (!sessionId || !kind || !value) {
    return res.status(400).json({ ok: false, message: 'sessionId/kind/value are required' })
  }
  if (!feedStore.dislikes[sessionId]) {
    feedStore.dislikes[sessionId] = { cities: {}, tags: {}, crowds: {}, budgets: {} }
  }
  const target = feedStore.dislikes[sessionId]
  if (kind === 'city') target.cities[value] = (target.cities[value] ?? 0) + 1
  else if (kind === 'tag') target.tags[value] = (target.tags[value] ?? 0) + 1
  else if (kind === 'crowd') target.crowds[value] = (target.crowds[value] ?? 0) + 1
  else if (kind === 'budget') target.budgets[value] = (target.budgets[value] ?? 0) + 1
  else return res.status(400).json({ ok: false, message: 'kind must be city/tag/crowd/budget' })

  pushBehaviorEvents(sessionId, [
    { kind: kind as ProfileKind, value, weight: -1.4, source: 'dislike_reason', ts: Date.now() },
  ])

  persistStore()
  return res.json({ ok: true })
})

app.post('/api/feed/profile/reset', (req, res) => {
  const sessionId = String(req.body?.sessionId ?? '').trim()
  if (!sessionId) {
    return res.status(400).json({ ok: false, message: 'sessionId is required' })
  }
  delete feedStore.reactions[sessionId]
  delete feedStore.impressions[sessionId]
  delete feedStore.behaviorLogs[sessionId]
  delete feedStore.settings[sessionId]
  delete feedStore.dislikes[sessionId]
  persistStore()
  return res.json({ ok: true })
})

app.listen(port, () => {
  console.log(`Youzou Amap proxy listening on http://localhost:${port}`)
})
