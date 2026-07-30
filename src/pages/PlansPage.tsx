import { useEffect, useMemo } from 'react'
import { Link, useLocation, Navigate } from 'react-router-dom'
import { resolveSpotIds } from '../data/spots'
import { planRoutes } from '../lib/planner'
import { loadPlanInput, saveLastRoutes, savePlanInput } from '../lib/sessionPlan'
import type { PlannedRoute, UserPreferences } from '../types'

type LocState = { lines: string[]; prefs: UserPreferences }

export function PlansPage() {
  const location = useLocation()
  const state = (location.state as LocState | null) ?? loadPlanInput()

  const routes = useMemo(() => {
    if (!state?.prefs) return []
    const spots = resolveSpotIds(state.lines ?? [], state.prefs.mustVisitIds)
    return planRoutes(spots, state.prefs)
  }, [state])

  useEffect(() => {
    if (state?.prefs) {
      savePlanInput({ lines: state.lines ?? [], prefs: state.prefs })
    }
  }, [state])

  useEffect(() => {
    if (routes.length) saveLastRoutes(routes)
  }, [routes])

  if (!state?.prefs) {
    return <Navigate to="/" replace />
  }

  const selectedCount = resolveSpotIds(state.lines ?? [], state.prefs.mustVisitIds).length

  return (
    <div className="page plans-page">
      <header className="page-head">
        <h1>可选路线</h1>
        <p className="lede">
          已根据你的输入匹配到 <strong>{selectedCount}</strong> 个景点，并综合时间、预算、体力与兴趣生成
          <strong> 3 </strong>
          套不同风格的日程方案。点入可查看花费明细、天气与交通住宿建议、景点视频发现链接与导航。
        </p>
        <Link to="/" className="text-link">
          ← 返回修改条件
        </Link>
      </header>

      {selectedCount === 0 ? (
        <div className="card empty-card">
          <p>未匹配到库内景点，请尝试输入「故宫」「外滩」「西湖」「成都」等关键词，或勾选必去景点。</p>
          <Link to="/" className="btn secondary">
            重新输入
          </Link>
        </div>
      ) : (
        <ul className="route-list">
          {routes.map((r) => (
            <RouteCard key={r.id} route={r} />
          ))}
        </ul>
      )}
    </div>
  )
}

function RouteCard({ route }: { route: PlannedRoute }) {
  const dayCount = route.days.filter((d) => d.spots.length > 0).length
  return (
    <li className="card route-card">
      <div className="route-card-head">
        <div>
          <h2>{route.title}</h2>
          <p className="muted">{route.description}</p>
        </div>
        <div className="scores">
          <span className="pill">匹配度 {route.matchScore}</span>
          <span className="pill ghost">{dayCount} 天有排期</span>
        </div>
      </div>
      <div className="route-meta">
        <span>预估总花费（参考） ¥{route.cost.total.toLocaleString()}</span>
      </div>
      <Link to={`/plan/${encodeURIComponent(route.id)}`} state={{ route }} className="btn primary">
        查看详情与导航
      </Link>
    </li>
  )
}
