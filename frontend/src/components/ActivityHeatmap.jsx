import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useId,
  useSyncExternalStore
} from 'react'
import './ActivityHeatmap.css'

const WEEKS_TO_SHOW = 26
const WEEKDAYS = ['', 'Mon', '', 'Wed', '', 'Fri', '']
const activityStore = new Map()
const activitySubscribers = new Map()

function formatDateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function parseStoredCounts(value) {
  const parsed = JSON.parse(value)
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}

  return Object.fromEntries(
    Object.entries(parsed).filter(
      ([date, count]) =>
        /^\d{4}-\d{2}-\d{2}$/.test(date) &&
        Number.isInteger(count) &&
        count > 0
    )
  )
}

function measureSnakePath(grid) {
  const bounds = grid.getBoundingClientRect()
  const cells = [...grid.querySelectorAll('[data-heatmap-cell]')]
  const points = []

  for (let week = 0; week < WEEKS_TO_SHOW; week += 1) {
    const weekCells = cells.slice(week * 7, week * 7 + 7)
    const orderedCells = week % 2 === 0 ? weekCells : weekCells.reverse()

    orderedCells.forEach((cell) => {
      const rect = cell.getBoundingClientRect()
      points.push({
        x: rect.left + rect.width / 2 - bounds.left,
        y: rect.top + rect.height / 2 - bounds.top
      })
    })
  }

  if (points.length < 2) return null
  const route = [...points, ...points.slice(0, -1).reverse()]
  const path = route
    .map(
      (point, index) =>
        `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`
    )
    .join(' ')

  return { width: bounds.width, height: bounds.height, path }
}

function getActivitySnapshot(storageKey) {
  if (activityStore.has(storageKey)) return activityStore.get(storageKey)

  let counts = {}
  let storageUnavailable = false
  try {
    const savedCounts = window.localStorage.getItem(storageKey)
    if (savedCounts) counts = parseStoredCounts(savedCounts)
  } catch {
    storageUnavailable = true
  }

  const snapshot = { counts, storageUnavailable }
  activityStore.set(storageKey, snapshot)
  return snapshot
}

function subscribeToActivity(storageKey, listener) {
  const listeners = activitySubscribers.get(storageKey) || new Set()
  listeners.add(listener)
  activitySubscribers.set(storageKey, listeners)

  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) activitySubscribers.delete(storageKey)
  }
}

function recordDashboardVisit(storageKey, today) {
  const snapshot = getActivitySnapshot(storageKey)
  const counts = {
    ...snapshot.counts,
    [today]: (snapshot.counts[today] || 0) + 1
  }
  let storageUnavailable = snapshot.storageUnavailable

  try {
    window.localStorage.setItem(storageKey, JSON.stringify(counts))
  } catch {
    storageUnavailable = true
  }

  activityStore.set(storageKey, { counts, storageUnavailable })
  activitySubscribers.get(storageKey)?.forEach((listener) => listener())
}

