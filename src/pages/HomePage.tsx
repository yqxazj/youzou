import { useEffect, useMemo, useRef, useState, type KeyboardEventHandler } from 'react'
import { useNavigate } from 'react-router-dom'
import { SPOTS } from '../data/spots'
import { amapConfig, amapMarkersUrl } from '../lib/maps'
import { loadAmapJsApi } from '../lib/amapLoader'
import { searchAmapPlaces, type AmapPlaceCandidate } from '../lib/amapApi'
import type {
  BudgetLevel,
  FitnessLevel,
  InterestTag,
  Spot,
  UserPreferences,
} from '../types'

const INTERESTS: { id: InterestTag; label: string }[] = [
  { id: 'culture', label: '人文历史' },
  { id: 'food', label: '美食探店' },
  { id: 'photo', label: '拍照出片' },
  { id: 'nature', label: '自然风光' },
  { id: 'family', label: '亲子家庭' },
  { id: 'nightlife', label: '城市夜景' },
]
const DAY_COLORS = ['#c45c26', '#1f6f78', '#6d28d9', '#0f766e', '#b45309', '#2563eb']
const CITY_PINYIN_ALIASES: Record<string, string[]> = {
  北京: ['beijing', 'bj'],
  上海: ['shanghai', 'sh'],
  杭州: ['hangzhou', 'hz'],
  成都: ['chengdu', 'cd'],
}
const SPOT_PINYIN_ALIASES: Record<string, string[]> = {
  'bj-gugong': ['gugong', 'ggbwy', 'zijincheng'],
  'bj-tiantan': ['tiantan', 'ttgy'],
  'bj-tiananmen': ['tiananmen', 'tam', 'tmgc'],
  'bj-yhy': ['yiheyuan', 'yhy'],
  'sh-thebund': ['waitan', 'bund', 'wt'],
  'sh-yuyuan': ['yuyuan', 'yy'],
  'hz-westlake': ['xihu', 'westlake', 'hzxh'],
  'hz-lingyin': ['lingyin', 'lingyinsi', 'feilaifeng', 'lys', 'flf'],
  'cd-jinli': ['jinli', 'jlgj'],
  'cd-panda': ['daxiongmao', 'xiongmao', 'panda', 'dxm'],
}

type AMapMapInstance = {
  remove: (overlays: unknown[] | unknown) => void
  add: (overlays: unknown[] | unknown) => void
  setFitView: (overlays?: unknown[] | unknown, immediately?: boolean, avoid?: number[]) => void
  setCenter: (center: [number, number]) => void
  setZoom: (zoom: number) => void
  destroy: () => void
}

type AMapCtor = {
  Map: new (container: HTMLElement, opts?: Record<string, unknown>) => AMapMapInstance
  Polyline: new (opts?: Record<string, unknown>) => unknown
  CircleMarker: new (opts?: Record<string, unknown>) => { on: (event: string, cb: () => void) => void }
  Text: new (opts?: Record<string, unknown>) => unknown
  Pixel: new (x: number, y: number) => unknown
  TileLayer: new (opts?: Record<string, unknown>) => { setMap: (map: AMapMapInstance) => void }
}

type SearchResultItem = {
  id: string
  spot: Spot
  source: 'amap' | 'local'
}

type Step2UndoState = {
  prevMustVisitIds: string[]
  prevDayBySpotId: Record<string, number>
  message: string
}

type MapDiagnostics = {
  origin: string
  frontendKeyPresent: boolean
  frontendSecurityPresent: boolean
  apiReachable: boolean
  apiHasKey: boolean
  apiHasSecurity: boolean
  apiMessage: string
}

