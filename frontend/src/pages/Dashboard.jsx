
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'

function getTodayDate() {
  const date = new Date()
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function formatDate(value) {
  if (!value) return 'Date unavailable'

  const date =
    value.length === 10 ? new Date(`${value}T00:00:00`) : new Date(value)

  if (Number.isNaN(date.getTime())) return 'Date unavailable'

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })
}

function getBadgeIcon(iconName) {
  const icons = {
    star: '✦',
    award: '✧',
    heart: '♡',
    focus: '◎',
    streak: '◷',
    sparkles: '✦'
  }

  return icons[iconName?.toLowerCase()] || '✦'
}

async function fetchUserMissions(userId) {
  const pageSize = 500
  const missions = []
  let offset = 0

  while (true) {
    const result = await supabase
      .from('user_missions')
      .select('id, mission_id, completed_date, xp_earned, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + pageSize - 1)

    if (result.error) return result

    missions.push(...(result.data || []))
    if ((result.data || []).length < pageSize) {
      return { data: missions, error: null }
    }

    offset += pageSize
  }
}

async function fetchDashboardData(userId) {
  const [
    profileResult,
    checkinResult,
    missionsResult,
    missionsResultForUser,
    badgesResult,
    userBadgesResult
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select('full_name')
      .eq('id', userId)
      .maybeSingle(),
    supabase
      .from('wellbeing_checkins')
      .select('id, checkin_date, mood_score, created_at', { count: 'exact' })
      .eq('user_id', userId)
      .order('checkin_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(5),
    supabase
      .from('missions')
      .select('id, title, description, xp_reward, category, is_active, created_at')
      .order('created_at', { ascending: false }),
    fetchUserMissions(userId),
    supabase
      .from('badges')
      .select('id, title, description, icon_name, xp_requirement')
      .order('xp_requirement', { ascending: true }),
    supabase
      .from('user_badges')
      .select('badge_id, unlocked_at')
      .eq('user_id', userId)
      .order('unlocked_at', { ascending: false })
  ])

  return {
    profile: profileResult.data,
    checkins: checkinResult.data || [],
    checkinCount: checkinResult.count || 0,
    missions: missionsResult.data || [],
    userMissions: missionsResultForUser.data || [],
    badges: badgesResult.data || [],
    userBadges: userBadgesResult.data || [],
    errors: {
      profile: profileResult.error,
      checkins: checkinResult.error,
      missions: missionsResult.error,
      userMissions: missionsResultForUser.error,
      badges: badgesResult.error,
      userBadges: userBadgesResult.error
    }
  }
}

const menuItems = [
  { icon: '⌂', label: 'Dashboard', path: '/dashboard' },
  { icon: '♡', label: 'Daily Check-in', path: '/daily-checkin' },
  { icon: '◷', label: 'My Progress', path: '/my-progress' },
  { icon: '▤', label: 'Community Stories', path: '/community-stories' },
  { icon: '♧', label: 'Personal Connections', path: '/connections' },
  { icon: '◌', label: 'Buddy Groups', path: '/buddy-groups' },
  { icon: '✧', label: 'Challenges', path: '#daily-missions' },
  { icon: '↗', label: 'Prevention Simulator', path: '/prevention-simulator' },
  { icon: '✦', label: 'Recommendations', path: '/recommendations' },
  { icon: '♡', label: 'Trusted Resources', path: '/trusted-resources' },
  { icon: '⚙', label: 'Settings', path: '/settings' }
]

const quickActions = [
  {
    icon: '♡',
    title: 'Daily Check-in',
    description: 'Reflect on your day',
    color: 'bg-[#E8E9DD]',
    iconColor: 'text-[#687C70]',
    path: '/daily-checkin'
  },
  {
    icon: '▤',
    title: 'Read Stories',
    description: 'Get inspired',
    color: 'bg-[#EEE7D9]',
    iconColor: 'text-[#82684D]',
    path: '/community-stories'
  },
  {
    icon: '♧',
    title: 'Join Community',
    description: "You're not alone",
    color: 'bg-[#E8E3DD]',
    iconColor: 'text-[#493B32]',
    path: '/connections'
  },
  {
    icon: '◎',
    title: 'Explore Recommendations',
    description: 'Find a manageable next step',
    color: 'bg-[#F2E1D1]',
    iconColor: 'text-[#A47748]',
    path: '/recommendations'
  }
]

function Dashboard() {
  const [userName, setUserName] = useState('')
  const [userId, setUserId] = useState('')
  const [dashboardData, setDashboardData] = useState({
    checkins: [],
    checkinCount: 0,
    missions: [],
    userMissions: [],
    badges: [],
    userBadges: []
  })
  const [dashboardErrors, setDashboardErrors] = useState({})
  const [loading, setLoading] = useState(true)
  const [completingMissionId, setCompletingMissionId] = useState(null)
  const [message, setMessage] = useState(null)
  const [refreshVersion, setRefreshVersion] = useState(0)
  const navigate = useNavigate()

  useEffect(() => {
    let isActive = true

    async function loadDashboard() {
      try {
        const {
          data: { user },
          error: userError
        } = await supabase.auth.getUser()

        if (!isActive) return

        if (userError || !user) {
          navigate('/login', { replace: true })
          return
        }

        const data = await fetchDashboardData(user.id)
        if (!isActive) return

        setUserId(user.id)
        setUserName(
          user.user_metadata?.full_name ||
            data.profile?.full_name ||
            user.email?.split('@')[0] ||
            'there'
        )
        setDashboardData({
          checkins: data.checkins,
          checkinCount: data.checkinCount,
          missions: data.missions,
          userMissions: data.userMissions,
          badges: data.badges,
          userBadges: data.userBadges
        })
        setDashboardErrors(data.errors)
      } catch {
        if (isActive) {
          setMessage({
            type: 'error',
            text: 'We couldn’t refresh your Dashboard. Please try again.'
          })
        }
      } finally {
        if (isActive) setLoading(false)
      }
    }

    loadDashboard()

    return () => {
      isActive = false
    }
  }, [navigate, refreshVersion])

  async function handleLogout() {
    const { error } = await supabase.auth.signOut()

    if (error) {
      setMessage({
        type: 'error',
        text: 'Unable to log out. Please try again.'
      })
    } else {
      navigate('/login', { replace: true })
    }
  }

  async function handleCompleteMission(mission) {
    if (!userId || completingMissionId) return

    const alreadyCompletedToday = dashboardData.userMissions.some(
      (entry) =>
        entry.mission_id === mission.id &&
        entry.completed_date === getTodayDate()
    )

    if (alreadyCompletedToday) {
      setMessage({
        type: 'info',
        text: 'You’ve already completed this mission today. Come back tomorrow!'
      })
      return
    }

    setCompletingMissionId(mission.id)
    setMessage(null)

    try {
      const { data: existingCompletion, error: lookupError } = await supabase
        .from('user_missions')
        .select('id')
        .eq('user_id', userId)
        .eq('mission_id', mission.id)
        .eq('completed_date', getTodayDate())
        .maybeSingle()

      if (lookupError) {
        setMessage({
          type: 'error',
          text: 'We couldn’t verify today’s mission status. Please try again.'
        })
        return
      }

      if (existingCompletion) {
        setRefreshVersion((version) => version + 1)
        setMessage({
          type: 'info',
          text: 'You’ve already completed this mission today.'
        })
        return
      }

      const { error } = await supabase.from('user_missions').insert({
        user_id: userId,
        mission_id: mission.id
      })

      if (error?.code === '23505') {
        setRefreshVersion((version) => version + 1)
        setMessage({
          type: 'info',
          text: 'This mission has already been completed today.'
        })
      } else if (error) {
        setMessage({
          type: 'error',
          text: 'We couldn’t mark that mission complete. Please try again.'
        })
      } else {
        setRefreshVersion((version) => version + 1)
        setMessage({
          type: 'success',
          text: 'Mission completed! Your Dashboard is refreshing.'
        })
      }
    } catch {
      setMessage({
        type: 'error',
        text: 'We couldn’t mark that mission complete. Please try again.'
      })
    } finally {
      setCompletingMissionId(null)
    }
  }

  const activeMissions = dashboardData.missions.filter(
    (mission) => mission.is_active
  )
  const completedMissionIds = new Set(
    dashboardData.userMissions
      .filter((entry) => entry.completed_date === getTodayDate())
      .map((entry) => entry.mission_id)
  )
  const completedTodayCount = activeMissions.filter((mission) =>
    completedMissionIds.has(mission.id)
  ).length
  const pendingTodayCount = activeMissions.length - completedTodayCount
  const totalXp = dashboardData.userMissions.reduce(
    (total, entry) => total + (Number(entry.xp_earned) || 0),
    0
  )
  const earnedBadgeIds = new Set(
    dashboardData.userBadges.map((entry) => entry.badge_id)
  )
  const earnedBadges = dashboardData.badges.filter((badge) =>
    earnedBadgeIds.has(badge.id)
  )
  const availableBadges = dashboardData.badges.filter(
    (badge) => !earnedBadgeIds.has(badge.id)
  )
  const missionNames = new Map(
    dashboardData.missions.map((mission) => [mission.id, mission.title])
  )
  const recentActivities = [
    ...dashboardData.checkins.map((checkin) => ({
      id: `checkin-${checkin.id}`,
      kind: 'checkin',
      title: 'Daily check-in completed',
      detail:
        checkin.mood_score == null
          ? 'You took a moment to reflect.'
          : `Mood: ${checkin.mood_score} out of 5`,
      date: checkin.created_at || checkin.checkin_date,
      sortDate: checkin.created_at || checkin.checkin_date
    })),
    ...dashboardData.userMissions.map((entry, index) => ({
      id: `mission-${entry.mission_id}-${entry.completed_date}-${index}`,
      kind: 'mission',
      title: missionNames.get(entry.mission_id) || 'Mission completed',
      detail: 'You made progress on a daily mission.',
      date: entry.completed_date || entry.created_at,
      sortDate: entry.created_at || entry.completed_date
    }))
  ]
    .sort((first, second) => new Date(second.sortDate) - new Date(first.sortDate))
    .slice(0, 6)

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F6F2EC] flex items-center justify-center">
        <p className="text-[#687C70] font-semibold animate-pulse">
          Preparing your UnLoop space...
        </p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F6F2EC] text-[#493B32]">

      {/* SIDEBAR */}
      <aside className="flex w-full shrink-0 flex-col bg-[#493B32] px-5 py-7 text-white md:fixed md:inset-y-0 md:left-0 md:h-screen md:w-[255px] md:overflow-hidden">

        <div className="mb-10 shrink-0 text-center">
          <div className="text-5xl text-[#E9DED2] mb-2">⟲</div>
          <h1 className="text-3xl font-bold tracking-wide">UnLoop</h1>
          <p className="text-sm text-[#E9DED2] mt-1">
            Break the Cycle. Build Your Future.
          </p>
        </div>

        <div className="mb-7 shrink-0 border-t border-white/20" />

        <p className="mb-5 shrink-0 px-2 text-xs tracking-[3px] text-[#D9C5AD]">
          MAIN MENU
        </p>

        <nav className="flex min-h-0 max-h-[45vh] flex-1 flex-col gap-2 overflow-x-hidden overflow-y-auto overscroll-contain md:max-h-none">
          {menuItems.map((item, index) => (
            <button
              key={item.label}
              onClick={() => {
                if (item.path === '#daily-missions') {
                  document
                    .getElementById('daily-missions')
                    ?.scrollIntoView({ behavior: 'smooth' })
                } else {
                  navigate(item.path)
                }
              }}
              className={`flex w-full shrink-0 items-center gap-4 rounded-2xl px-4 py-3 text-left text-sm transition ${
                index === 0
                  ? 'bg-[#F6EBDD] text-[#493B32] shadow-md'
                  : 'text-[#F5EBDD] hover:bg-white/10'
              }`}
            >
              <span className="shrink-0 text-2xl">{item.icon}</span>
              <span className="min-w-0 whitespace-normal break-words font-medium">
                {item.label}
              </span>
            </button>
          ))}
        </nav>

        <div className="mt-auto flex shrink-0 flex-col">
          <button
            onClick={handleLogout}
            className="w-full border border-[#B99C7D] rounded-2xl py-3 hover:bg-white/10 transition"
          >
            ↪ &nbsp; Log out
          </button>

        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="min-w-0 px-5 py-7 sm:px-8 lg:px-10 lg:py-9 md:ml-[255px]">

        {/* TOP GREETING */}
        <header className="flex justify-between items-center mb-8">
          <div>
            <p className="text-sm font-semibold tracking-widest text-[#89745E]">
              YOUR PERSONAL SPACE
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold mt-2">
              Welcome back, {userName}! 👋
            </h2>
            <p className="text-[#806F60] mt-1">
              Every small step you take is worth celebrating.
            </p>
          </div>

          <div className="w-12 h-12 rounded-full bg-[#493B32] text-white flex items-center justify-center text-xl font-bold">
            {userName.charAt(0).toUpperCase()}
          </div>
        </header>

        {dashboardErrors.profile && (
          <div
            role="status"
            className="mb-6 rounded-2xl bg-[#F5EEE4] p-4 text-sm text-[#806F60]"
          >
            Your profile name couldn’t be loaded, so we’re showing your account
            name instead.
          </div>
        )}

        {/* HERO SECTION */}
        <section className="relative overflow-hidden rounded-[28px] bg-[#E9DED2] min-h-[330px] p-7 sm:p-10 flex items-center shadow-sm">

          <div className="absolute w-64 h-64 border-[24px] border-[#687C70]/20 rounded-full -right-8 -top-20" />
          <div className="absolute w-44 h-44 border-[18px] border-[#A47748]/15 rounded-full right-36 -bottom-24" />

          <div className="relative z-10 max-w-xl">
            <span className="inline-block bg-white/70 rounded-full px-4 py-2 text-xs font-bold tracking-wider mb-5">
              ✦ YOUR JOURNEY STARTS HERE
            </span>

            <h1 className="text-4xl sm:text-5xl font-extrabold leading-tight">
              Break the Cycle.
              <span className="block text-[#687C70]">
                Build Your Future.
              </span>
            </h1>

            <p className="text-[#6D5948] text-lg mt-4 max-w-md">
              Small changes today, a healthier tomorrow.
              Take one positive step at a time.
            </p>

            <button
              onClick={() => navigate('/daily-checkin')}
              className="mt-7 bg-[#687C70] text-white px-7 py-3 rounded-full font-semibold hover:bg-[#526456] transition shadow-md"
            >
              Continue Your Journey →
            </button>
          </div>

          <div className="hidden lg:flex absolute right-12 top-8 bottom-0 items-center justify-center">
            <div className="w-60 h-60 rounded-full border-[22px] border-[#687C70]/30 flex items-center justify-center">
              <div className="w-40 h-40 rounded-full border-[15px] border-[#A47748]/30 flex items-center justify-center">
                <span className="text-7xl text-[#687C70]">↗</span>
              </div>
            </div>
          </div>

        </section>

        {/* PROGRESS SECTION */}
        <section className="mt-8 bg-white/80 border border-[#E9DED2] rounded-3xl p-6 shadow-sm">

          <div className="flex items-center gap-3 mb-5">
            <span className="text-3xl text-[#687C70]">▥</span>
            <h2 className="text-xl font-bold">Your progress, at a glance</h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl bg-[#F0EEE7] p-5">
              <p className="text-sm font-medium text-[#806F60]">Check-ins</p>
              <p className="mt-2 text-3xl font-extrabold">
                {dashboardErrors.checkins ? '—' : dashboardData.checkinCount}
              </p>
              <p className="mt-2 text-sm text-[#806F60]">
                {dashboardErrors.checkins
                  ? 'Check-in summary is unavailable.'
                  : dashboardData.checkins[0]
                    ? `Latest mood: ${dashboardData.checkins[0].mood_score}/5 · ${formatDate(dashboardData.checkins[0].checkin_date)}`
                    : 'Your first check-in is a great place to begin.'}
              </p>
            </div>
            <div className="rounded-2xl bg-[#E9EDE5] p-5">
              <p className="text-sm font-medium text-[#687C70]">
                Missions done today
              </p>
              <p className="mt-2 text-3xl font-extrabold">
                {dashboardErrors.missions || dashboardErrors.userMissions
                  ? '—'
                  : completedTodayCount}
              </p>
              <p className="mt-2 text-sm text-[#657363]">
                Every completed mission is progress.
              </p>
            </div>
            <div className="rounded-2xl bg-[#F5EEE4] p-5">
              <p className="text-sm font-medium text-[#89745E]">
                Missions to go
              </p>
              <p className="mt-2 text-3xl font-extrabold">
                {dashboardErrors.missions || dashboardErrors.userMissions
                  ? '—'
                  : pendingTodayCount}
              </p>
              <p className="mt-2 text-sm text-[#806F60]">
                Active missions still open today.
              </p>
            </div>
            <div className="rounded-2xl bg-[#493B32] p-5 text-white">
              <p className="text-sm font-medium text-[#E9DED2]">
                Total XP earned
              </p>
              <p className="mt-2 text-3xl font-extrabold">
                {dashboardErrors.userMissions ? '—' : totalXp}
              </p>
              <p className="mt-2 text-sm text-[#E9DED2]">
                {dashboardErrors.userMissions
                  ? 'XP summary is unavailable.'
                  : 'Built from your completed missions.'}
              </p>
            </div>
          </div>
        </section>

        {/* QUICK ACTIONS */}
        <section className="mt-8">

          <div className="mb-5">
            <p className="text-xs tracking-[3px] font-bold text-[#89745E]">
              EXPLORE YOUR SPACE
            </p>
            <h2 className="text-2xl font-bold mt-2">
              Your Quick Actions
            </h2>
            <p className="text-[#806F60] mt-1">
              Find the tools and support that help you move forward.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">

            {quickActions.map((action) => (
              <button
                key={action.title}
                onClick={() => navigate(action.path)}
                className={`${action.color} rounded-3xl p-5 text-left border border-white/60 hover:-translate-y-1 hover:shadow-md transition`}
              >
                <span className={`text-4xl ${action.iconColor}`}>
                  {action.icon}
                </span>

                <h3 className="font-bold text-lg mt-5">
                  {action.title}
                </h3>

                <p className="text-sm text-[#806F60] mt-1">
                  {action.description}
                </p>

                <p className="text-sm font-bold mt-5">
                  Explore →
                </p>
              </button>
            ))}

          </div>
        </section>

        {/* DAILY MISSIONS */}
        <section id="daily-missions" className="mt-8 rounded-3xl border border-[#E9DED2] bg-white/80 p-6 shadow-sm sm:p-8">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold tracking-[3px] text-[#89745E]">
                SMALL STEPS, REAL MOMENTUM
              </p>
              <h2 className="mt-2 text-2xl font-bold">Daily missions</h2>
              <p className="mt-1 text-sm text-[#806F60]">
                Choose a positive action that feels right for today.
              </p>
            </div>
            {!dashboardErrors.missions && !dashboardErrors.userMissions && (
              <span className="rounded-full bg-[#E9EDE5] px-4 py-2 text-sm font-semibold text-[#526456]">
                {completedTodayCount} of {activeMissions.length} completed
              </span>
            )}
          </div>

          {(dashboardErrors.missions || dashboardErrors.userMissions) ? (
            <div className="rounded-2xl bg-[#F8E8E3] p-5 text-sm text-[#934C3D]" role="alert">
              Missions couldn’t be loaded. Please refresh the Dashboard to try again.
            </div>
          ) : activeMissions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CDBEAE] bg-[#FCFBF9] p-8 text-center">
              <span className="text-3xl text-[#687C70]">◎</span>
              <h3 className="mt-3 font-bold">No active missions right now</h3>
              <p className="mt-1 text-sm text-[#806F60]">
                Check back soon for a new opportunity to build a healthy habit.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {activeMissions.map((mission) => {
                const isCompleted = completedMissionIds.has(mission.id)
                const isCompleting = completingMissionId === mission.id

                return (
                  <article
                    key={mission.id}
                    className="flex flex-col rounded-2xl border border-[#E9DED2] bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        {mission.category && (
                          <span className="rounded-full bg-[#F6F2EC] px-3 py-1 text-xs font-semibold text-[#89745E]">
                            {mission.category}
                          </span>
                        )}
                        <h3 className="mt-3 text-lg font-bold">
                          {mission.title}
                        </h3>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#E9EDE5] px-3 py-1.5 text-xs font-bold text-[#526456]">
                        +{mission.xp_reward} XP
                      </span>
                    </div>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-[#806F60]">
                      {mission.description}
                    </p>
                    <button
                      type="button"
                      disabled={isCompleted || completingMissionId !== null}
                      onClick={() => handleCompleteMission(mission)}
                      className={`mt-5 w-full rounded-xl px-4 py-3 text-sm font-bold transition ${
                        isCompleted
                          ? 'cursor-default bg-[#E9EDE5] text-[#526456]'
                          : 'bg-[#687C70] text-white hover:bg-[#526456] disabled:cursor-wait disabled:opacity-60'
                      }`}
                    >
                      {isCompleting
                        ? 'Saving completion...'
                        : isCompleted
                          ? 'Completed today ✓'
                          : 'Mark as complete'}
                    </button>
                  </article>
                )
              })}
            </div>
          )}
        </section>

        {/* BADGES AND RECENT ACTIVITY */}
        <section className="mt-8 grid gap-8 xl:grid-cols-2">
          <div className="rounded-3xl border border-[#E9DED2] bg-white/80 p-6 shadow-sm sm:p-8">
            <div className="mb-5">
              <p className="text-xs font-bold tracking-[3px] text-[#89745E]">
                MILESTONES
              </p>
              <h2 className="mt-2 text-2xl font-bold">Badges & achievements</h2>
              <p className="mt-1 text-sm text-[#806F60]">
                Every badge reflects progress you’ve earned.
              </p>
            </div>

            {dashboardErrors.badges || dashboardErrors.userBadges ? (
              <div className="rounded-2xl bg-[#F8E8E3] p-5 text-sm text-[#934C3D]" role="alert">
                Badges couldn’t be loaded. Please refresh the Dashboard to try again.
              </div>
            ) : (
              <>
                <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-[#89745E]">
                  Earned · {earnedBadges.length}
                </h3>
                {earnedBadges.length === 0 ? (
                  <div className="rounded-2xl bg-[#F6F2EC] p-5 text-sm text-[#806F60]">
                    No badges earned yet. Keep taking positive steps; your
                    achievements will appear here.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {earnedBadges.map((badge) => {
                      const userBadge = dashboardData.userBadges.find(
                        (entry) => entry.badge_id === badge.id
                      )

                      return (
                        <article
                          key={badge.id}
                          className="flex items-center gap-4 rounded-2xl bg-[#E9EDE5] p-4"
                        >
                          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-2xl text-[#687C70]">
                            {getBadgeIcon(badge.icon_name)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <h4 className="font-bold">{badge.title}</h4>
                            <p className="mt-1 text-sm text-[#657363]">
                              {badge.description}
                            </p>
                          </div>
                          <time className="shrink-0 text-right text-xs text-[#657363]">
                            {formatDate(userBadge?.unlocked_at)}
                          </time>
                        </article>
                      )
                    })}
                  </div>
                )}

                <h3 className="mb-3 mt-6 text-sm font-bold uppercase tracking-wider text-[#89745E]">
                  Still to unlock · {availableBadges.length}
                </h3>
                {availableBadges.length === 0 ? (
                  <p className="rounded-2xl bg-[#F6F2EC] p-4 text-sm text-[#806F60]">
                    You’ve unlocked every available badge. That’s something to
                    be proud of!
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {availableBadges.map((badge) => (
                      <article
                        key={badge.id}
                        className="flex items-center gap-3 rounded-2xl border border-[#E9DED2] p-4"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F6F2EC] text-xl text-[#89745E]">
                          {getBadgeIcon(badge.icon_name)}
                        </span>
                        <div>
                          <h4 className="font-bold">{badge.title}</h4>
                          <p className="mt-1 text-xs text-[#806F60]">
                            {badge.description}
                          </p>
                          <p className="mt-1 text-xs font-semibold text-[#687C70]">
                            {badge.xp_requirement} XP needed
                          </p>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="rounded-3xl border border-[#E9DED2] bg-white/80 p-6 shadow-sm sm:p-8">
            <div className="mb-5">
              <p className="text-xs font-bold tracking-[3px] text-[#89745E]">
                YOUR LATEST STEPS
              </p>
              <h2 className="mt-2 text-2xl font-bold">Recent activity</h2>
              <p className="mt-1 text-sm text-[#806F60]">
                A snapshot of your check-ins and mission wins.
              </p>
            </div>

            {dashboardErrors.checkins || dashboardErrors.userMissions ? (
              <div className="rounded-2xl bg-[#F8E8E3] p-5 text-sm text-[#934C3D]" role="alert">
                Recent activity couldn’t be loaded. Please refresh the Dashboard to try again.
              </div>
            ) : recentActivities.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#CDBEAE] bg-[#FCFBF9] p-8 text-center">
                <span className="text-3xl text-[#687C70]">◷</span>
                <h3 className="mt-3 font-bold">Your journey is just beginning</h3>
                <p className="mt-1 text-sm text-[#806F60]">
                  Check-ins and completed missions will show up here.
                </p>
              </div>
            ) : (
              <ol className="space-y-3">
                {recentActivities.map((activity) => (
                  <li
                    key={activity.id}
                    className="flex items-center gap-4 rounded-2xl bg-[#F6F2EC] p-4"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-xl text-[#687C70]">
                      {activity.kind === 'checkin' ? '♡' : '✦'}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{activity.title}</p>
                      <p className="mt-1 text-sm text-[#806F60]">
                        {activity.detail}
                      </p>
                    </div>
                    <time className="shrink-0 text-xs text-[#89745E]">
                      {formatDate(activity.date)}
                    </time>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>

        {/* MOTIVATION */}
        <section className="mt-8 mb-6 rounded-3xl bg-[#E9DED2] p-6 sm:p-8 flex flex-col sm:flex-row justify-between gap-5 items-center">

          <div>
            <p className="text-xs tracking-[3px] font-bold text-[#89745E]">
              TODAY'S REMINDER
            </p>

            <h2 className="text-2xl sm:text-3xl font-bold mt-3">
              Believe in your ability to change.
            </h2>

            <p className="text-[#806F60] mt-2">
              You are allowed to grow at your own pace.
            </p>
          </div>

          <div className="text-6xl text-[#687C70]">
            ◎
          </div>
        </section>

        {/* MESSAGE */}
        {message && (
          <div
            role={message.type === 'error' ? 'alert' : 'status'}
            className={`mb-5 rounded-xl p-4 flex justify-between items-center ${
              message.type === 'error'
                ? 'bg-[#F8E8E3] text-[#934C3D]'
                : 'bg-[#E9EDE5] text-[#493B32]'
            }`}
          >
            <p>{message.text}</p>
            <button
              onClick={() => setMessage(null)}
              className="font-bold ml-3"
            >
              ✕
            </button>
          </div>
        )}

        {/* MOBILE LOGOUT */}
        <div className="md:hidden pb-5">
          <button
            onClick={handleLogout}
            className="w-full bg-[#493B32] text-white rounded-2xl py-3"
          >
            ↪ Log out
          </button>
        </div>

      </main>
    </div>
  )
}

export default Dashboard
