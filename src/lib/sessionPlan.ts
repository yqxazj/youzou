import type { PlannedRoute, UserPreferences } from '../types'

const INPUT_KEY = 'youzou_plan_input_v1'
const ROUTES_KEY = 'youzou_last_routes_v1'

export type StoredPlanInput = { lines: string[]; prefs: UserPreferences }

export function savePlanInput(input: StoredPlanInput) {
  sessionStorage.setItem(INPUT_KEY, JSON.stringify(input))
}

export function loadPlanInput(): StoredPlanInput | null {
  try {
    const raw = sessionStorage.getItem(INPUT_KEY)
    if (!raw) return null
    return JSON.parse(raw) as StoredPlanInput
  } catch {
    return null
  }
}

export function saveLastRoutes(routes: PlannedRoute[]) {
  sessionStorage.setItem(ROUTES_KEY, JSON.stringify(routes))
}

export function loadRouteById(id: string): PlannedRoute | null {
  try {
    const raw = sessionStorage.getItem(ROUTES_KEY)
    if (!raw) return null
    const routes = JSON.parse(raw) as PlannedRoute[]
    return routes.find((r) => r.id === id) ?? null
  } catch {
    return null
  }
}
