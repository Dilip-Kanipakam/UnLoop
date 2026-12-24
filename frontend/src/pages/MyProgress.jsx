import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import ModulePage from '../components/ModulePage'

const PAGE_SIZE = 500
const RATING_SERIES = [
  { key: 'mood_score', label: 'Mood', color: '#687C70' },
  { key: 'energy_level', label: 'Energy', color: '#A47748' },
  { key: 'focus_level', label: 'Focus', color: '#8B6B7D' }
]

async function fetchAllPages(buildQuery) {
  const rows = []
  let offset = 0

  while (true) {
    const { data, error } = await buildQuery(
      offset,
      offset + PAGE_SIZE - 1
    )
    if (error) return { data: null, error }

    const page = data || []
    rows.push(...page)
    if (page.length < PAGE_SIZE) return { data: rows, error: null }
    offset += PAGE_SIZE
  }
}

function toLocalDateString(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatDate(value) {
  if (!value) return 'Date unavailable'
  const date = value.length === 10 ? new Date(`${value}T00:00:00`) : new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })
}

function getRecentDates(count) {
  const dates = []
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const date = new Date(today)
    date.setDate(today.getDate() - offset)
    dates.push(toLocalDateString(date))
  }

  return dates
}

function getWeekToDate() {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const mondayOffset = (today.getDay() + 6) % 7
  const monday = new Date(today)
  monday.setDate(today.getDate() - mondayOffset)

  const dates = []
  for (
    const date = new Date(monday);
    date <= today;
    date.setDate(date.getDate() + 1)
  ) {
    dates.push(toLocalDateString(date))
  }
  return dates
}

function buildSegments(values) {
  const segments = []
  let current = []

  values.forEach((value) => {
    if (value) {
      current.push(value)
    } else if (current.length) {
      segments.push(current)
      current = []
    }
  })

  if (current.length) segments.push(current)
  return segments
}

function TrendChart({ dates, checkins }) {
  const checkinsByDate = new Map(
    checkins.map((checkin) => [checkin.checkin_date, checkin])
  )
  const xForIndex = (index) => 54 + index * 82
  const yForScore = (score) => 126 - (Number(score) - 1) * 24

  return (
    <div className="overflow-x-auto">
      <svg
        viewBox="0 0 600 190"
        role="img"
        aria-label="Mood, energy, and focus ratings from your check-ins over the last seven days"
        className="min-w-[540px] w-full"
      >
        {[1, 3, 5].map((score) => (
          <g key={score}>
            <line
              x1="42"
              x2="564"
              y1={yForScore(score)}
              y2={yForScore(score)}
              stroke="#E9DED2"
              strokeDasharray={score === 3 ? '0' : '4 5'}
            />
            <text
              x="20"
              y={yForScore(score) + 4}
              fill="#89745E"
              fontSize="11"
              textAnchor="middle"
            >
              {score}
            </text>
          </g>
        ))}
        {RATING_SERIES.map((series) => {
          const values = dates.map((date) => {
            const checkin = checkinsByDate.get(date)
            const score = checkin?.[series.key]
            return score == null
              ? null
              : { x: null, y: yForScore(score), score }
          })
          const positioned = values.map((value, index) =>
            value ? { ...value, x: xForIndex(index) } : null
          )

          return (
            <g key={series.key}>
              {buildSegments(positioned).map((segment, index) =>
                segment.length > 1 ? (
                  <polyline
                    key={`${series.key}-line-${index}`}
                    fill="none"
                    stroke={series.color}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={segment.map(({ x, y }) => `${x},${y}`).join(' ')}
                  />
                ) : null
              )}
              {positioned.map(
                (point, index) =>
                  point && (
                    <circle
                      key={`${series.key}-point-${index}`}
                      cx={point.x}
                      cy={point.y}
                      r="4"
                      fill={series.color}
                    >
                      <title>
                        {series.label}: {point.score}/5 on {formatDate(dates[index])}
                      </title>
                    </circle>
                  )
              )}
            </g>
          )
        })}
        {dates.map((date, index) => (
          <text
            key={date}
            x={xForIndex(index)}
            y="158"
            fill="#89745E"
            fontSize="10"
            textAnchor="middle"
          >
            {new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
              weekday: 'short'
            })}
          </text>
        ))}
      </svg>
      <div className="mt-2 flex flex-wrap gap-4 px-2">
        {RATING_SERIES.map((series) => (
          <span
            key={series.key}
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#66574B]"
          >
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: series.color }}
            />
            {series.label}
          </span>
        ))}
      </div>
    </div>
  )
}