export function HomePage() {
  const nav = useNavigate()
  const [setupStep, setSetupStep] = useState<1 | 2 | 3>(1)
  const [lines, setLines] = useState('故宫\n外滩\n西湖')
  const [mustVisitIds, setMustVisitIds] = useState<string[]>([])
  const [customSpots, setCustomSpots] = useState<Record<string, Spot>>({})
  const [mapCity, setMapCity] = useState('北京')
  const [spotKeyword, setSpotKeyword] = useState('')
  const [debouncedSpotKeyword, setDebouncedSpotKeyword] = useState('')
  const [globalKeyword, setGlobalKeyword] = useState('')
  const [debouncedGlobalKeyword, setDebouncedGlobalKeyword] = useState('')
  const [globalPickDayById, setGlobalPickDayById] = useState<Record<string, number>>({})
  const [activeGlobalResult, setActiveGlobalResult] = useState(0)
  const [justJoinedSpotId, setJustJoinedSpotId] = useState<string | null>(null)
  const [joinTip, setJoinTip] = useState<string | null>(null)
  const [justUpdatedSpotId, setJustUpdatedSpotId] = useState<string | null>(null)
  const [step2Tip, setStep2Tip] = useState<string | null>(null)
  const [step2Undo, setStep2Undo] = useState<Step2UndoState | null>(null)
  const [activeMapSpotId, setActiveMapSpotId] = useState<string | null>(null)
  const [dayBySpotId, setDayBySpotId] = useState<Record<string, number>>({})
  const [days, setDays] = useState(3)
  const [hoursPerDay, setHoursPerDay] = useState(8)
  const [budget, setBudget] = useState<BudgetLevel>('comfort')
  const [fitness, setFitness] = useState<FitnessLevel>('moderate')
  const [interests, setInterests] = useState<InterestTag[]>(['culture', 'photo'])

  const cityOptions = useMemo(
    () => [...new Set(SPOTS.map((s) => s.city))].sort((a, b) => a.localeCompare(b, 'zh')),
    [],
  )

  const citySpots = useMemo(() => SPOTS.filter((s) => s.city === mapCity), [mapCity])
  const [remoteCityResults, setRemoteCityResults] = useState<AmapPlaceCandidate[]>([])
  const [remoteCitySearching, setRemoteCitySearching] = useState(false)
  const [remoteCitySearchError, setRemoteCitySearchError] = useState<string | null>(null)
  const filteredCitySpots = useMemo(() => {
    const q = debouncedSpotKeyword.trim().toLowerCase()
    const remoteSpots = remoteCityResults.map(adaptPlaceToSpot)
    if (!q) return [...remoteSpots, ...citySpots].slice(0, 20)
    const localMatches = citySpots.filter((s) => matchesSpotQuery(s, q))
    const merged = [...remoteSpots]
    for (const spot of localMatches) {
      if (!merged.some((x) => x.name === spot.name && x.city === spot.city)) merged.push(spot)
    }
    return merged.slice(0, 20)
  }, [citySpots, debouncedSpotKeyword, remoteCityResults])
  const selectedCitySpots = useMemo(
    () => {
      const local = citySpots.filter((s) => mustVisitIds.includes(s.id))
      const custom = Object.values(customSpots).filter(
        (s) => s.city === mapCity && mustVisitIds.includes(s.id),
      )
      return [...local, ...custom]
    },
    [citySpots, customSpots, mapCity, mustVisitIds],
  )
  const [remotePlaceResults, setRemotePlaceResults] = useState<AmapPlaceCandidate[]>([])
  const [remoteSearching, setRemoteSearching] = useState(false)
  const [remoteSearchError, setRemoteSearchError] = useState<string | null>(null)
  const globalSpotResults = useMemo(() => {
    const remote: SearchResultItem[] = remotePlaceResults.map((p) => ({
      id: `amap:${p.id}`,
      spot: adaptPlaceToSpot(p),
      source: 'amap' as const,
    }))
    const q = debouncedGlobalKeyword.trim().toLowerCase()
    const local = q
      ? SPOTS.filter((s) => matchesSpotQuery(s, q))
          .slice(0, 4)
          .map((s) => ({ id: `local:${s.id}`, spot: s, source: 'local' as const }))
      : []
    const merged: SearchResultItem[] = [...remote]
    for (const item of local) {
      if (!merged.some((x) => x.spot.name === item.spot.name && x.spot.city === item.spot.city)) {
        merged.push(item)
      }
    }
    return merged.slice(0, 10)
  }, [debouncedGlobalKeyword, remotePlaceResults])
  const clampedActiveGlobalResult = Math.min(
    activeGlobalResult,
    Math.max(0, globalSpotResults.length - 1),
  )
  const clearRemoteSearchState = () => {
    setRemotePlaceResults([])
    setRemoteSearching(false)
    setRemoteSearchError(null)
  }
  const clearCitySearchState = () => {
    setRemoteCityResults([])
    setRemoteCitySearching(false)
    setRemoteCitySearchError(null)
  }
  const mapPreviewSpots = useMemo(() => {
    return selectedCitySpots.length > 0 ? selectedCitySpots : citySpots.slice(0, 4)
  }, [citySpots, selectedCitySpots])
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const topSectionRef = useRef<HTMLElement | null>(null)
  const mapStepRef = useRef<HTMLElement | null>(null)
  const budgetFieldRef = useRef<HTMLLabelElement | null>(null)
  const fitnessFieldRef = useRef<HTMLLabelElement | null>(null)
  const amapRef = useRef<AMapMapInstance | null>(null)
  const amapOverlaysRef = useRef<unknown[]>([])
  const [mapReady, setMapReady] = useState(false)
  const [mapError, setMapError] = useState<string | null>(null)
  const [showMapDiagnostics, setShowMapDiagnostics] = useState(false)
  const [mapDiagnostics, setMapDiagnostics] = useState<MapDiagnostics>({
    origin: typeof window !== 'undefined' ? window.location.origin : '',
    frontendKeyPresent: Boolean(amapConfig.key),
    frontendSecurityPresent: Boolean(amapConfig.securityJsCode),
    apiReachable: false,
    apiHasKey: false,
    apiHasSecurity: false,
    apiMessage: '未检查',
  })
  const previewStops = useMemo(
    () =>
      mapPreviewSpots.map((spot) => ({
        spot,
        day: Math.max(1, Math.min(days || 1, dayBySpotId[spot.id] ?? 1)),
      })),
    [mapPreviewSpots, dayBySpotId, days],
  )
  const hasMapNodes = previewStops.length > 0
  const dayGroups = useMemo(() => {
    const map = new Map<number, Spot[]>()
    for (const n of previewStops) {
      const arr = map.get(n.day) ?? []
      arr.push(n.spot)
      map.set(n.day, arr)
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0])
  }, [previewStops])
  const dayStats = useMemo(() => {
    const stats = new Map<number, { minutes: number; ticket: number }>()
    for (const [day, spots] of dayGroups) {
      const minutes = spots.reduce((sum, s) => sum + s.visitMinutes, 0)
      const ticket = spots.reduce((sum, s) => sum + s.ticketYuan, 0)
      stats.set(day, { minutes, ticket })
    }
    return stats
  }, [dayGroups])
  const summary = useMemo(() => {
    const selected = SPOTS.filter((s) => mustVisitIds.includes(s.id))
    const totalTicket = selected.reduce((sum, s) => sum + s.ticketYuan, 0)
    const totalHours = Math.round(selected.reduce((sum, s) => sum + s.visitMinutes, 0) / 60)
    return { selectedCount: selected.length, totalTicket, totalHours }
  }, [mustVisitIds])

  const toggleInterest = (id: InterestTag) => {
    setInterests((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  const prefs: UserPreferences = useMemo(
    () => ({
      days,
      hoursPerDay,
      budget,
      fitness,
      interests: interests.length ? interests : ['culture'],
      mustVisitIds,
    }),
    [days, hoursPerDay, budget, fitness, interests, mustVisitIds],
  )

  const submit = () => {
    nav('/plans', { state: { lines: lines.split(/\n+/), prefs } })
  }

  const toggleMustVisit = (spotId: string, on?: boolean) => {
    const isOn = on ?? mustVisitIds.includes(spotId)
    setMustVisitIds((prev) => {
      if (isOn) return prev.filter((x) => x !== spotId)
      return [...prev, spotId]
    })
    setDayBySpotId((prev) => {
      const next = { ...prev }
      if (isOn) delete next[spotId]
      else next[spotId] = next[spotId] ?? 1
      return next
    })
    if (isOn && activeMapSpotId === spotId) setActiveMapSpotId(null)
  }

  const moveSpot = (spotId: string, dir: -1 | 1) => {
    const snapshotIds = [...mustVisitIds]
    const snapshotDays = { ...dayBySpotId }
    setMustVisitIds((prev) => {
      const ids = [...prev]
      const idx = ids.findIndex((x) => x === spotId)
      if (idx < 0) return prev
      const to = idx + dir
      if (to < 0 || to >= ids.length) return prev
      const [item] = ids.splice(idx, 1)
      ids.splice(to, 0, item)
      return ids
    })
    const spot = [...SPOTS, ...Object.values(customSpots)].find((s) => s.id === spotId)
    setJustUpdatedSpotId(spotId)
    setStep2Tip(`${spot?.name ?? '景点'}已${dir < 0 ? '上移' : '下移'}顺序`)
    setStep2Undo({
      prevMustVisitIds: snapshotIds,
      prevDayBySpotId: snapshotDays,
      message: `${spot?.name ?? '景点'}顺序已变更`,
    })
    window.setTimeout(() => {
      setJustUpdatedSpotId((prev) => (prev === spotId ? null : prev))
      setStep2Tip((prev) => (prev?.includes('顺序') ? null : prev))
    }, 1200)
  }

  const updateSpotDay = (spot: Spot, nextDay: number) => {
    const snapshotIds = [...mustVisitIds]
    const snapshotDays = { ...dayBySpotId }
    setDayBySpotId((prev) => ({
      ...prev,
      [spot.id]: nextDay,
    }))
    setJustUpdatedSpotId(spot.id)
    setStep2Tip(`${spot.name}已调整到 Day ${nextDay}`)
    setStep2Undo({
      prevMustVisitIds: snapshotIds,
      prevDayBySpotId: snapshotDays,
      message: `${spot.name}已改到 Day ${nextDay}`,
    })
    window.setTimeout(() => {
      setJustUpdatedSpotId((prev) => (prev === spot.id ? null : prev))
      setStep2Tip((prev) => (prev?.includes('Day') ? null : prev))
    }, 1200)
  }

  const undoStep2LastAction = () => {
    if (!step2Undo) return
    setMustVisitIds(step2Undo.prevMustVisitIds)
    setDayBySpotId(step2Undo.prevDayBySpotId)
    setStep2Tip(`已撤销：${step2Undo.message}`)
    setStep2Undo(null)
  }

  const autoBalanceDays = () => {
    const selected = SPOTS.filter((s) => mustVisitIds.includes(s.id))
    if (selected.length === 0) return
    const dayCount = Math.max(1, days)
    const targetMinutes = Math.max(60, hoursPerDay * 60)
    const loads = Array.from({ length: dayCount }, () => 0)
    const assignment: Record<string, number> = {}
    const ordered = [...selected].sort((a, b) => b.visitMinutes - a.visitMinutes)

    for (const spot of ordered) {
      let bestDay = 1
      let bestScore = Number.POSITIVE_INFINITY
      for (let i = 0; i < dayCount; i += 1) {
        const nextLoad = loads[i] + spot.visitMinutes
        const overflow = Math.max(0, nextLoad - targetMinutes)
        const score = overflow * 3 + Math.abs(nextLoad - targetMinutes)
        if (score < bestScore) {
          bestScore = score
          bestDay = i + 1
        }
      }
      assignment[spot.id] = bestDay
      loads[bestDay - 1] += spot.visitMinutes
    }

    setDayBySpotId((prev) => ({ ...prev, ...assignment }))
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSpotKeyword(spotKeyword)
    }, 220)
    return () => window.clearTimeout(timer)
  }, [spotKeyword])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedGlobalKeyword(globalKeyword)
    }, 220)
    return () => window.clearTimeout(timer)
  }, [globalKeyword])

  const pickGlobalSpot = (spot: Spot, targetDay?: number) => {
    const pickedDay = Math.max(1, Math.min(days, targetDay ?? dayBySpotId[spot.id] ?? 1))
    setMapCity(spot.city)
    setSpotKeyword(spot.name)
    setGlobalKeyword(spot.name)
    setActiveGlobalResult(0)
    setActiveMapSpotId(spot.id)
    if (spot.id.startsWith('ext-')) {
      setCustomSpots((prev) => ({ ...prev, [spot.id]: spot }))
    }
    setMustVisitIds((prev) => (prev.includes(spot.id) ? prev : [...prev, spot.id]))
    setDayBySpotId((prev) => ({
      ...prev,
      [spot.id]: pickedDay,
    }))
    setLines((prev) => (prev.includes(spot.name) ? prev : `${prev}\n${spot.name}`.trim()))
    setJustJoinedSpotId(spot.id)
    setJoinTip(`已加入：${spot.name}（Day ${pickedDay}）`)
    window.setTimeout(() => {
      setJustJoinedSpotId((prev) => (prev === spot.id ? null : prev))
      setJoinTip((prev) => (prev?.includes(spot.name) ? null : prev))
    }, 1300)
  }

  const onGlobalSearchKeyDown: KeyboardEventHandler<HTMLInputElement> = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      setGlobalKeyword('')
      setActiveGlobalResult(0)
      clearRemoteSearchState()
      return
    }
    if (globalSpotResults.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveGlobalResult((prev) => Math.min(prev + 1, globalSpotResults.length - 1))
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveGlobalResult((prev) => Math.max(prev - 1, 0))
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      const selected =
        globalSpotResults[clampedActiveGlobalResult]?.spot ?? globalSpotResults[0].spot
      pickGlobalSpot(
        selected,
        globalPickDayById[selected.id] ?? 1,
      )
    }
  }

  useEffect(() => {
    const q = debouncedGlobalKeyword.trim()
    if (!q) {
      return
    }
    let cancelled = false
    const loadingTimer = window.setTimeout(() => {
      if (cancelled) return
      setRemoteSearching(true)
      setRemoteSearchError(null)
    }, 0)
    searchAmapPlaces(q)
      .then((items) => {
        if (cancelled) return
        setRemotePlaceResults(items)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        const message = err instanceof Error ? err.message : '搜索失败'
        setRemoteSearchError(message)
      })
      .finally(() => {
        if (!cancelled) setRemoteSearching(false)
      })
    return () => {
      cancelled = true
      window.clearTimeout(loadingTimer)
    }
  }, [debouncedGlobalKeyword])

  useEffect(() => {
    const q = debouncedSpotKeyword.trim()
    if (!q) return
    let cancelled = false
    const loadingTimer = window.setTimeout(() => {
      if (cancelled) return
      setRemoteCitySearching(true)
      setRemoteCitySearchError(null)
    }, 0)
    searchAmapPlaces(q, { city: mapCity, citylimit: true })
      .then((items) => {
        if (cancelled) return
        setRemoteCityResults(items)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        const message = err instanceof Error ? err.message : '搜索失败'
        setRemoteCitySearchError(message)
      })
      .finally(() => {
        if (!cancelled) setRemoteCitySearching(false)
      })
    return () => {
      cancelled = true
      window.clearTimeout(loadingTimer)
    }
  }, [debouncedSpotKeyword, mapCity])

  useEffect(() => {
    let mounted = true
    loadAmapJsApi()
      .then((AMapUnknown) => {
        const AMap = AMapUnknown as AMapCtor
        if (!mounted || !mapContainerRef.current) return
        if (!amapRef.current) {
          amapRef.current = new AMap.Map(mapContainerRef.current, {
            zoom: 10,
            resizeEnable: true,
            mapStyle: 'amap://styles/normal',
            features: ['bg', 'road', 'building', 'point'],
            viewMode: '2D',
          })
          const baseLayer = new AMap.TileLayer()
          baseLayer.setMap(amapRef.current)
        }
        setMapReady(true)
        setMapError(null)
      })
      .catch((err: unknown) => {
        if (!mounted) return
        const base = err instanceof Error ? err.message : '高德地图加载失败'
        const msg = `${base}。请确认：1) 使用的是 JSAPI Key；2) 控制台已配置当前访问域名白名单（本地可用 localhost / 127.0.0.1）；3) 安全密钥与 key 匹配。`
        setMapError(msg)
      })
    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    if (!mapReady || !amapRef.current) return
    const map = amapRef.current
    const AMap = window.AMap as AMapCtor | undefined
    if (!AMap) return

    if (amapOverlaysRef.current.length > 0) {
      map.remove(amapOverlaysRef.current)
      amapOverlaysRef.current = []
    }

    const overlays: unknown[] = []
    for (const [day, spots] of dayGroups) {
      const path = spots.map((s) => [s.lng, s.lat])
      if (path.length >= 2) {
        const line = new AMap.Polyline({
          path,
          strokeColor: DAY_COLORS[(day - 1) % DAY_COLORS.length],
          strokeWeight: 5,
          strokeOpacity: 0.88,
          lineJoin: 'round',
        })
        overlays.push(line)
      }

      spots.forEach((spot, idx) => {
        const isActive = activeMapSpotId === spot.id
        const marker = new AMap.CircleMarker({
          center: [spot.lng, spot.lat],
          radius: isActive ? 10 : 8,
          strokeColor: '#ffffff',
          strokeWeight: 2,
          fillColor: isActive ? '#0f172a' : DAY_COLORS[(day - 1) % DAY_COLORS.length],
          fillOpacity: 0.96,
          zIndex: isActive ? 130 : 120,
        })
        marker.on('click', () => setActiveMapSpotId(spot.id))
        overlays.push(marker)

        const label = new AMap.Text({
          text: `D${day}-${idx + 1}`,
          position: [spot.lng, spot.lat],
          offset: new AMap.Pixel(10, -10),
          style: {
            border: 'none',
            background: '#ffffffee',
            padding: '2px 6px',
            borderRadius: '10px',
            color: '#1f2937',
            fontSize: '12px',
            fontWeight: '600',
          },
          zIndex: 140,
        })
        overlays.push(label)
      })
    }

    if (overlays.length > 0) {
      map.add(overlays)
      map.setFitView(overlays, false, [42, 42, 42, 42])
    } else if (citySpots.length > 0) {
      map.setCenter([citySpots[0].lng, citySpots[0].lat])
      map.setZoom(10)
    }

    amapOverlaysRef.current = overlays
  }, [mapReady, dayGroups, activeMapSpotId, citySpots])

  useEffect(() => {
    return () => {
      if (amapRef.current) {
        amapRef.current.destroy()
        amapRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    fetch('/api/health')
      .then(async (resp) => {
        if (!resp.ok) throw new Error(`health ${resp.status}`)
        const payload = (await resp.json()) as {
          ok?: boolean
          hasKey?: boolean
          hasSecurity?: boolean
        }
        setMapDiagnostics((prev) => ({
          ...prev,
          apiReachable: Boolean(payload.ok),
          apiHasKey: Boolean(payload.hasKey),
          apiHasSecurity: Boolean(payload.hasSecurity),
          apiMessage: payload.ok ? '正常' : '异常',
        }))
      })
      .catch((err: unknown) => {
        setMapDiagnostics((prev) => ({
          ...prev,
          apiReachable: false,
          apiHasKey: false,
          apiHasSecurity: false,
          apiMessage: err instanceof Error ? err.message : '请求失败',
        }))
      })
  }, [])

  const stepTitles: Record<1 | 2 | 3, string> = {
    1: '先选目的地与兴趣偏好',
    2: '再挑景点并确认地图顺序',
    3: '最后补充参数并生成路线',
  }
  const canGoNext = setupStep === 1 ? Boolean(mapCity.trim()) : mustVisitIds.length > 0
  const goStep = (step: 1 | 2 | 3, target?: 'top' | 'map' | 'budget' | 'fitness') => {
    setSetupStep(step)
    window.setTimeout(() => {
      if (target === 'budget') {
        budgetFieldRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        return
      }
      if (target === 'fitness') {
        fitnessFieldRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        return
      }
      if (target === 'map') {
        mapStepRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        return
      }
      topSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 0)
  }

  return (
    <div className="page home-page platform-home">
      <section className="platform-topbar">
        <div className="platform-title">
          <h1>游走 · 智能路线规划中心</h1>
          <p>规划优先，视频与社区作为灵感辅助</p>
        </div>
        <div className="platform-search">
          <input
            value={lines.split('\n').join(' ')}
            onChange={(e) => setLines(e.target.value.trim().split(/\s+/).join('\n'))}
            placeholder="输入关键词快速填充行程，例如：广州 塔 江边 夜景"
          />
          <button type="button" className="btn secondary" onClick={submit}>
            立即规划
          </button>
        </div>
      </section>

      <div className="platform-layout">
        <aside className="platform-sidebar">
          <h3>功能导航</h3>
          <button
            type="button"
            className={`side-item ${setupStep === 1 ? 'active' : ''}`}
            onClick={() => goStep(1, 'top')}
          >
            路线规划（核心）
          </button>
          <button
            type="button"
            className={`side-item ${setupStep === 2 ? 'active' : ''}`}
            onClick={() => goStep(2, 'map')}
          >
            地图选点
          </button>
          <button type="button" className="side-item" onClick={() => goStep(3, 'budget')}>
            预算评估
          </button>
          <button type="button" className="side-item" onClick={() => goStep(3, 'fitness')}>
            体力/安全建议
          </button>
          <button type="button" className="side-item" onClick={() => nav('/video')}>
            视频灵感（辅助）
          </button>
          <button type="button" className="side-item" onClick={() => nav('/community')}>
            路线广场
          </button>

          <div className="side-kpi-box">
            <p className="muted small">当前规划概览</p>
            <p>已选景点：{summary.selectedCount}</p>
            <p>预计游览：{summary.totalHours}h</p>
            <p>门票参考：¥{summary.totalTicket}</p>
          </div>
        </aside>

        <div className="platform-main">
          <section className="hero-panel" ref={topSectionRef}>
            <span className="pill">核心功能：路线规划</span>
            <h1>{stepTitles[setupStep]}</h1>
            <p className="lede">
              结合<strong>时间</strong>、<strong>预算</strong>、<strong>体力</strong>与<strong>兴趣标签</strong>，自动排列日程强度；附历史文化解读、实用提示与短片发现入口，并支持一键跳转地图导航。
            </p>
            <div className="hero-kpis">
              <div className="kpi-item">
                <span>已选景点</span>
                <strong>{summary.selectedCount}</strong>
              </div>
              <div className="kpi-item">
                <span>预计游览</span>
                <strong>{summary.totalHours}h</strong>
              </div>
              <div className="kpi-item">
                <span>门票参考</span>
                <strong>¥{summary.totalTicket}</strong>
              </div>
            </div>
          </section>
          <section className="setup-stepper">
            {[1, 2, 3].map((step) => (
              <button
                type="button"
                key={step}
                className={`step-tab ${setupStep === step ? 'active' : ''}`}
                onClick={() => setSetupStep(step as 1 | 2 | 3)}
              >
                <span className="step-index">{step}</span>
                {step === 1 ? '目的地与偏好' : step === 2 ? '景点与地图' : '参数与生成'}
              </button>
            ))}
          </section>

          {setupStep === 1 && (
            <section className="card step-card">
              <div className="step-card-grid">
                <div>
                  <h2>Step 1 · 选目的地</h2>
                  <p className="hint">先确定城市和想去方向，减少后续筛选成本。</p>
                  <label className="field">
                    <span>目的地城市</span>
                    <select
                      value={mapCity}
                      onChange={(e) => {
                        setMapCity(e.target.value)
                        setSpotKeyword('')
                        setDebouncedSpotKeyword('')
                        clearCitySearchState()
                      }}
                    >
                      {cityOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>全局搜索（跨城市）</span>
                    <div className="search-input-wrap">
                      <input
                        value={globalKeyword}
                        onChange={(e) => {
                          const next = e.target.value
                          setGlobalKeyword(next)
                          setActiveGlobalResult(0)
                          if (!next.trim()) clearRemoteSearchState()
                        }}
                        onKeyDown={onGlobalSearchKeyDown}
                        placeholder="输入城市/景点/关键词（支持拼音如 bj、xihu）"
                      />
                      {globalKeyword.trim() && (
                        <button
                          type="button"
                          className="clear-search-btn"
                          onClick={() => {
                            setGlobalKeyword('')
                            setActiveGlobalResult(0)
                            clearRemoteSearchState()
                          }}
                        >
                          清空
                        </button>
                      )}
                    </div>
                  </label>
                </div>
                <div className="step-side-card">
                  <h3>出行偏好（先选可提高推荐精度）</h3>
                  <div className="chip-grid">
                    {INTERESTS.map(({ id, label }) => (
                      <button
                        type="button"
                        key={id}
                        className={`chip ${interests.includes(id) ? 'on' : ''}`}
                        onClick={() => toggleInterest(id)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <p className="hint">已选 {interests.length} 个兴趣标签，可在后续步骤继续调整。</p>
                </div>
              </div>
              {globalKeyword.trim() && (
                <div className="global-search-panel">
                  {remoteSearching && <div className="map-empty">正在搜索高德地点...</div>}
                  {!remoteSearching && remoteSearchError && (
                    <div className="map-empty">高德搜索失败：{remoteSearchError}</div>
                  )}
                  {globalSpotResults.length > 0 ? (
                    globalSpotResults.map((s, idx) => (
                      <div
                        key={`global-${s.id}-${idx}`}
                        className={`global-search-item ${idx === clampedActiveGlobalResult ? 'active' : ''}`}
                        onMouseEnter={() => setActiveGlobalResult(idx)}
                      >
                        <div className="global-search-main">
                          <div className="global-search-head">
                            <strong>{s.spot.name}</strong>
                            <span className={`source-badge ${s.source}`}>
                              {s.source === 'amap' ? '高德实时' : '本地推荐'}
                            </span>
                          </div>
                          <span>
                            {s.spot.city} · {s.spot.summary}
                          </span>
                        </div>
                        <div className="global-search-actions">
                          <select
                            className="day-select global-day-select"
                            value={globalPickDayById[s.spot.id] ?? 1}
                            onChange={(e) =>
                              setGlobalPickDayById((prev) => ({
                                ...prev,
                                [s.spot.id]: Number(e.target.value),
                              }))
                            }
                          >
                            {Array.from({ length: Math.max(1, days) }, (_, i) => i + 1).map((d) => (
                              <option key={d} value={d}>
                                Day {d}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className={`mini-btn join-day-btn ${justJoinedSpotId === s.spot.id ? 'ok' : ''}`}
                            onClick={() => pickGlobalSpot(s.spot, globalPickDayById[s.spot.id] ?? 1)}
                          >
                            {justJoinedSpotId === s.spot.id ? '已加入' : '加入 Day'}
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    !remoteSearching && <div className="map-empty">高德暂无匹配结果，换个关键词试试</div>
                  )}
                </div>
              )}
              {joinTip && <div className="join-tip" role="status">{joinTip}</div>}
            </section>
          )}

          {setupStep === 2 && (
            <section className="card map-selector-card" ref={mapStepRef}>
              <div className="map-selector-left">
                <h2>Step 2 · 选景点与顺序</h2>
                <p className="hint">在当前城市内筛选景点并加入必去，右侧实时展示地图与按天顺序。</p>
                <label className="field">
                  <span>景点搜索（当前城市）</span>
                  <input
                    value={spotKeyword}
                    onChange={(e) => {
                      const next = e.target.value
                      setSpotKeyword(next)
                      if (!next.trim()) {
                        setDebouncedSpotKeyword('')
                        clearCitySearchState()
                      }
                    }}
                    placeholder="输入景点名/关键词（支持拼音如 gugong、ttgy）"
                  />
                </label>
                <div className="map-spot-grid">
                  {remoteCitySearching && <div className="map-empty">正在搜索本城市高德地点...</div>}
                  {!remoteCitySearching && remoteCitySearchError && (
                    <div className="map-empty">城市搜索失败：{remoteCitySearchError}</div>
                  )}
                  {filteredCitySpots.map((s) => {
                    const on = mustVisitIds.includes(s.id)
                    return (
                      <button
                        type="button"
                        key={s.id}
                        className={`map-spot-btn ${on ? 'on' : ''}`}
                        onClick={() => {
                          if (s.id.startsWith('ext-')) {
                            setCustomSpots((prev) => ({ ...prev, [s.id]: s }))
                          }
                          toggleMustVisit(s.id, on)
                        }}
                      >
                        <strong>{s.name}</strong>
                        <span>{s.summary}</span>
                      </button>
                    )
                  })}
                  {filteredCitySpots.length === 0 && (
                    <div className="map-empty">没找到匹配景点，换个关键词试试</div>
                  )}
                </div>
              </div>
              <div className="map-selector-right">
              <div className="map-frame-head">
                <h3>路线地图预览</h3>
                <div className="map-head-actions">
                  <button type="button" className="btn ghost compact" onClick={autoBalanceDays}>
                    一键均衡分天
                  </button>
                  <a
                    className="text-link"
                    href={amapMarkersUrl(mapPreviewSpots)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    在高德打开全屏 →
                  </a>
                </div>
              </div>
              <div className="day-legend">
                {Array.from({ length: Math.max(1, days) }, (_, i) => i + 1).map((d) => (
                  <span key={d} className="legend-item">
                    <i style={{ background: DAY_COLORS[(d - 1) % DAY_COLORS.length] }} />
                    Day {d}
                  </span>
                ))}
              </div>
              <div className="map-preview-frame interactive">
                <div ref={mapContainerRef} className="amap-host" />
                {mapError && <div className="map-overlay-tip error">{mapError}</div>}
                {!mapError && !mapReady && <div className="map-overlay-tip">地图加载中...</div>}
                {!mapError && mapReady && !hasMapNodes && (
                  <div className="map-overlay-tip">请选择景点以生成路线预览</div>
                )}
              </div>
              <div className="map-diag">
                <button
                  type="button"
                  className="linkish"
                  onClick={() => setShowMapDiagnostics((v) => !v)}
                >
                  {showMapDiagnostics ? '隐藏地图诊断' : '显示地图诊断'}
                </button>
                {showMapDiagnostics && (
                  <ul className="map-diag-list">
                    <li>当前域名：{mapDiagnostics.origin}</li>
                    <li>前端 Key：{mapDiagnostics.frontendKeyPresent ? '已配置' : '缺失'}</li>
                    <li>
                      前端安全密钥：{mapDiagnostics.frontendSecurityPresent ? '已配置' : '缺失'}
                    </li>
                    <li>后端健康：{mapDiagnostics.apiReachable ? '可访问' : '不可访问'}</li>
                    <li>后端 WebService Key：{mapDiagnostics.apiHasKey ? '已配置' : '缺失'}</li>
                    <li>
                      后端 WebService 安全密钥：
                      {mapDiagnostics.apiHasSecurity ? '已配置' : '缺失'}
                    </li>
                    <li>后端状态：{mapDiagnostics.apiMessage}</li>
                    <li>最近地图错误：{mapError ?? '无'}</li>
                  </ul>
                )}
              </div>
              <ul className="map-route-order">
                {dayGroups.map(([day, spots]) => {
                  const stat = dayStats.get(day)
                  const dayHours = stat ? Math.round((stat.minutes / 60) * 10) / 10 : 0
                  const overloaded = dayHours > hoursPerDay
                  return (
                    <li key={`day-${day}`} className="day-group-item">
                      <div className="day-group-head">
                        <span>Day {day}</span>
                        {stat && (
                          <span className={`day-metrics ${overloaded ? 'overloaded' : ''}`}>
                            {dayHours}h · ¥{stat.ticket}
                            {overloaded ? '（超出）' : ''}
                          </span>
                        )}
                      </div>
                      <ul className="day-group-list">
                        {spots.map((s) => (
                          <li
                            key={s.id}
                            className={`${activeMapSpotId === s.id ? 'active' : ''} ${justUpdatedSpotId === s.id ? 'updated' : ''}`.trim()}
                          >
                            <button
                              type="button"
                              className="linkish"
                              onClick={() => setActiveMapSpotId(s.id)}
                            >
                              {s.name}
                            </button>
                            {mustVisitIds.includes(s.id) && (
                              <span className="order-actions">
                                <select
                                  className="day-select"
                                  value={dayBySpotId[s.id] ?? 1}
                                  onChange={(e) => updateSpotDay(s, Number(e.target.value))}
                                >
                                  {Array.from({ length: Math.max(1, days) }, (_, i) => i + 1).map((d) => (
                                    <option key={d} value={d}>
                                      Day {d}
                                    </option>
                                  ))}
                                </select>
                                <button type="button" className="mini-btn" onClick={() => moveSpot(s.id, -1)}>
                                  ↑
                                </button>
                                <button type="button" className="mini-btn" onClick={() => moveSpot(s.id, 1)}>
                                  ↓
                                </button>
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </li>
                  )
                })}
              </ul>
              <p className="hint">可按 Day 分配景点并调整顺序，地图会按天分色连线。</p>
              {(step2Tip || step2Undo) && (
                <div className="join-tip step2-tip-row" role="status">
                  <span>{step2Tip ?? '已更新路线设置'}</span>
                  {step2Undo && (
                    <button type="button" className="linkish undo-btn" onClick={undoStep2LastAction}>
                      撤销
                    </button>
                  )}
                </div>
              )}
              </div>
            </section>
          )}

          {setupStep === 3 && (
            <section className="card form-card">
              <div className="form-grid-main">
                <div>
                  <h2>Step 3 · 行程参数</h2>
                  <p className="hint">补充时间、预算和体力参数，系统将生成更贴合你的路线。</p>
                  <textarea
                    className="input-area"
                    rows={5}
                    value={lines}
                    onChange={(e) => setLines(e.target.value)}
                    placeholder={'例如：\n故宫\n豫园\n大熊猫'}
                  />
                </div>

                <aside className="plan-summary-panel">
                  <h3>当前规划摘要</h3>
                  <ul>
                    <li>出行天数：{days} 天</li>
                    <li>每日可用：{hoursPerDay} 小时</li>
                    <li>预算档次：{budget === 'economy' ? '经济' : budget === 'comfort' ? '舒适' : '品质'}</li>
                    <li>体力强度：{fitness === 'light' ? '轻松' : fitness === 'moderate' ? '中等' : '充沛'}</li>
                    <li>兴趣标签：{interests.length} 个</li>
                  </ul>
                </aside>
              </div>

              <div className="grid-2">
                <label className="field">
                  <span>出行天数</span>
                  <input
                    type="number"
                    min={1}
                    max={14}
                    value={days}
                    onChange={(e) => setDays(Number(e.target.value))}
                  />
                </label>
                <label className="field">
                  <span>每日可用小时（大致）</span>
                  <input
                    type="number"
                    min={4}
                    max={12}
                    value={hoursPerDay}
                    onChange={(e) => setHoursPerDay(Number(e.target.value))}
                  />
                </label>
                <label className="field" ref={budgetFieldRef}>
                  <span>预算档次</span>
                  <select value={budget} onChange={(e) => setBudget(e.target.value as BudgetLevel)}>
                    <option value="economy">经济</option>
                    <option value="comfort">舒适</option>
                    <option value="premium">品质</option>
                  </select>
                </label>
                <label className="field" ref={fitnessFieldRef}>
                  <span>身体状况 / 体力</span>
                  <select
                    value={fitness}
                    onChange={(e) => setFitness(e.target.value as FitnessLevel)}
                  >
                    <option value="light">轻松（少步行、多休憩）</option>
                    <option value="moderate">中等</option>
                    <option value="strong">充沛（可高密度打卡）</option>
                  </select>
                </label>
              </div>
            </section>
          )}

          <section className="planner-actions-bar">
            <div className="hint">当前步骤：{stepTitles[setupStep]}</div>
            <div className="btn-row">
              {setupStep > 1 && (
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => setSetupStep((prev) => Math.max(1, prev - 1) as 1 | 2 | 3)}
                >
                  上一步
                </button>
              )}
              {setupStep < 3 ? (
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => setSetupStep((prev) => Math.min(3, prev + 1) as 1 | 2 | 3)}
                  disabled={!canGoNext}
                >
                  {setupStep === 1 ? '下一步：选景点' : '下一步：设参数'}
                </button>
              ) : (
                <button type="button" className="btn primary" onClick={submit}>
                  生成多套路线
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

function matchesSpotQuery(spot: Spot, q: string) {
  if (!q) return true
  const cityAliases = CITY_PINYIN_ALIASES[spot.city] ?? []
  const spotAliases = SPOT_PINYIN_ALIASES[spot.id] ?? []
  const tags = spot.tags.join(' ')
  const haystacks = [
    spot.name.toLowerCase(),
    spot.city.toLowerCase(),
    spot.summary.toLowerCase(),
    tags.toLowerCase(),
    ...cityAliases,
    ...spotAliases,
  ]
  return haystacks.some((x) => x.includes(q))
}

function adaptPlaceToSpot(place: AmapPlaceCandidate): Spot {
  const city = place.city || '未知城市'
  const district = place.district ? `${place.district}` : ''
  const address = place.address ? `${place.address}` : ''
  const summary = [district, address].filter(Boolean).join(' · ') || '来自高德实时搜索结果'
  return {
    id: `ext-${place.id}`,
    name: place.name,
    city,
    summary,
    history: '该地点由高德地图实时检索获得，建议到达前查看开放时间与现场指引。',
    tags: ['photo'],
    viral: false,
    visitMinutes: 90,
    ticketYuan: 0,
    lat: place.lat,
    lng: place.lng,
    coverGradient: 'linear-gradient(135deg,#0f766e,#0ea5e9,#93c5fd)',
  }
}
