import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import UnLoopBuddy from './UnLoopBuddy'
import './AppLayout.css'

const menuItems = [
  { icon: '⌂', label: 'Dashboard', path: '/dashboard' },
  { icon: '♡', label: 'Daily Check-in', path: '/daily-checkin' },
  { icon: '◷', label: 'My Progress', path: '/my-progress' },
  { icon: '▤', label: 'Community Stories', path: '/community-stories' },
  { icon: '♧', label: 'Personal Connections', path: '/connections' },
  { icon: '◌', label: 'Buddy Groups', path: '/buddy-groups' },
  { icon: '✧', label: 'Challenges', path: '/dashboard#daily-missions' },
  { icon: '↗', label: 'Prevention Simulator', path: '/prevention-simulator' },
  { icon: '✦', label: 'Recommendations', path: '/recommendations' },
  { icon: '♡', label: 'Trusted Resources', path: '/trusted-resources' },
  { icon: '⚙', label: 'Settings', path: '/settings' }
]

function AppLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const [logoutError, setLogoutError] = useState('')
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const sidebarCloseTimer = useRef(null)

  useEffect(
    () => () => {
      if (sidebarCloseTimer.current !== null) {
        window.clearTimeout(sidebarCloseTimer.current)
      }
    },
    []
  )

  function clearSidebarCloseTimer() {
    if (sidebarCloseTimer.current !== null) {
      window.clearTimeout(sidebarCloseTimer.current)
      sidebarCloseTimer.current = null
    }
  }

  function openSidebar() {
    clearSidebarCloseTimer()
    setIsSidebarOpen(true)
  }

  function closeSidebar() {
    clearSidebarCloseTimer()
    setIsSidebarOpen(false)
  }

  function scheduleSidebarClose() {
    clearSidebarCloseTimer()
    sidebarCloseTimer.current = window.setTimeout(() => {
      sidebarCloseTimer.current = null
      setIsSidebarOpen(false)
    }, 275)
  }

  function handleLogoMouseEnter() {
    if (window.matchMedia('(hover: hover)').matches) openSidebar()
  }

  function handleSidebarMouseLeave() {
    if (window.matchMedia('(hover: hover)').matches) {
      scheduleSidebarClose()
    }
  }

  function handleLogoClick() {
    if (window.matchMedia('(hover: none)').matches) {
      setIsSidebarOpen((isOpen) => !isOpen)
    } else {
      openSidebar()
    }
  }

  async function handleLogout() {
    setLogoutError('')
    const { error } = await supabase.auth.signOut()

    if (error) {
      setLogoutError('Unable to log out. Please try again.')
    } else {
      navigate('/login', { replace: true })
    }
  }

  return (
    <div className="app-layout flex h-screen min-h-0 overflow-hidden bg-[#F6F2EC] text-[#493B32]">
      <button
        type="button"
        className={`app-sidebar-backdrop${isSidebarOpen ? ' is-open' : ''}`}
        aria-label="Close navigation menu"
        aria-hidden={!isSidebarOpen}
        inert={!isSidebarOpen}
        tabIndex={isSidebarOpen ? 0 : -1}
        onClick={closeSidebar}
      />

      <button
        type="button"
        className={`app-sidebar-logo-trigger unloop-collapsed-trigger${isSidebarOpen ? ' is-open' : ''}`}
        aria-label="Open navigation menu"
        aria-controls="app-sidebar-menu"
        aria-expanded={isSidebarOpen}
        aria-hidden={isSidebarOpen}
        tabIndex={isSidebarOpen ? -1 : 0}
        title="Open navigation menu"
        onMouseEnter={handleLogoMouseEnter}
        onMouseLeave={handleSidebarMouseLeave}
        onClick={handleLogoClick}
      >
        <img src="/favicon.svg" alt="" />
      </button>

      <aside
        id="app-sidebar-menu"
        aria-hidden={!isSidebarOpen}
        inert={!isSidebarOpen}
        onMouseEnter={clearSidebarCloseTimer}
        onMouseLeave={handleSidebarMouseLeave}
        className={`app-sidebar flex shrink-0 flex-col overflow-hidden px-5 text-white${isSidebarOpen ? ' is-open' : ''}`}
      >
        <div className="app-sidebar-header shrink-0 pt-5 md:pt-7">
          <div className="app-sidebar-brand-row">
            <Link
              to="/dashboard"
              onClick={closeSidebar}
              className="mb-7 block text-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E9DED2] md:mb-10"
            >
              <img
                src="/favicon.svg"
                alt=""
                className="mx-auto mb-2 h-10 w-10"
              />
              <h1 className="text-3xl font-bold tracking-wide">UnLoop</h1>
              <p className="mt-1 text-sm text-[#E9DED2]">
                Break the Cycle. Build Your Future.
              </p>
            </Link>
            <button
              type="button"
              className="app-sidebar-close"
              aria-label="Close navigation menu"
              onClick={closeSidebar}
            >
              ×
            </button>
          </div>

          <div className="mb-5 border-t border-white/20 md:mb-7" />
        </div>

        <nav
          aria-label="Main menu"
          className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pb-3"
        >
          <p className="mb-5 shrink-0 px-2 text-xs tracking-[3px] text-[#D9C5AD]">
            MAIN MENU
          </p>
          {menuItems.map((item) => {
            const isChallenges = item.label === 'Challenges'
            const isActive = isChallenges
              ? location.pathname === '/dashboard' &&
                location.hash === '#daily-missions'
              : item.path === '/dashboard'
                ? location.pathname === '/dashboard' &&
                  location.hash !== '#daily-missions'
              : item.path === '/buddy-groups'
                ? location.pathname.startsWith('/buddy-groups')
                : location.pathname === item.path

            return (
              <Link
                key={item.label}
                to={item.path}
                onClick={closeSidebar}
                aria-current={isActive ? 'page' : undefined}
                title={item.label}
                className={`flex w-full shrink-0 items-center justify-start gap-4 rounded-2xl px-4 py-3 text-left text-sm transition ${
                  isActive
                    ? 'bg-[#F6EBDD] text-[#493B32] shadow-md'
                    : 'text-[#F5EBDD] hover:bg-white/10'
                }`}
              >
                <span className="shrink-0 text-2xl">{item.icon}</span>
                <span className="min-w-0 whitespace-normal break-words font-medium">
                  {item.label}
                </span>
              </Link>
            )
          })}
        </nav>

        <div className="shrink-0 border-t border-white/10 px-4 py-3">
          {logoutError && (
            <p
              className="mb-3 text-center text-xs text-[#F5C8B9] md:text-left"
              role="alert"
            >
              {logoutError}
            </p>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="w-full rounded-2xl border border-[#B99C7D] py-3 text-sm transition hover:bg-white/10"
            title="Log out"
          >
            <span aria-hidden="true">↪</span>
            <span>&nbsp; Log out</span>
          </button>
        </div>
      </aside>

      <main
        className="app-main min-h-0 min-w-0 flex-1 overflow-y-auto"
        onClick={closeSidebar}
      >
        <Outlet />
      </main>
      <UnLoopBuddy />
    </div>
  )
}

export default AppLayout