function MyProgress() {
  const [checkins, setCheckins] = useState([])
  const [missions, setMissions] = useState([])
  const [badges, setBadges] = useState([])
  const [earnedBadges, setEarnedBadges] = useState([])
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(true)
  const [refreshVersion, setRefreshVersion] = useState(0)
  const navigate = useNavigate()

  useEffect(() => {
    let isActive = true

    async function loadProgress() {
      setLoading(true)
      setErrors({})

      try {
        const {
          data: { user },
          error: authError
        } = await supabase.auth.getUser()

        if (!isActive) return
        if (authError || !user) {
          navigate('/login', { replace: true })
          return
        }

        const [checkinsResult, missionsResult, badgesResult, userBadgesResult] =
          await Promise.all([
            fetchAllPages((start, end) =>
              supabase
                .from('wellbeing_checkins')
                .select(
                  'id, checkin_date, mood_score, energy_level, focus_level'
                )
                .eq('user_id', user.id)
                .order('checkin_date', { ascending: false })
                .order('created_at', { ascending: false })
                .range(start, end)
            ),
            fetchAllPages((start, end) =>
              supabase
                .from('user_missions')
                .select('id, mission_id, completed_date, xp_earned, created_at')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false })
                .order('id', { ascending: false })
                .range(start, end)
            ),
            supabase
              .from('badges')
              .select('id, title, description, icon_name, xp_requirement')
              .order('xp_requirement', { ascending: true }),
            supabase
              .from('user_badges')
              .select('badge_id, unlocked_at')
              .eq('user_id', user.id)
              .order('unlocked_at', { ascending: false })
          ])

        if (!isActive) return
        setCheckins(checkinsResult.data || [])
        setMissions(missionsResult.data || [])
        setBadges(badgesResult.data || [])
        setEarnedBadges(userBadgesResult.data || [])
        setErrors({
          checkins: checkinsResult.error,
          missions: missionsResult.error,
          badges: badgesResult.error || userBadgesResult.error
        })
      } catch {
        if (isActive) {
          setErrors({ page: 'Your progress could not be loaded. Please try again.' })
        }
      } finally {
        if (isActive) setLoading(false)
      }
    }

    loadProgress()
    return () => {
      isActive = false
    }
  }, [navigate, refreshVersion])

  const earnedBadgeIds = useMemo(
    () => new Set(earnedBadges.map((badge) => badge.badge_id)),
    [earnedBadges]
  )
  const earnedBadgeDetails = badges
    .filter((badge) => earnedBadgeIds.has(badge.id))
    .map((badge) => ({
      ...badge,
      unlockedAt:
        earnedBadges.find((earned) => earned.badge_id === badge.id)?.unlocked_at
    }))
  const totalXp = missions.reduce(
    (total, mission) => total + (Number(mission.xp_earned) || 0),
    0
  )
  const trendDates = getRecentDates(7)
  const weekDates = getWeekToDate()
  const checkinsByDate = new Map(
    checkins.map((checkin) => [checkin.checkin_date, checkin])
  )
  const weeklyMissionRows = missions.filter((mission) =>
    weekDates.includes(mission.completed_date)
  )
  const weeklyXp = weeklyMissionRows.reduce(
    (total, mission) => total + (Number(mission.xp_earned) || 0),
    0
  )

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F2EC]">
        <p className="font-semibold text-[#687C70]" role="status">
          Gathering your progress...
        </p>
      </div>
    )
  }

  return (
    <ModulePage
      eyebrow="YOUR JOURNEY, YOUR PACE"
      title="My Progress"
      description="A look back at the real steps you’ve taken. Your check-in ratings are private to your account."
    >
      {errors.page && (
        <div
          role="alert"
          className="mb-6 rounded-2xl bg-[#F8E8E3] p-4 text-sm text-[#934C3D]"
        >
          <p>{errors.page}</p>
          <button
            type="button"
            onClick={() => setRefreshVersion((version) => version + 1)}
            className="mt-2 font-semibold underline"
          >
            Try again
          </button>
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[
          {
            title: 'Missions completed',
            value: errors.missions ? '—' : missions.length,
            detail: 'Counted from your completed mission records.',
            color: 'bg-[#E9EDE5]'
          },
          {
            title: 'XP earned',
            value: errors.missions ? '—' : totalXp,
            detail: 'Added from XP recorded on those missions.',
            color: 'bg-[#493B32] text-white'
          },
          {
            title: 'Badges earned',
            value: errors.badges ? '—' : earnedBadges.length,
            detail: 'Only badges recorded for your account.',
            color: 'bg-[#F5EEE4]'
          }
        ].map((stat) => (
          <article
            key={stat.title}
            className={`rounded-3xl border border-[#E9DED2] p-6 shadow-sm ${stat.color}`}
          >
            <p className="text-sm font-semibold opacity-80">{stat.title}</p>
            <p className="mt-3 text-4xl font-extrabold">{stat.value}</p>
            <p className="mt-2 text-sm opacity-80">{stat.detail}</p>
          </article>
        ))}
      </section>

      {(errors.checkins || errors.missions || errors.badges) && (
        <div
          role="alert"
          className="mt-5 rounded-2xl border border-[#E9DED2] bg-white p-4 text-sm text-[#934C3D]"
        >
          {errors.checkins && <p>Your check-in history couldn’t be loaded.</p>}
          {errors.missions && <p>Your mission and XP records couldn’t be loaded.</p>}
          {errors.badges && <p>Your badge records couldn’t be loaded.</p>}
        </div>
      )}

      <section className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
        <article className="rounded-3xl border border-[#E9DED2] bg-white p-6 shadow-sm sm:p-8">
          <p className="text-xs font-bold tracking-[2px] text-[#89745E]">
            LAST SEVEN DAYS
          </p>
          <h2 className="mt-2 text-2xl font-bold">Your check-in trends</h2>
          <p className="mt-2 text-sm text-[#806F60]">
            Ratings you recorded, from 1 to 5. Missing days stay blank.
          </p>
          {errors.checkins ? (
            <p className="mt-6 text-sm text-[#934C3D]">
              Trends aren’t available right now.
            </p>
          ) : checkins.length === 0 ? (
            <div className="mt-6 rounded-2xl bg-[#F6F2EC] p-6 text-center">
              <p className="font-semibold">Your first check-in will start the chart.</p>
              <Link
                to="/daily-checkin"
                className="mt-3 inline-block font-semibold text-[#526456] underline underline-offset-2"
              >
                Make a check-in
              </Link>
            </div>
          ) : (
            <div className="mt-5">
              <TrendChart dates={trendDates} checkins={checkins} />
            </div>
          )}
        </article>

        <article className="rounded-3xl border border-[#E9DED2] bg-white p-6 shadow-sm sm:p-8">
          <p className="text-xs font-bold tracking-[2px] text-[#89745E]">
            THIS WEEK SO FAR
          </p>
          <h2 className="mt-2 text-2xl font-bold">Small steps add up</h2>
          <div className="mt-5 space-y-3">
            <div className="flex items-center justify-between rounded-2xl bg-[#F6F2EC] p-4">
              <span className="text-sm text-[#66574B]">Check-ins</span>
              <strong>{errors.checkins ? '—' : weekDates.filter((date) => checkinsByDate.has(date)).length}</strong>
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-[#E9EDE5] p-4">
              <span className="text-sm text-[#526456]">Missions completed</span>
              <strong>{errors.missions ? '—' : weeklyMissionRows.length}</strong>
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-[#F5EEE4] p-4">
              <span className="text-sm text-[#806F60]">XP earned</span>
              <strong>{errors.missions ? '—' : weeklyXp}</strong>
            </div>
          </div>
          <p className="mt-5 text-sm leading-relaxed text-[#806F60]">
            {weekDates.length > 0 && !errors.checkins && !errors.missions
              ? weeklyMissionRows.length || weekDates.some((date) => checkinsByDate.has(date))
                ? 'You showed up for yourself this week. Keep choosing steps that feel manageable.'
                : 'There’s no required pace. One small step is enough to begin.'
              : 'Your weekly summary will appear when your records are available.'}
          </p>
        </article>
      </section>

      <section className="mt-7 rounded-3xl border border-[#E9DED2] bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold tracking-[2px] text-[#89745E]">
          MILESTONES
        </p>
        <h2 className="mt-2 text-2xl font-bold">Badges you’ve earned</h2>
        {errors.badges ? (
          <p className="mt-4 text-sm text-[#934C3D]">
            Badge history is temporarily unavailable.
          </p>
        ) : earnedBadgeDetails.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-[#F6F2EC] p-5 text-sm text-[#806F60]">
            Your badge milestones will show here when they’re earned. No rush—your progress belongs to you.
          </p>
        ) : (
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {earnedBadgeDetails.map((badge) => (
              <li
                key={badge.id}
                className="rounded-2xl border border-[#E9DED2] bg-[#FCFBF9] p-5"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E9EDE5] text-xl text-[#687C70]">
                    ✦
                  </span>
                  <div>
                    <h3 className="font-bold">{badge.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-[#806F60]">
                      {badge.description}
                    </p>
                    <p className="mt-3 text-xs text-[#89745E]">
                      Unlocked {formatDate(badge.unlockedAt)}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-7 rounded-3xl border border-[#E9DED2] bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold tracking-[2px] text-[#89745E]">
          YOUR REFLECTIONS
        </p>
        <h2 className="mt-2 text-2xl font-bold">Recent check-ins</h2>
        {errors.checkins ? (
          <p className="mt-4 text-sm text-[#934C3D]">
            Check-in history is temporarily unavailable.
          </p>
        ) : checkins.length === 0 ? (
          <p className="mt-4 text-sm text-[#806F60]">
            Your check-ins will appear here. Your private reflections are not displayed on this page.
          </p>
        ) : (
          <ul className="mt-5 divide-y divide-[#EEE7DF]">
            {checkins.map((checkin) => (
              <li
                key={checkin.id}
                className="grid gap-3 py-4 sm:grid-cols-[1fr_auto]"
              >
                <div>
                  <h3 className="font-semibold">{formatDate(checkin.checkin_date)}</h3>
                  <p className="mt-1 text-xs text-[#89745E]">
                    Mood {checkin.mood_score}/5 · Energy {checkin.energy_level}/5 · Focus {checkin.focus_level}/5
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </ModulePage>
  )
}

export default MyProgress
