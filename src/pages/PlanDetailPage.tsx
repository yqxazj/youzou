import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, Navigate, useParams } from 'react-router-dom'
import { fetchCityWeather, type AmapWeatherLive } from '../lib/amapApi'
import { bilibiliVideoSearchUrl, amapMarkersUrl, amapRouteUrl } from '../lib/maps'
import { shareRoute } from '../lib/communityStorage'
import { loadRouteById } from '../lib/sessionPlan'
import type { DayPlan, PlannedRoute, Spot } from '../types'

export function PlanDetailPage() {
  const { id } = useParams()
  const location = useLocation()
  const fromState = location.state as { route?: PlannedRoute } | null
  const [author, setAuthor] = useState('')
  const [title, setTitle] = useState('')
  const [sharedTip, setSharedTip] = useState<string | null>(null)
  const [weather, setWeather] = useState<AmapWeatherLive | null>(null)
  const [weatherError, setWeatherError] = useState<string | null>(null)

  const decoded = id ? decodeURIComponent(id) : ''
  const route =
    fromState?.route && fromState.route.id === decoded
      ? fromState.route
      : loadRouteById(decoded)
  const allSpots = useMemo(() => (route ? route.days.flatMap((d) => d.spots) : []), [route])
  const firstCity = useMemo(() => allSpots[0]?.city ?? '', [allSpots])

  useEffect(() => {
    let disposed = false
    if (!firstCity) {
      return () => {
        disposed = true
      }
    }
    fetchCityWeather(firstCity)
      .then((live) => {
        if (disposed) return
        setWeather(live)
        setWeatherError(null)
      })
      .catch(() => {
        if (disposed) return
        setWeather(null)
        setWeatherError('实时天气获取失败，请稍后重试。')
      })

    return () => {
      disposed = true
    }
  }, [firstCity])

  if (!route) {
    return <Navigate to="/" replace />
  }

  const onShare = () => {
    const item = shareRoute(author, title || route.title, route)
    setSharedTip(`已发布到路线广场（编号 ${item.id}）。获赞达到平台阈值后可入选「最受喜爱」并获得奖励提示。`)
  }

  return (
    <div className="page detail-page">
      <div className="detail-toolbar">
        <Link to="/plans" className="text-link">
          ← 返回路线列表
        </Link>
      </div>

      <header className="page-head">
        <h1>{route.title}</h1>
        <p className="lede">{route.description}</p>
      </header>

      <section className="card">
        <h2>花费估算（元）</h2>
        <ul className="cost-lines">
          <li>门票合计：¥{route.cost.tickets}</li>
          <li>餐饮：¥{route.cost.meals}</li>
          <li>市内交通：¥{route.cost.transport}</li>
          <li>住宿：¥{route.cost.lodging}</li>
          <li>其他（保险/零食等）：¥{route.cost.misc}</li>
          <li className="total">
            <strong>参考总计：¥{route.cost.total.toLocaleString()}</strong>
          </li>
        </ul>
        <p className="hint">金额为演示算法估算，实际以预订与现场票价为准。</p>
      </section>

      <section className="card advice-card">
        <h2>天气 · 交通 · 住宿 · 安全</h2>
        {weather && (
          <p className="weather-live">
            实时天气（{weather.city}）：{weather.weather}，{weather.temperature}°C，湿度 {weather.humidity}% ，
            风向 {weather.winddirection}，风力 {weather.windpower} 级（更新时间 {weather.reporttime}）
          </p>
        )}
        {weatherError && <p className="hint">{weatherError}</p>}
        <p>{route.advice.weather}</p>
        <p>{route.advice.traffic}</p>
        <p>{route.advice.lodging}</p>
        <p>{route.advice.safety}</p>
      </section>

      <section className="card nav-card">
        <h2>导航</h2>
        <p className="hint">优先跳转到高德地图；可将当日景点依次加入「路线」或按标记自行排序。</p>
        <div className="btn-row">
          <a className="btn secondary" href={amapRouteUrl(allSpots)} target="_blank" rel="noreferrer">
            发起导航（首站）
          </a>
          <a className="btn secondary" href={amapMarkersUrl(allSpots)} target="_blank" rel="noreferrer">
            打开多点标注
          </a>
        </div>
      </section>

      <section className="timeline">
        {route.days.map((d) => (
          <DaySection key={d.dayIndex} day={d} />
        ))}
      </section>

      <section className="card share-card">
        <h2>旅程结束后：分享路线</h2>
        <p className="hint">
          把这条方案分享到「路线广场」，其他旅人可以参考你的排期。若获赞较多，将有机会被标记为<strong>「最受喜爱的游玩路线」</strong>，平台会对作者发放<strong>奖励积分</strong>（演示为本地点赞逻辑）。
        </p>
        <div className="grid-2">
          <label className="field">
            <span>昵称</span>
            <input value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="例如：阿游" />
          </label>
          <label className="field">
            <span>路线标题</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={route.title}
            />
          </label>
        </div>
        <button type="button" className="btn primary" onClick={onShare}>
          发布到路线广场
        </button>
        {sharedTip && <p className="success">{sharedTip}</p>}
      </section>

      <section className="card">
        <h2>为平台打分（演示）</h2>
        <p className="hint">欢迎留下主观体验分，帮助我们改进推荐与文案（仅保存在本机浏览器）。</p>
        <LocalRating />
      </section>
    </div>
  )
}