function ActivityHeatmap({ userId, checkins }) {
  const userScope = userId || 'guest'
  const storageKey = `unloop_activity_${userScope}`
  const subscribe = useCallback(
    (listener) => subscribeToActivity(storageKey, listener),
    [storageKey]
  )
  const getSnapshot = useCallback(
    () => getActivitySnapshot(storageKey),
    [storageKey]
  )
  const { counts: loginCounts, storageUnavailable } = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getSnapshot
  )
  const trackedUserRef = useRef(null)
  const heatmapGridRef = useRef(null)
  const snakeId = `activity-snake-${useId().replace(/:/g, '')}`
  const [snakeGeometry, setSnakeGeometry] = useState(null)

  useEffect(() => {
    if (trackedUserRef.current === storageKey) return
    trackedUserRef.current = storageKey
    recordDashboardVisit(storageKey, formatDateKey(new Date()))
  }, [storageKey])

  const weeks = useMemo(() => {
    const currentDate = new Date()
    const todayKey = formatDateKey(currentDate)
    const firstSunday = new Date(
      currentDate.getFullYear(),
      currentDate.getMonth(),
      currentDate.getDate() - currentDate.getDay() - (WEEKS_TO_SHOW - 1) * 7
    )
    const generatedWeeks = Array.from({ length: WEEKS_TO_SHOW }, (_, week) =>
      Array.from({ length: 7 }, (_, day) => {
        const date = new Date(
          firstSunday.getFullYear(),
          firstSunday.getMonth(),
          firstSunday.getDate() + week * 7 + day
        )
        const key = formatDateKey(date)
        const dateText = date.toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric'
        })

        return {
          key,
          date,
          isFuture: key > todayKey,
          dateText
        }
      })
    )

    return generatedWeeks
  }, [])

  const activityCounts = useMemo(() => {
    const counts = { ...loginCounts }
    checkins.forEach(({ checkin_date: date }) => {
      if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
        counts[date] = (counts[date] || 0) + 1
      }
    })
    return counts
  }, [checkins, loginCounts])

  const stats = useMemo(() => {
    const visibleDates = weeks.flat().filter((day) => !day.isFuture)
    const totalActiveDays = visibleDates.filter(
      (day) => (activityCounts[day.key] || 0) > 0
    ).length

    let currentStreak = 0
    const cursor = new Date()
    while ((activityCounts[formatDateKey(cursor)] || 0) > 0) {
      currentStreak += 1
      cursor.setDate(cursor.getDate() - 1)
    }

    return { currentStreak, totalActiveDays }
  }, [activityCounts, weeks])

  const streaksByDate = useMemo(() => {
    const streaks = {}
    let streak = 0

    weeks.flat().forEach((day) => {
      if (day.isFuture) {
        streak = 0
      } else if (activityCounts[day.key] > 0) {
        streak += 1
        streaks[day.key] = streak
      } else {
        streak = 0
      }
    })

    return streaks
  }, [activityCounts, weeks])

  useEffect(() => {
    const grid = heatmapGridRef.current
    if (!grid) return

    let frameId = 0
    const updateGeometry = () => {
      if (frameId) window.cancelAnimationFrame(frameId)
      frameId = window.requestAnimationFrame(() => {
        frameId = 0
        const nextGeometry = measureSnakePath(grid)
        if (nextGeometry) setSnakeGeometry(nextGeometry)
      })
    }

    updateGeometry()
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(updateGeometry)
    observer?.observe(grid)
    window.addEventListener('resize', updateGeometry)

    return () => {
      if (frameId) window.cancelAnimationFrame(frameId)
      observer?.disconnect()
      window.removeEventListener('resize', updateGeometry)
    }
  }, [weeks])

  const monthLabels = weeks.map((week, index) => {
    const firstOfMonth = week.find((day) => day.date.getDate() === 1)
    const label =
      firstOfMonth?.date.toLocaleDateString(undefined, { month: 'short' }) ||
      (index === 0
        ? week[0].date.toLocaleDateString(undefined, { month: 'short' })
        : '')
    return <span key={week[0].key}>{label}</span>
  })
  const snakeLength = Math.min(stats.currentStreak, 15)
  const trailLength = Math.min(0.2, snakeLength * 0.0015)

  return (
    <section className="activity-heatmap-card" aria-labelledby="activity-heatmap-title">
      <header className="activity-heatmap-header">
        <div>
          <h2 id="activity-heatmap-title">Consistency &amp; Daily Activity</h2>
          <p>Daily logins and check-ins over the last 6 months</p>
        </div>
        <div className="activity-heatmap-stats" aria-label="Activity statistics">
          <span>
            Current streak:{' '}
            <strong>
              {stats.currentStreak} {stats.currentStreak === 1 ? 'day' : 'days'}
            </strong>
          </span>
          <span>
            Total active days: <strong>{stats.totalActiveDays}</strong>
          </span>
        </div>
      </header>

      <div
        className="activity-heatmap-scroll"
        role="region"
        aria-label="Daily activity for the last six months"
        tabIndex={0}
      >
        <div className="activity-heatmap-calendar">
          <div className="activity-heatmap-weekdays" aria-hidden="true">
            {WEEKDAYS.map((weekday, index) => (
              <span key={index}>{weekday}</span>
            ))}
          </div>
          <div className="activity-heatmap-content">
            <div className="activity-heatmap-month-labels" aria-hidden="true">
              {monthLabels}
            </div>
            <div className="activity-heatmap-weeks" ref={heatmapGridRef}>
              {weeks.flatMap((week, weekIndex) =>
                week.map((day) => {
                  const count = activityCounts[day.key] || 0
                  const streak = streaksByDate[day.key] || 0
                  const activityText =
                    count === 0
                      ? 'No activity'
                      : count === 1
                        ? `Active${streak > 1 ? ` (${streak}-day streak)` : ''}`
                        : `${count} activities${streak > 1 ? ` (${streak}-day streak)` : ''}`
                  const tooltip = `🔥 ${day.dateText} • ${activityText}`

                  return (
                    <span
                      key={day.key}
                      className="activity-heatmap-tile"
                      data-heatmap-cell="true"
                      data-week={weekIndex}
                      data-level={Math.min(count, 4)}
                      data-future={day.isFuture}
                      data-tooltip={day.isFuture ? undefined : tooltip}
                      aria-label={day.isFuture ? undefined : tooltip}
                      aria-hidden={day.isFuture ? 'true' : undefined}
                      role={day.isFuture ? undefined : 'img'}
                    />
                  )
                })
              )}
              {snakeLength > 0 && snakeGeometry && (
                <svg
                  className="activity-heatmap-snake"
                  viewBox={`0 0 ${snakeGeometry.width} ${snakeGeometry.height}`}
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    id={snakeId}
                    d={snakeGeometry.path}
                    pathLength="1"
                    fill="none"
                    stroke="#f59e0b"
                    strokeOpacity="0.48"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={`${trailLength} ${1 - trailLength}`}
                  >
                    <animate
                      attributeName="stroke-dashoffset"
                      from="0"
                      to="-1"
                      dur="90s"
                      repeatCount="indefinite"
                    />
                  </path>
                  {Array.from({ length: snakeLength }, (_, index) => (
                    <circle
                      key={index}
                      r="5"
                      fill="#f59e0b"
                      stroke="#fb923c"
                      strokeWidth="1.5"
                      opacity={Math.max(0.2, 1 - index * 0.055)}
                    >
                      <animateMotion
                        dur="90s"
                        begin={`-${index * 0.12}s`}
                        calcMode="paced"
                        repeatCount="indefinite"
                      >
                        <mpath href={`#${snakeId}`} />
                      </animateMotion>
                    </circle>
                  ))}
                </svg>
              )}
            </div>
          </div>
        </div>
      </div>

      {storageUnavailable && (
        <p className="activity-heatmap-storage-note" role="status">
          Visit history can’t be saved in this browser.
        </p>
      )}

      <div className="activity-heatmap-legend" aria-label="Activity level legend">
        <span>Less</span>
        {[0, 1, 2, 3, 4].map((level) => (
          <span
            key={level}
            className="activity-heatmap-tile"
            data-level={level}
            aria-hidden="true"
          />
        ))}
        <span>More</span>
      </div>
    </section>
  )
}

export default ActivityHeatmap
