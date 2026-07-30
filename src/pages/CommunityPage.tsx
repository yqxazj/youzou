import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { likeRoute, listSharedRoutes, rateRoute } from '../lib/communityStorage'
import type { SharedRoute } from '../types'

export function CommunityPage() {
  const [items, setItems] = useState<SharedRoute[]>(() => listSharedRoutes())
  const [reward, setReward] = useState<string | null>(null)

  const refresh = () => setItems(listSharedRoutes())

  const onLike = (id: string) => {
    const updated = likeRoute(id)
    refresh()
    if (updated?.featured && updated.likes === 12) {
      setReward(`恭喜「${updated.author}」：路线「${updated.title}」入选最受喜爱候选并获得平台奖励积分（演示）！`)
    }
  }

  const onRate = (id: string, stars: 1 | 2 | 3 | 4 | 5) => {
    rateRoute(id, stars)
    refresh()
  }

  const featured = useMemo(() => items.filter((x) => x.featured), [items])

  return (
    <div className="page community-page">
      <header className="page-head">
        <h1>路线广场</h1>
        <p className="lede">
          浏览旅人分享的行程，点赞与打分。热度高、口碑好的路线会被推荐为<strong>「最受喜爱的游玩路线」</strong>，作者可获得<strong>奖励积分</strong>（本演示在单条路线点赞 ≥12 时自动标记并提示）。
        </p>
      </header>

      {reward && <p className="card reward-banner">{reward}</p>}

      {featured.length > 0 && (
        <section className="card featured-section">
          <h2>最受喜爱</h2>
          <ul className="shared-list">
            {featured.map((x) => (
              <SharedCard key={x.id} item={x} onLike={onLike} onRate={onRate} />
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <h2>全部分享</h2>
        {items.length === 0 ? (
          <p className="muted">还没有分享，先在规划详情页发布一条吧。</p>
        ) : (
          <ul className="shared-list">
            {items.map((x) => (
              <SharedCard key={x.id} item={x} onLike={onLike} onRate={onRate} />
            ))}
          </ul>
        )}
      </section>

      <p className="center muted small">
        <Link to="/">去规划新路线</Link>
      </p>
    </div>
  )
}

function SharedCard({
  item,
  onLike,
  onRate,
}: {
  item: SharedRoute
  onLike: (id: string) => void
  onRate: (id: string, s: 1 | 2 | 3 | 4 | 5) => void
}) {
  const avg =
    item.ratingCount > 0 ? (item.ratingSum / item.ratingCount).toFixed(1) : '暂无'

  return (
    <li className="shared-card">
      <div className="shared-head">
        <div>
          <h3>{item.title}</h3>
          <p className="muted small">
            {item.author} · {new Date(item.createdAt).toLocaleString()}
          </p>
        </div>
        {item.featured && <span className="pill">最受喜爱</span>}
      </div>
      <p className="muted">{item.snapshot.description}</p>
      <p className="small">
        参考总花费 ¥{item.snapshot.cost.total.toLocaleString()} · 匹配度 {item.snapshot.matchScore}
      </p>
      <div className="shared-actions">
        <button type="button" className="btn secondary" onClick={() => onLike(item.id)}>
          点赞（{item.likes}）
        </button>
        <div className="rate-inline muted small">
          打分：
          {([1, 2, 3, 4, 5] as const).map((s) => (
            <button key={s} type="button" className="linkish" onClick={() => onRate(item.id, s)}>
              {s}★
            </button>
          ))}
          <span className="muted"> 均分 {avg}</span>
        </div>
        <Link to={`/plan/${encodeURIComponent(item.snapshot.id)}`} state={{ route: item.snapshot }} className="btn ghost">
          打开方案
        </Link>
      </div>
    </li>
  )
}
