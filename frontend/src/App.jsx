
import { Routes, Route, Navigate } from 'react-router-dom'

import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import DailyCheckin from './pages/DailyCheckin'
import CommunityStories from './pages/CommunityStories'
import Connections from './pages/Connections'
import MyProgress from './pages/MyProgress'
import PreventionSimulator from './pages/PreventionSimulator'
import Recommendations from './pages/Recommendations'
import TrustedResources from './pages/TrustedResources'
import Settings from './pages/Settings'
import BuddyGroups from './pages/BuddyGroups'
import GroupChat from './pages/GroupChat'
import AppLayout from './components/AppLayout'

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<AppLayout />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/daily-checkin" element={<DailyCheckin />} />
        <Route path="/community-stories" element={<CommunityStories />} />
        <Route path="/connections" element={<Connections />} />
        <Route path="/my-progress" element={<MyProgress />} />
        <Route path="/prevention-simulator" element={<PreventionSimulator />} />
        <Route path="/recommendations" element={<Recommendations />} />
        <Route path="/trusted-resources" element={<TrustedResources />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/buddy-groups" element={<BuddyGroups />} />
        <Route path="/buddy-groups/:groupId/chat" element={<GroupChat />} />
      </Route>
    </Routes>
  )
}

export default App
