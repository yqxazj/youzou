export type FitnessLevel = 'light' | 'moderate' | 'strong'
export type BudgetLevel = 'economy' | 'comfort' | 'premium'
export type InterestTag =
  | 'culture'
  | 'food'
  | 'photo'
  | 'nature'
  | 'family'
  | 'nightlife'

export interface UserPreferences {
  /** 出行天数 */
  days: number
  /** 每日大致可用小时（不含休息） */
  hoursPerDay: number
  budget: BudgetLevel
  fitness: FitnessLevel
  interests: InterestTag[]
  /** 必去景点 id */
  mustVisitIds: string[]
}

export interface Spot {
  id: string
  name: string
  city: string
  /** 简介 */
  summary: string
  /** 历史文化长文 */
  history: string
  tags: InterestTag[]
  /** 是否网红打卡向 */
  viral: boolean
  /** 建议游览分钟 */
  visitMinutes: number
  /** 门票参考价（元/人） */
  ticketYuan: number
  lat: number
  lng: number
  /** 封面图（可用渐变占位） */
  coverGradient: string
}

export interface DayPlan {
  dayIndex: number
  spots: Spot[]
  /** 当日步行强度 1-5 */
  walkLoad: number
  notes: string[]
}

export interface CostBreakdown {
  tickets: number
  meals: number
  transport: number
  lodging: number
  misc: number
  total: number
}

export interface TravelAdvice {
  weather: string
  traffic: string
  lodging: string
  safety: string
}

export interface PlannedRoute {
  id: string
  title: string
  style: 'culture' | 'relax' | 'viral'
  description: string
  days: DayPlan[]
  cost: CostBreakdown
  advice: TravelAdvice
  /** 与用户兴趣匹配度 0-100 */
  matchScore: number
}

export interface SharedRoute {
  id: string
  title: string
  author: string
  createdAt: string
  likes: number
  ratingSum: number
  ratingCount: number
  /** 入选「最受喜爱」 */
  featured: boolean
  snapshot: PlannedRoute
}
