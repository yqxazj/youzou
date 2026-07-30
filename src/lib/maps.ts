import type { Spot } from '../types'

export const amapConfig = {
  key: import.meta.env.VITE_AMAP_KEY ?? '',
  securityJsCode: import.meta.env.VITE_AMAP_SECURITY_JS_CODE ?? '',
}

/** 高德地图网页导航（驾车）到第一个点；多点多用「路线规划」页自行添加 */
export function amapRouteUrl(spots: Spot[]): string {
  if (spots.length === 0) return 'https://uri.amap.com/marker'
  const [first] = spots
  const name = encodeURIComponent(first.name)
  return `https://uri.amap.com/navigation?to=${first.lng},${first.lat},${name}&mode=car&policy=1&src=mypage&coordinate=gaode&callnative=0`
}

/** 高德多点标注（便于用户自行连线规划） */
export function amapMarkersUrl(spots: Spot[]): string {
  if (spots.length === 0) return 'https://uri.amap.com/marker'
  const markers = spots
    .map((s, i) => `${s.lng},${s.lat},${encodeURIComponent(String(i + 1) + '.' + s.name)}`)
    .join('|')
  return `https://uri.amap.com/marker?position=${spots[0].lng},${spots[0].lat}&name=${encodeURIComponent(spots[0].name)}&src=mypage&coordinate=gaode&callnative=0&markers=${markers}`
}

export function bilibiliVideoSearchUrl(keyword: string): string {
  return `https://search.bilibili.com/all?keyword=${encodeURIComponent(keyword + ' 旅游 短片')}`
}
