import { amapConfig } from './maps'

declare global {
  interface Window {
    AMap?: unknown
    __youzouAmapInit__?: () => void
    _AMapSecurityConfig?: {
      securityJsCode?: string
    }
  }
}

let amapLoaderPromise: Promise<unknown> | null = null

export function loadAmapJsApi(): Promise<unknown> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('AMap can only load in browser'))
  }

  if (window.AMap) return Promise.resolve(window.AMap)
  if (amapLoaderPromise) return amapLoaderPromise

  const { key, securityJsCode } = amapConfig
  if (!key) return Promise.reject(new Error('缺少 VITE_AMAP_KEY'))

  if (securityJsCode) {
    window._AMapSecurityConfig = { securityJsCode }
  }

  amapLoaderPromise = new Promise((resolve, reject) => {
    const timeoutMs = 10000
    let done = false
    const finish = (ok: boolean, payload?: unknown) => {
      if (done) return
      done = true
      window.clearTimeout(timeout)
      window.__youzouAmapInit__ = undefined
      if (ok) resolve(payload)
      else {
        amapLoaderPromise = null
        reject(payload instanceof Error ? payload : new Error('高德地图加载失败'))
      }
    }
    const timeout = window.setTimeout(() => {
      finish(
        false,
        new Error('高德地图加载超时，请检查网络或 key 的域名白名单配置'),
      )
    }, timeoutMs)
    window.__youzouAmapInit__ = () => {
      if (!window.AMap) {
        finish(false, new Error('高德地图对象初始化失败'))
        return
      }
      finish(true, window.AMap)
    }
    const script = document.createElement('script')
    // 1.4.15 uses 2D tile rendering and is more stable
    // in some embedded webviews where v2 WebGL base layer fails.
    script.src = `https://webapi.amap.com/maps?v=1.4.15&key=${encodeURIComponent(key)}&callback=__youzouAmapInit__`
    script.async = true
    script.onerror = () => finish(false, new Error('高德地图 JSAPI 脚本加载失败'))
    document.head.appendChild(script)
  })

  return amapLoaderPromise
}
