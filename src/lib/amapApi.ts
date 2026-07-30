export interface AmapWeatherLive {
  province: string
  city: string
  weather: string
  temperature: string
  winddirection: string
  windpower: string
  humidity: string
  reporttime: string
}

interface AmapWeatherResponse {
  status?: string
  info?: string
  lives?: AmapWeatherLive[]
}

interface AmapPlacePoi {
  id?: string
  name?: string
  address?: string
  pname?: string
  cityname?: string
  adname?: string
  location?: string
}

interface AmapPlaceSearchResponse {
  status?: string
  info?: string
  pois?: AmapPlacePoi[]
}

export interface AmapPlaceCandidate {
  id: string
  name: string
  city: string
  district: string
  address: string
  lat: number
  lng: number
}

export async function fetchCityWeather(city: string): Promise<AmapWeatherLive | null> {
  const q = city.trim()
  if (!q) return null
  const resp = await fetch(`/api/amap/weather?city=${encodeURIComponent(q)}`)
  if (!resp.ok) {
    throw new Error(`weather request failed: ${resp.status}`)
  }
  const payload = (await resp.json()) as { ok?: boolean; data?: AmapWeatherResponse }
  const data = payload.data
  if (!payload.ok || !data || data.status !== '1') {
    return null
  }
  return data.lives?.[0] ?? null
}

export async function searchAmapPlaces(
  keywords: string,
  opts?: { city?: string; citylimit?: boolean },
): Promise<AmapPlaceCandidate[]> {
  const q = keywords.trim()
  if (!q) return []
  const params = new URLSearchParams({ keywords: q })
  if (opts?.city?.trim()) params.set('city', opts.city.trim())
  if (opts?.citylimit) params.set('citylimit', 'true')
  const resp = await fetch(`/api/amap/place-search?${params.toString()}`)
  if (!resp.ok) {
    throw new Error(`place search request failed: ${resp.status}`)
  }
  const payload = (await resp.json()) as { ok?: boolean; data?: AmapPlaceSearchResponse }
  const data = payload.data
  if (!payload.ok || !data || data.status !== '1') return []
  return (data.pois ?? [])
    .map((poi) => {
      const [lngRaw, latRaw] = String(poi.location ?? '').split(',')
      const lng = Number(lngRaw)
      const lat = Number(latRaw)
      if (!Number.isFinite(lng) || !Number.isFinite(lat) || !poi.name) return null
      return {
        id: String(poi.id ?? `${poi.name}-${lng}-${lat}`),
        name: String(poi.name),
        city: String(poi.cityname ?? ''),
        district: String(poi.adname ?? ''),
        address: String(poi.address ?? ''),
        lat,
        lng,
      } satisfies AmapPlaceCandidate
    })
    .filter((x): x is AmapPlaceCandidate => Boolean(x))
}
