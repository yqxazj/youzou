import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { SPOTS } from '../data/spots'
import { bilibiliVideoSearchUrl, amapMarkersUrl, amapRouteUrl } from '../lib/maps'
import { planRoutes } from '../lib/planner'
import {
  fetchFeedProfile,
  fetchTravelFeed,
  postDislikePreference,
  postFeedImpressions,
  postVideoComment,
  postVideoReaction,
  removePreferenceItem,
  resetFeedProfile,
  updateFeedSettings,
  type FeedPreferenceProfile,
  type TravelVideoPost,
} from '../lib/videoFeedApi'
import type { BudgetLevel, FitnessLevel, PlannedRoute, Spot, UserPreferences } from '../types'

const DEFAULT_PREFS: UserPreferences = {
  days: 2,
  hoursPerDay: 8,
  budget: 'comfort',
  fitness: 'moderate',
  interests: ['photo', 'food', 'culture'],
  mustVisitIds: [],
}

export function VideoRoutePage() {
  const [feed, setFeed] = useState<TravelVideoPost[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [liked, setLiked] = useState<Record<string, boolean>>({})
  const [blocked, setBlocked] = useState<Record<string, boolean>>({})
  const [prefs, setPrefs] = useState<UserPreferences>(DEFAULT_PREFS)
  const [routes, setRoutes] = useState<PlannedRoute[]>([])
  const [selectedRouteId, setSelectedRouteId] = useState<string>('')
  const [hiddenSpotIds, setHiddenSpotIds] = useState<Record<string, boolean>>({})
  const [cityFilter, setCityFilter] = useState('')
  const [budgetFilter, setBudgetFilter] = useState('')
  const [crowdFilter, setCrowdFilter] = useState('')
  const [tagFilter, setTagFilter] = useState('')
  const [commentText, setCommentText] = useState<Record<string, string>>({})
  const [replyTo, setReplyTo] = useState<Record<string, string>>({})
  const [sessionId] = useState(() => ensureSessionId())
  const [profile, setProfile] = useState<FeedPreferenceProfile | null>(null)
  const [explainPost, setExplainPost] = useState<TravelVideoPost | null>(null)

  const syncReactionState = (items: TravelVideoPost[]) => {
    const nextLiked: Record<string, boolean> = {}
    const nextBlocked: Record<string, boolean> = {}
    for (const item of items) {
      if (item.viewerReaction === 'like') nextLiked[item.id] = true
      if (item.viewerReaction === 'dislike') nextBlocked[item.id] = true
    }
    setLiked(nextLiked)
    setBlocked(nextBlocked)
  }

  const loadFeed = () => {
    setLoading(true)
    setError(null)
    let disposed = false
    fetchTravelFeed({
      city: cityFilter || undefined,
      budget: budgetFilter || undefined,
      crowd: crowdFilter || undefined,
      tag: tagFilter || undefined,
      sessionId,
    })
      .then((items) => {
        if (disposed) return
        setFeed(items)
        syncReactionState(items)
        void postFeedImpressions({
          sessionId,
          postIds: items.slice(0, 6).map((x) => x.id),
        })
      })
      .catch(() => {
        if (disposed) return
        setError('短视频流加载失败，请刷新重试。')
      })
      .finally(() => {
        if (disposed) return
        setLoading(false)
      })
    return () => {
      disposed = true
    }
  }

  const loadProfile = useCallback(async () => {
    const next = await fetchFeedProfile(sessionId)
    setProfile(next)
  }, [sessionId])

  useEffect(() => {
    let disposed = false
    fetchTravelFeed({ sessionId })
      .then((items) => {
        if (disposed) return
        setFeed(items)
        syncReactionState(items)
        void postFeedImpressions({
          sessionId,
          postIds: items.slice(0, 6).map((x) => x.id),
        })
        void loadProfile()
      })
      .catch(() => {
        if (disposed) return
        setError('短视频流加载失败，请刷新重试。')
      })
      .finally(() => {
        if (disposed) return
        setLoading(false)
      })
    return () => {
      disposed = true
    }
  }, [sessionId, loadProfile])

  const likedSpotIds = useMemo(() => {
    const out = new Set<string>()
    for (const post of feed) {
      if (!liked[post.id] || blocked[post.id]) continue
      for (const sid of post.spotIds) out.add(sid)
    }
    return [...out]
  }, [feed, liked, blocked])

  const selectedSpots = useMemo(
    () => SPOTS.filter((s) => likedSpotIds.includes(s.id) && !hiddenSpotIds[s.id]),
    [likedSpotIds, hiddenSpotIds],
  )

  const selectedRoute = useMemo(
    () => routes.find((r) => r.id === selectedRouteId) ?? routes[0] ?? null,
    [routes, selectedRouteId],
  )

  const generateRoute = () => {
    const next = planRoutes(selectedSpots, prefs)
    setRoutes(next)
    setSelectedRouteId(next[0]?.id ?? '')
  }

  const onToggleLike = async (id: string, value: boolean) => {
    await postVideoReaction({
      postId: id,
      sessionId,
      reaction: value ? 'like' : '',
    })
    loadFeed()
    void loadProfile()
  }

  const onToggleBlock = async (id: string) => {
    const next = !blocked[id]
    await postVideoReaction({
      postId: id,
      sessionId,
      reaction: next ? 'dislike' : '',
    })
    loadFeed()
    void loadProfile()
  }

  const submitComment = async (postId: string, parentId?: string) => {
    const text = (commentText[postId] ?? '').trim()
    if (!text) return
    await postVideoComment({
      postId,
      author: '我',
      content: text,
      parentId,
    })
    setCommentText((prev) => ({ ...prev, [postId]: '' }))
    setReplyTo((prev) => ({ ...prev, [postId]: '' }))
    loadFeed()
  }

  const markDislikeReason = async (
    kind: 'city' | 'tag' | 'crowd' | 'budget',
    value: string,
  ) => {
    await postDislikePreference({ sessionId, kind, value })
    loadFeed()
    void loadProfile()
  }

  const resetProfile = async () => {
    await resetFeedProfile(sessionId)
    setLiked({})
    setBlocked({})
    await loadFeed()
    await loadProfile()
  }

  const removeProfileItem = async (
    kind: 'city' | 'tag' | 'crowd' | 'budget',
    value: string,
  ) => {
    await removePreferenceItem({ sessionId, kind, value })
    await loadFeed()
    await loadProfile()
  }

  const onChangeExploreWeight = async (value: number) => {
    await updateFeedSettings({ sessionId, exploreWeight: value })
    await loadFeed()
    await loadProfile()
  }

  return (
    <div className="page video-route-page">
      <header className="page-head">
        <h1>刷视频生成路线</h1>
        <p className="lede">
          刷短视频看别人怎么玩：每条内容都带景点、美食、评论与经验。你可点喜欢/不喜欢，一键自动生成路线，再按偏好继续修改。
        </p>
        <p className="hint">
          该页用于补充灵感，平台主流程仍以「路线规划」为核心。若你已明确目的地，建议优先回到首页直接规划。
        </p>
        <div className="btn-row">
          <Link className="btn primary" to="/">
            返回核心路线规划
          </Link>
        </div>
      </header>

      <section className="card">
        <h2>1) 先刷视频，筛选你喜欢的玩法</h2>
        <div className="feed-filters">
          <select value={cityFilter} onChange={(e) => setCityFilter(e.target.value)}>
            <option value="">全部城市</option>
            <option value="北京">北京</option>
            <option value="上海">上海</option>
            <option value="杭州">杭州</option>
            <option value="成都">成都</option>
          </select>
          <select value={budgetFilter} onChange={(e) => setBudgetFilter(e.target.value)}>
            <option value="">全部预算</option>
            <option value="economy">经济</option>
            <option value="comfort">舒适</option>
            <option value="premium">品质</option>
          </select>
          <select value={crowdFilter} onChange={(e) => setCrowdFilter(e.target.value)}>
            <option value="">全部人群</option>
            <option value="friends">朋友</option>
            <option value="couple">情侣</option>
            <option value="family">亲子家庭</option>
            <option value="solo">独行</option>
          </select>
          <input value={tagFilter} onChange={(e) => setTagFilter(e.target.value)} placeholder="标签，例如：夜景" />
          <button type="button" className="btn secondary" onClick={loadFeed}>
            应用筛选
          </button>
          <button type="button" className="btn ghost" onClick={resetProfile}>
            重置推荐画像
          </button>
        </div>
        {loading && <p className="muted">正在加载视频流...</p>}
        {error && <p className="hint">{error}</p>}
        <ul className="video-feed">
          {feed.map((post) => (
            <li key={post.id} className="video-card">
              <div className="video-cover">
                <span>{post.city}</span>
              </div>
              <div className="video-body">
                <h3>{post.title}</h3>
                <p className="muted small">
                  @{post.author} · 点赞 {post.likes}
                </p>
                <p className="small">景点：{post.spotIds.map((sid) => spotNameById(sid)).join(' / ')}</p>
                <p className="small">吃什么：{post.foods.join('、')}</p>
                <p className="small">玩法提示：{post.tips.join('；')}</p>
                <p className="small">标签：{post.tags.join(' / ')} · 预算：{budgetText(post.budget)} · 适合：{crowdText(post.crowd)}</p>
                {post.recommendationReasons && post.recommendationReasons.length > 0 && (
                  <p className="small muted">
                    推荐理由：{post.recommendationReasons.join('；')}
                    {typeof post.recommendationScore === 'number' ? `（推荐分 ${post.recommendationScore}）` : ''}
                  </p>
                )}
                <div className="btn-row wrap">
                  <a className="btn ghost" href={bilibiliVideoSearchUrl(post.videoTitle)} target="_blank" rel="noreferrer">
                    看同款短视频
                  </a>
                  <button type="button" className={`btn ${liked[post.id] ? 'primary' : 'secondary'}`} onClick={() => onToggleLike(post.id, !liked[post.id])}>
                    {liked[post.id] ? '已喜欢' : '喜欢这个玩法'}
                  </button>
                  <button type="button" className="btn secondary" onClick={() => onToggleBlock(post.id)}>
                    {blocked[post.id] ? '取消不喜欢' : '不喜欢'}
                  </button>
                  <button type="button" className="btn ghost" onClick={() => setExplainPost(post)}>
                    为什么推荐我
                  </button>
                </div>
                <div className="btn-row wrap">
                  <span className="muted small">不感兴趣原因：</span>
                  <button type="button" className="linkish" onClick={() => markDislikeReason('city', post.city)}>
                    少看 {post.city}
                  </button>
                  <button type="button" className="linkish" onClick={() => markDislikeReason('budget', post.budget)}>
                    不想看这个预算
                  </button>
                  <button type="button" className="linkish" onClick={() => markDislikeReason('crowd', post.crowd)}>
                    不想看这个人群
                  </button>
                  {post.tags[0] && (
                    <button type="button" className="linkish" onClick={() => markDislikeReason('tag', post.tags[0])}>
                      少看“{post.tags[0]}”
                    </button>
                  )}
                </div>
                <div className="comment-box">
                  <p className="small"><strong>旅友评论</strong></p>
                  <ul className="comment-list">
                    {post.comments.map((c) => (
                      <li key={c.id}>
                        <p className="small">
                          <strong>{c.parentId ? '↳ ' : ''}{c.author}</strong>：{c.content}
                        </p>
                        {!c.parentId && (
                          <button
                            type="button"
                            className="linkish"
                            onClick={() => setReplyTo((prev) => ({ ...prev, [post.id]: c.id }))}
                          >
                            回复
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                  {replyTo[post.id] && <p className="muted small">正在回复某条评论，发送后自动清除。</p>}
                  <div className="btn-row wrap">
                    <input
                      className="comment-input"
                      value={commentText[post.id] ?? ''}
                      placeholder="写下你的玩法评论..."
                      onChange={(e) =>
                        setCommentText((prev) => ({ ...prev, [post.id]: e.target.value }))
                      }
                    />
                    <button type="button" className="btn secondary" onClick={() => submitComment(post.id, replyTo[post.id] || undefined)}>
                      发布评论
                    </button>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>推荐画像面板</h2>
        <p className="hint">
          你可以看到系统学到的偏好权重与来源，并支持单项移除。行为权重会按时间衰减（半衰期 {profile?.halfLifeDays ?? '-'} 天）。
        </p>
        {profile && (
          <div className="explore-control">
            <label className="field">
              <span>
                推荐调节：<strong>更稳定</strong> ↔ <strong>更探索</strong>（当前 {profile.exploreWeight.toFixed(2)}）
              </span>
              <input
                type="range"
                min={0}
                max={2}
                step={0.1}
                value={profile.exploreWeight}
                onChange={(e) => {
                  const next = Number(e.target.value)
                  void onChangeExploreWeight(next)
                }}
              />
            </label>
          </div>
        )}
        {!profile ? (
          <p className="muted">画像加载中...</p>
        ) : (
          <div className="profile-grid">
            <PreferenceBlock
              title="城市偏好"
              items={profile.cities}
              sources={profile.sources.cities}
              kind="city"
              onRemove={removeProfileItem}
            />
            <PreferenceBlock
              title="标签偏好"
              items={profile.tags}
              sources={profile.sources.tags}
              kind="tag"
              onRemove={removeProfileItem}
            />
            <PreferenceBlock
              title="预算偏好"
              items={profile.budgets}
              sources={profile.sources.budgets}
              kind="budget"
              onRemove={removeProfileItem}
            />
            <PreferenceBlock
              title="人群偏好"
              items={profile.crowds}
              sources={profile.sources.crowds}
              kind="crowd"
              onRemove={removeProfileItem}
            />
          </div>
        )}
      </section>

      {explainPost && (
        <div className="modal-backdrop" onClick={() => setExplainPost(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3>推荐解释 · {explainPost.title}</h3>
            <p className="muted small">
              {explainPost.recommendationReasons?.join('；') ?? '当前热门内容'}
            </p>
            {explainPost.recommendationBreakdown ? (
              <ul className="score-breakdown">
                <li>热度分：{explainPost.recommendationBreakdown.popularity}</li>
                <li>行为加权：{explainPost.recommendationBreakdown.reactionBoost}</li>
                <li>偏好匹配分：{explainPost.recommendationBreakdown.profileBoost}</li>
                <li>探索分：{explainPost.recommendationBreakdown.exploreBoost}</li>
                <li>已看降权：-{explainPost.recommendationBreakdown.seenPenalty}</li>
                <li>
                  <strong>最终推荐分：{explainPost.recommendationBreakdown.finalScore}</strong>
                </li>
              </ul>
            ) : (
              <p className="muted">暂无详细分解</p>
            )}
            <div className="btn-row">
              <button type="button" className="btn secondary" onClick={() => setExplainPost(null)}>
                关闭
              </button>
            </div>
          </div>
        </div>
      )}

      <section className="card">
        <h2>2) 调整生成策略</h2>
        <div className="grid-2">
          <label className="field">
            <span>天数</span>
            <input type="number" min={1} max={10} value={prefs.days} onChange={(e) => setPrefs((p) => ({ ...p, days: Number(e.target.value) }))} />
          </label>
          <label className="field">
            <span>每日游玩小时</span>
            <input type="number" min={4} max={12} value={prefs.hoursPerDay} onChange={(e) => setPrefs((p) => ({ ...p, hoursPerDay: Number(e.target.value) }))} />
          </label>
          <label className="field">
            <span>预算</span>
            <select value={prefs.budget} onChange={(e) => setPrefs((p) => ({ ...p, budget: e.target.value as BudgetLevel }))}>
              <option value="economy">经济</option>
              <option value="comfort">舒适</option>
              <option value="premium">品质</option>
            </select>
          </label>
          <label className="field">
            <span>体力</span>
            <select value={prefs.fitness} onChange={(e) => setPrefs((p) => ({ ...p, fitness: e.target.value as FitnessLevel }))}>
              <option value="light">轻松</option>
              <option value="moderate">中等</option>
              <option value="strong">充沛</option>
            </select>
          </label>
        </div>
        <div className="btn-row">
          <button type="button" className="btn primary" onClick={generateRoute} disabled={selectedSpots.length === 0}>
            一键自动生成路线
          </button>
          <span className="muted small">已选景点 {selectedSpots.length} 个（来自你“喜欢”的视频）</span>
        </div>
      </section>

      <section className="card">
        <h2>3) 路线可修改 + 自动导航</h2>
        {routes.length === 0 ? (
          <p className="muted">先选择喜欢的视频，再点击“一键自动生成路线”。</p>
        ) : (
          <>
            <div className="btn-row wrap">
              {routes.map((r) => (
                <button key={r.id} type="button" className={`btn ${selectedRoute?.id === r.id ? 'primary' : 'secondary'}`} onClick={() => setSelectedRouteId(r.id)}>
                  {r.title}（¥{r.cost.total}）
                </button>
              ))}
            </div>
            {selectedRoute && (
              <>
                <p className="lede">{selectedRoute.description}</p>
                <div className="btn-row wrap">
                  <a className="btn secondary" href={amapMarkersUrl(selectedRoute.days.flatMap((d) => d.spots))} target="_blank" rel="noreferrer">
                    自动导航（多点）
                  </a>
                  <Link className="btn ghost" to={`/plan/${encodeURIComponent(selectedRoute.id)}`} state={{ route: selectedRoute }}>
                    打开完整行程页
                  </Link>
                </div>
                <ul className="spot-editor">
                  {selectedRoute.days.flatMap((d) => d.spots).map((s) => (
                    <li key={s.id} className="spot-editor-item">
                      <div>
                        <strong>{s.name}</strong>
                        <span className="muted small"> · {s.city} · 推荐吃：{recommendFood(s)}</span>
                      </div>
                      <div className="btn-row">
                        <a className="btn ghost" href={amapRouteUrl([s])} target="_blank" rel="noreferrer">
                          导航去这里
                        </a>
                        <button type="button" className="btn secondary" onClick={() => setHiddenSpotIds((prev) => ({ ...prev, [s.id]: !prev[s.id] }))}>
                          {hiddenSpotIds[s.id] ? '恢复' : '不想去，移除'}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="hint">修改后再点一次“一键自动生成路线”，会按新偏好重新规划。</p>
              </>
            )}
          </>
        )}
      </section>
    </div>
  )
}

function spotNameById(id: string) {
  return SPOTS.find((x) => x.id === id)?.name ?? id
}

function recommendFood(spot: Spot) {
  if (spot.city === '成都') return '火锅、钵钵鸡'
  if (spot.city === '上海') return '生煎、小笼包'
  if (spot.city === '杭州') return '片儿川、龙井虾仁'
  if (spot.city === '北京') return '烤鸭、炸酱面'
  return '当地特色小吃'
}

function budgetText(v: string) {
  if (v === 'economy') return '经济'
  if (v === 'comfort') return '舒适'
  return '品质'
}

function crowdText(v: string) {
  if (v === 'friends') return '朋友出行'
  if (v === 'couple') return '情侣'
  if (v === 'family') return '亲子家庭'
  return '独自旅行'
}

function ensureSessionId() {
  const key = 'youzou_feed_session_v1'
  const old = localStorage.getItem(key)
  if (old) return old
  const id = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  localStorage.setItem(key, id)
  return id
}

function PreferenceBlock({
  title,
  items,
  sources,
  kind,
  onRemove,
}: {
  title: string
  items: Record<string, number>
  sources: Record<string, string[]>
  kind: 'city' | 'tag' | 'crowd' | 'budget'
  onRemove: (kind: 'city' | 'tag' | 'crowd' | 'budget', value: string) => void
}) {
  const sorted = Object.entries(items).sort((a, b) => b[1] - a[1]).slice(0, 8)
  return (
    <div className="profile-block">
      <h3>{title}</h3>
      {sorted.length === 0 ? (
        <p className="muted small">暂无画像数据</p>
      ) : (
        <ul className="profile-list">
          {sorted.map(([k, v]) => (
            <li key={k}>
              <div>
                <span className={v >= 0 ? 'good-score' : 'bad-score'}>
                  {k}（{v >= 0 ? '+' : ''}
                  {v.toFixed(2)}）
                </span>
                {sources[k]?.length ? (
                  <div className="profile-source muted small">来源：{sources[k].slice(0, 2).join('；')}</div>
                ) : null}
              </div>
              <button type="button" className="linkish" onClick={() => onRemove(kind, k)}>
                移除
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

