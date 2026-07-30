import { Link, Outlet } from 'react-router-dom'

export function Layout() {
  return (
    <div className="app-shell">
      <header className="top-nav">
        <Link to="/" className="brand">
          <span className="brand-mark">游</span>
          <span className="brand-text">游走</span>
        </Link>
        <nav className="nav-links">
          <Link to="/">路线规划（核心）</Link>
          <Link to="/community">路线广场</Link>
          <Link to="/video">视频灵感（辅助）</Link>
        </nav>
      </header>
      <main className="main-area">
        <Outlet />
      </main>
      <footer className="site-footer">
        <p>游走 · 以路线规划为核心，视频与社区为辅助（演示版数据为示例，出行请以官方信息为准）</p>
      </footer>
    </div>
  )
}