function DaySection({ day }: { day: DayPlan }) {
  if (day.spots.length === 0) return null
  return (
    <div className="card day-card">
      <div className="day-head">
        <h2>第 {day.dayIndex} 天</h2>
        <span className="pill ghost">步行强度 {day.walkLoad}/5</span>
      </div>
      {day.notes.map((n) => (
        <p key={n} className="hint">
          {n}
        </p>
      ))}
      <ul className="spot-list">
        {day.spots.map((s) => (
          <SpotBlock key={s.id} spot={s} />
        ))}
      </ul>
    </div>
  )
}

function SpotBlock({ spot }: { spot: Spot }) {
  return (
    <li className="spot-block">
      <div className="spot-cover" style={{ background: spot.coverGradient }} />
      <div className="spot-body">
        <h3>
          {spot.name}{' '}
          <span className="muted small">{spot.city}</span>
        </h3>
        <p>{spot.summary}</p>
        <details className="history">
          <summary>历史文化与游览提示</summary>
          <p>{spot.history}</p>
        </details>
        <div className="spot-meta muted small">
          建议游览约 {spot.visitMinutes} 分钟 · 门票参考 ¥{spot.ticketYuan}
        </div>
        <div className="btn-row wrap">
          <a
            className="btn ghost"
            href={bilibiliVideoSearchUrl(spot.name)}
            target="_blank"
            rel="noreferrer"
          >
            在 B 站发现相关短视频
          </a>
          <a className="btn ghost" href={amapRouteUrl([spot])} target="_blank" rel="noreferrer">
            导航到此处
          </a>
        </div>
      </div>
    </li>
  )
}

const RATING_KEY = 'youzou_app_rating_v1'

function LocalRating() {
  const [v, setV] = useState<number>(() => {
    const n = Number(localStorage.getItem(RATING_KEY))
    return Number.isFinite(n) ? n : 0
  })

  const setRating = (n: number) => {
    localStorage.setItem(RATING_KEY, String(n))
    setV(n)
  }

  return (
    <div className="star-row">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          className={`star ${v >= n ? 'on' : ''}`}
          onClick={() => setRating(n)}
          aria-label={`${n} 星`}
        >
          ★
        </button>
      ))}
      <span className="muted small">{v ? `已记录 ${v} 星` : '点击星星即可保存'}</span>
    </div>
  )
}
