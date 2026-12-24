import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import ModulePage from '../components/ModulePage'

function getLocalDate() {
  const date = new Date()
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function Recommendations() {
  const [checkins, setCheckins] = useState([])
  const [missions, setMissions] = useState([])
  const [completedMissionIds, setCompletedMissionIds] = useState(new Set())
  const [errors, setErrors] = useState({})
  const [isLoading, setIsLoading] = useState(true)
  const [refreshVersion, setRefreshVersion] = useState(0)
  const navigate = useNavigate()

  useEffect(() => {
    let isActive = true

    async function loadRecommendations() {
      setIsLoading(true)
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

        const [checkinsResult, missionsResult, completionsResult] =
          await Promise.all([
            supabase
              .from('wellbeing_checkins')
              .select('checkin_date, mood_score, energy_level, focus_level')
              .eq('user_id', user.id)
              .order('checkin_date', { ascending: false })
              .order('created_at', { ascending: false })
              .limit(7),
            supabase
              .from('missions')
              .select('id, title, description, category, is_active')
              .eq('is_active', true)
              .order('created_at', { ascending: false }),
            supabase
              .from('user_missions')
              .select('mission_id, completed_date')
              .eq('user_id', user.id)
              .eq('completed_date', getLocalDate())
          ])

        if (!isActive) return
        setCheckins(checkinsResult.data || [])
        setMissions(missionsResult.data || [])
        setCompletedMissionIds(
          new Set((completionsResult.data || []).map((row) => row.mission_id))
        )
        setErrors({
          checkins: checkinsResult.error,
          missions: missionsResult.error,
          completions: completionsResult.error
        })
      } catch {
        if (isActive) {
          setErrors({
            page: 'Recommendations could not be loaded. Please try again.'
          })
        }
      } finally {
        if (isActive) setIsLoading(false)
      }
    }

    loadRecommendations()
    return () => {
      isActive = false
    }
  }, [navigate, refreshVersion])

  const latestCheckin = checkins[0]
  const recommendations = latestCheckin
    ? [
        latestCheckin.mood_score != null &&
          latestCheckin.mood_score <= 2 && {
          title: 'Make room for a little connection',
          text: 'If it feels right, message someone you trust or spend a few minutes with a supportive person. Your check-in is a reflection, not a diagnosis.'
        },
        latestCheckin.energy_level != null &&
          latestCheckin.energy_level <= 2 && {
          title: 'Choose a gentle reset',
          text: 'A short stretch, some water, or a quiet rest can be a manageable option. Pick what feels comfortable for you.'
        },
        latestCheckin.focus_level != null &&
          latestCheckin.focus_level <= 2 && {
          title: 'Try one small step',
          text: 'Choose a task that takes a few minutes, then pause. Breaking a goal into smaller pieces can make it easier to start.'
        }
      ].filter(Boolean)
    : []
  const availableMissions = missions.filter(
    (mission) => !completedMissionIds.has(mission.id)
  )

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F2EC]">
        <p className="font-semibold text-[#687C70]" role="status">
          Finding a few ideas for you...
        </p>
      </div>
    )
  }

  return (
    <ModulePage
      eyebrow="IDEAS FOR YOUR NEXT SMALL STEP"
      title="Recommendations"
      description="Optional, practical ideas based on the check-in ratings and missions you chose to share with UnLoop."
    >
      {errors.page && (
        <div
          role="alert"
          className="mb-5 rounded-2xl bg-[#F8E8E3] p-4 text-sm text-[#934C3D]"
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

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(300px,0.9fr)]">
        <article className="rounded-3xl border border-[#E9DED2] bg-white p-6 shadow-sm sm:p-8">
          <p className="text-xs font-bold tracking-[2px] text-[#89745E]">
            A GENTLE SUGGESTION
          </p>
          <h2 className="mt-2 text-2xl font-bold">Start where you are</h2>
          {errors.checkins ? (
            <p className="mt-4 text-sm text-[#934C3D]" role="alert">
              Your check-in could not be loaded. You can still explore the mission ideas.
            </p>
          ) : recommendations.length ? (
            <ul className="mt-5 space-y-3">
              {recommendations.map((recommendation) => (
                <li
                  key={recommendation.title}
                  className="rounded-2xl bg-[#F6F2EC] p-4"
                >
                  <h3 className="font-bold">{recommendation.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#806F60]">
                    {recommendation.text}
                  </p>
                </li>
              ))}
            </ul>
          ) : latestCheckin ? (
            <p className="mt-4 rounded-2xl bg-[#E9EDE5] p-5 leading-relaxed text-[#526456]">
              Your latest ratings don’t point to one particular activity—and that’s okay. Choose something that feels enjoyable or restorative today.
            </p>
          ) : (
            <div className="mt-4 rounded-2xl bg-[#F6F2EC] p-5">
              <p className="text-sm leading-relaxed text-[#806F60]">
                There’s no check-in to base a suggestion on yet. You can explore general ideas or add a check-in whenever you choose.
              </p>
              <Link
                to="/daily-checkin"
                className="mt-3 inline-block font-semibold text-[#526456] underline underline-offset-2"
              >
                Go to Daily Check-in
              </Link>
            </div>
          )}
          {latestCheckin && (
            <p className="mt-4 text-xs leading-relaxed text-[#89745E]">
              Suggestions use only your rating scores; reflection notes are not read here. You decide what, if anything, to try.
            </p>
          )}
        </article>

        <article className="rounded-3xl border border-[#E9DED2] bg-[#493B32] p-6 text-white shadow-sm sm:p-8">
          <p className="text-xs font-bold tracking-[2px] text-[#D9C5AD]">
            A REMINDER
          </p>
          <h2 className="mt-2 text-2xl font-bold">Progress can be small.</h2>
          <p className="mt-3 leading-relaxed text-[#E9DED2]">
            You don’t have to change everything today. A pause, a kind message to yourself, or asking for support can count as a meaningful next step.
          </p>
          <Link
            to="/trusted-resources"
            className="mt-5 inline-flex rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#493B32] transition hover:bg-[#F6F2EC]"
          >
            Explore trusted support
          </Link>
        </article>
      </section>

      <section className="mt-7 rounded-3xl border border-[#E9DED2] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-[2px] text-[#89745E]">
              REAL MISSIONS FROM UNLOOP
            </p>
            <h2 className="mt-2 text-2xl font-bold">Choose an achievable activity</h2>
          </div>
          <Link
            to="/dashboard#daily-missions"
            className="text-sm font-bold text-[#526456] underline underline-offset-2"
          >
            Open missions
          </Link>
        </div>
        {errors.missions || errors.completions ? (
          <p className="mt-4 rounded-2xl bg-[#F8E8E3] p-4 text-sm text-[#934C3D]" role="alert">
            Mission suggestions couldn’t be loaded right now.
          </p>
        ) : availableMissions.length ? (
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {availableMissions.slice(0, 6).map((mission) => (
              <li
                key={mission.id}
                className="rounded-2xl border border-[#E9DED2] bg-[#FCFBF9] p-5"
              >
                <p className="text-xs font-bold uppercase tracking-wide text-[#89745E]">
                  {mission.category || 'Mission'}
                </p>
                <h3 className="mt-2 font-bold">{mission.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#806F60]">
                  {mission.description}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-2xl bg-[#F6F2EC] p-5 text-sm text-[#806F60]">
            {missions.length
              ? 'You’ve completed today’s available missions. Take a moment to appreciate that.'
              : 'There are no active missions to recommend right now.'}
          </p>
        )}
      </section>
    </ModulePage>
  )
}

export default Recommendations
