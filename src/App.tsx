import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { CommunityPage } from './pages/CommunityPage'
import { HomePage } from './pages/HomePage'
import { PlanDetailPage } from './pages/PlanDetailPage'
import { PlansPage } from './pages/PlansPage'
import { VideoRoutePage } from './pages/VideoRoutePage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/video" element={<VideoRoutePage />} />
          <Route path="/plans" element={<PlansPage />} />
          <Route path="/plan/:id" element={<PlanDetailPage />} />
          <Route path="/community" element={<CommunityPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
