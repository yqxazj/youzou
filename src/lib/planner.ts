import type {
  BudgetLevel,
  CostBreakdown,
  DayPlan,
  FitnessLevel,
  InterestTag,
  PlannedRoute,
  Spot,
  TravelAdvice,
  UserPreferences,
} from '../types'

const budgetMeal: Record<BudgetLevel, number> = {
  economy: 80,
  comfort: 150,
  premium: 280,
}

const budgetLodging: Record<BudgetLevel, number> = {
  economy: 200,
  comfort: 400,
  premium: 900,
}

const fitnessMaxMinutes: Record<FitnessLevel, number> = {
  light: 360,
  moderate: 480,
  strong: 600,
}

function scoreSpot(
  spot: Spot,
  interests: InterestTag[],
  style: PlannedRoute['style'],
): number {
  let score = 0
  for (const t of spot.tags) {
    if (interests.includes(t)) score += 3
  }
  if (style === 'culture' && spot.tags.includes('culture')) score += 5
  if (style === 'viral' && spot.viral) score += 4
  if (style === 'relax' && spot.tags.includes('nature')) score += 3
  if (style === 'relax' && spot.visitMinutes <= 120) score += 2
  return score
}

function sortSpotsForStyle(
  spots: Spot[],
  style: PlannedRoute['style'],
  interests: InterestTag[],
): Spot[] {
  const cityOrder = (a: Spot, b: Spot) => a.city.localeCompare(b.city, 'zh')
  return [...spots].sort((a, b) => {
    const diff = scoreSpot(b, interests, style) - scoreSpot(a, interests, style)
    if (diff !== 0) return diff
    return cityOrder(a, b)
  })
}

function splitIntoDays(
  ordered: Spot[],
  days: number,
  maxDailyMinutes: number,
): DayPlan[] {
  const perDay: Spot[][] = Array.from({ length: days }, () => [])
  let d = 0
  let used = 0

  for (const spot of ordered) {
    while (d < days && used + spot.visitMinutes > maxDailyMinutes && perDay[d].length > 0) {
      d += 1
      used = 0
    }
    if (d >= days) {
      perDay[days - 1].push(spot)
      continue
    }
    perDay[d].push(spot)
    used += spot.visitMinutes
  }

  return perDay.map((spots, i) => {
    const walkLoad = Math.min(
      5,
      Math.ceil(
        spots.reduce((m, s) => m + s.visitMinutes, 0) / (maxDailyMinutes / 5),
      ),
    )
    const notes: string[] = []
    if (spots.some((s) => s.visitMinutes >= 180)) {
      notes.push('当日含大体量景区，建议午间安排休息或简餐。')
    }
    if (spots.length >= 4) {
      notes.push('景点较密，可使用网约车/地铁减少步行换乘压力。')
    }
    return { dayIndex: i + 1, spots, walkLoad, notes }
  })
}

function estimateCost(
  allSpots: Spot[],
  days: number,
  budget: BudgetLevel,
): CostBreakdown {
  const tickets = allSpots.reduce((s, x) => s + x.ticketYuan, 0)
  const meals = budgetMeal[budget] * days
  const lodging = budgetLodging[budget] * Math.max(0, days - 1)
  const transport = 40 * days + allSpots.length * 25
  const misc = 80 * days
  const total = tickets + meals + transport + lodging + misc
  return { tickets, meals, transport, lodging, misc, total }
}

function buildAdvice(cities: string[], fitness: FitnessLevel): TravelAdvice {
  const uniq = [...new Set(cities)]
  const weather = `「${uniq.join('、')}」行前请查看中央气象台或当地气象局 7 日预报，备好雨具与分层穿衣；山区与湖区注意昼夜温差。`
  const traffic = `热门城市地铁+网约车组合较省心；节假日高速可能拥堵，若跨城移动建议预留缓冲时间并优先高铁。`
  const lodging = `尽量靠近地铁沿线或次日首站景区，减少早高峰折返；预订前阅读近半年真实评价并确认退改政策。`
  const safety =
    fitness === 'light'
      ? '您选择了较低运动强度：请避免「特种兵」式排期，台阶多的景区可拆到两天或借助观光车/缆车。'
      : '注意补水与防晒，长时间步行选择舒适鞋履；夜间避免偏僻小巷单独行动。'
  return { weather, traffic, lodging, safety }
}

function matchScore(
  spots: Spot[],
  interests: InterestTag[],
  style: PlannedRoute['style'],
): number {
  if (spots.length === 0) return 0
  const raw = spots.reduce((a, s) => a + scoreSpot(s, interests, style), 0)
  return Math.min(100, Math.round((raw / (spots.length * 8)) * 100))
}

export function planRoutes(
  selectedSpots: Spot[],
  prefs: UserPreferences,
): PlannedRoute[] {
  if (selectedSpots.length === 0) return []

  const maxDaily = Math.min(
    prefs.hoursPerDay * 60,
    fitnessMaxMinutes[prefs.fitness],
  )

  const styles: PlannedRoute['style'][] = ['culture', 'relax', 'viral']
  const titles: Record<PlannedRoute['style'], string> = {
    culture: '文化深读线',
    relax: '轻松慢游线',
    viral: '网红打卡线',
  }
  const desc: Record<PlannedRoute['style'], string> = {
    culture: '优先博物馆、园林与历史建筑，节奏偏知识向。',
    relax: '控制单日总时长，穿插自然景观与休憩点。',
    viral: '侧重高人气出片点与美食街区，适合社交分享。',
  }

  const routes: PlannedRoute[] = []

  for (const style of styles) {
    const ordered = sortSpotsForStyle(selectedSpots, style, prefs.interests)
    const days = splitIntoDays(ordered, prefs.days, maxDaily)
    const flat = days.flatMap((d) => d.spots)
    const cities = flat.map((s) => s.city)
    const route: PlannedRoute = {
      id: `${style}-${flat.map((s) => s.id).join('-')}`,
      title: titles[style],
      style,
      description: desc[style],
      days,
      cost: estimateCost(flat, prefs.days, prefs.budget),
      advice: buildAdvice(cities, prefs.fitness),
      matchScore: matchScore(flat, prefs.interests, style),
    }
    routes.push(route)
  }

  return routes
}
