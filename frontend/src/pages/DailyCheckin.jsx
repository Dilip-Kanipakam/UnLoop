import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'

const ratingOptions = [
  { value: 1, label: 'Low', description: 'A tough day' },
  { value: 2, label: 'A little', description: 'A bit below usual' },
  { value: 3, label: 'Okay', description: 'Somewhere in the middle' },
  { value: 4, label: 'Good', description: 'Feeling pretty good' },
  { value: 5, label: 'Great', description: 'Feeling your best' }
]

const ratingFields = [
  {
    key: 'mood_score',
    title: 'Mood',
    question: 'How have you been feeling today?',
    icon: '☼'
  },
  {
    key: 'energy_level',
    title: 'Energy',
    question: 'How much energy have you had today?',
    icon: '↗'
  },
  {
    key: 'focus_level',
    title: 'Focus',
    question: 'How easy was it to focus today?',
    icon: '◎'
  }
]

function getLocalDate() {
  const date = new Date()
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function formatDate(date) {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  })
}

function getRatingLabel(value) {
  return ratingOptions.find((option) => option.value === value)?.label || '—'
}

function DailyCheckin() {
  const [user, setUser] = useState(null)
  const [checkins, setCheckins] = useState([])
  const [ratings, setRatings] = useState({
    mood_score: 0,
    energy_level: 0,
    focus_level: 0
  })
  const [reflection, setReflection] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [message, setMessage] = useState(null)
  const submitLock = useRef(false)
  const navigate = useNavigate()

  const todayCheckin = checkins.find(
    (checkin) => checkin.checkin_date === getLocalDate()
  )

  async function loadCheckins(userId) {
    setLoadError('')

    try {
      const { data, error } = await supabase
        .from('wellbeing_checkins')
        .select(
          'id, user_id, checkin_date, mood_score, energy_level, focus_level, reflection_note'
        )
        .eq('user_id', userId)
        .order('checkin_date', { ascending: false })
        .order('created_at', { ascending: false })

      if (error) {
        setLoadError('We couldn’t load your check-ins. Please try again.')
        return false
      }

      setCheckins(data || [])
      const todaysCheckin = data?.find(
        (checkin) => checkin.checkin_date === getLocalDate()
      )

      if (todaysCheckin) {
        setRatings({
          mood_score: todaysCheckin.mood_score,
          energy_level: todaysCheckin.energy_level,
          focus_level: todaysCheckin.focus_level
        })
        setReflection(todaysCheckin.reflection_note || '')
      }

      return true
    } catch {
      setLoadError('We couldn’t load your check-ins. Please try again.')
      return false
    }
  }

  useEffect(() => {
    let isActive = true

    async function initialize() {
      const {
        data: { user: authenticatedUser },
        error
      } = await supabase.auth.getUser()

      if (!isActive) return

      if (error || !authenticatedUser) {
        navigate('/login', { replace: true })
        return
      }

      setUser(authenticatedUser)
      const loaded = await loadCheckins(authenticatedUser.id)

      if (isActive && loaded) {
        setIsLoading(false)
      } else if (isActive) {
        setIsLoading(false)
      }
    }

    initialize()

    return () => {
      isActive = false
    }
  }, [navigate])

  async function retryLoading() {
    if (!user) return

    setIsLoading(true)
    await loadCheckins(user.id)
    setIsLoading(false)
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (!user || isSaving || submitLock.current || loadError) return

    if (Object.values(ratings).some((rating) => rating < 1 || rating > 5)) {
      setMessage({
        type: 'error',
        text: 'Choose a rating for your mood, energy, and focus before saving.'
      })
      return
    }

    submitLock.current = true
    setIsSaving(true)
    setMessage(null)

    const values = {
      mood_score: ratings.mood_score,
      energy_level: ratings.energy_level,
      focus_level: ratings.focus_level,
      reflection_note: reflection.trim() || null
    }

    try {
      const result = todayCheckin
        ? await supabase
            .from('wellbeing_checkins')
            .update(values)
            .eq('id', todayCheckin.id)
            .eq('user_id', user.id)
            .select()
            .single()
        : await supabase
            .from('wellbeing_checkins')
            .insert({ ...values, user_id: user.id })
            .select()
            .single()

      if (result.error?.code === '23505') {
        await loadCheckins(user.id)
        setMessage({
          type: 'error',
          text: 'A check-in for today already exists. We’ve refreshed it so you can update it.'
        })
      } else if (result.error) {
        setMessage({
          type: 'error',
          text: 'Your check-in couldn’t be saved. Please try again.'
        })
      } else {
        const loaded = await loadCheckins(user.id)
        setMessage({
          type: loaded ? 'success' : 'error',
          text: loaded
            ? todayCheckin
              ? 'Your check-in has been updated. Thanks for taking a moment for yourself.'
              : 'Your check-in is saved. Thanks for taking a moment for yourself.'
            : 'Your check-in was saved, but we couldn’t refresh your history. Please retry loading it.'
        })
      }
    } catch {
      setMessage({
        type: 'error',
        text: 'Your check-in couldn’t be saved. Please try again.'
      })
    } finally {
      submitLock.current = false
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F6F2EC] flex items-center justify-center">
        <p className="font-semibold text-[#687C70] animate-pulse">
          Making space for your check-in...
        </p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F6F2EC] text-[#493B32]">
      <header className="border-b border-[#E9DED2] bg-white/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <Link to="/dashboard" className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#493B32] text-2xl text-[#E9DED2]">
              ⟲
            </span>
            <span>
              <span className="block text-lg font-bold">UnLoop</span>
              <span className="block text-xs text-[#89745E]">
                Your space to grow
              </span>
            </span>
          </Link>
          <Link
            to="/dashboard"
            className="rounded-full px-4 py-2 text-sm font-semibold text-[#687C70] transition hover:bg-[#E9EDE5]"
          >
            ← Dashboard
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
        <section className="relative mb-8 overflow-hidden rounded-[32px] bg-[#E9DED2] px-6 py-8 shadow-sm sm:px-10 sm:py-10">
          <div className="absolute -right-10 -top-20 h-56 w-56 rounded-full border-[22px] border-[#687C70]/15 sm:right-12 sm:top-[-105px] sm:h-72 sm:w-72" />
          <div className="absolute -bottom-28 right-40 h-40 w-40 rounded-full border-[16px] border-[#A47748]/15" />
          <div className="relative z-10 max-w-2xl">
            <p className="text-xs font-bold tracking-[3px] text-[#89745E]">
              A MOMENT FOR YOU
            </p>
            <h1 className="mt-3 text-3xl font-extrabold leading-tight sm:text-4xl">
              How are you, really?
            </h1>
            <p className="mt-3 max-w-xl leading-relaxed text-[#6D5948]">
              There’s no right or wrong answer. Take a breath, check in with
              yourself, and notice how today feels.
            </p>
            <p className="mt-5 text-sm font-semibold text-[#687C70]">
              {formatDate(getLocalDate())}
            </p>
          </div>
        </section>

        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
          <section className="rounded-[28px] border border-[#E9DED2] bg-white p-5 shadow-sm sm:p-8">
            <div className="mb-7 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold tracking-[2px] text-[#89745E]">
                  DAILY CHECK-IN
                </p>
                <h2 className="mt-2 text-2xl font-bold">
                  {todayCheckin ? 'Today, revisited' : 'A quick check-in'}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#806F60]">
                  Pick the number that feels closest. Your check-ins are just
                  for you.
                </p>
              </div>
              <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E9EDE5] text-2xl text-[#687C70] sm:flex">
                ♡
              </span>
            </div>

            {loadError && (
              <div
                role="alert"
                className="mb-6 flex flex-col gap-3 rounded-2xl bg-[#F8E8E3] p-4 text-sm text-[#934C3D] sm:flex-row sm:items-center sm:justify-between"
              >
                <p>{loadError}</p>
                <button
                  type="button"
                  onClick={retryLoading}
                  className="shrink-0 font-bold underline underline-offset-2"
                >
                  Try again
                </button>
              </div>
            )}

            {message && (
              <div
                role={message.type === 'error' ? 'alert' : 'status'}
                className={`mb-6 rounded-2xl p-4 text-sm ${
                  message.type === 'success'
                    ? 'bg-[#E9EDE5] text-[#435849]'
                    : 'bg-[#F8E8E3] text-[#934C3D]'
                }`}
              >
                {message.text}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="space-y-7">
                {ratingFields.map((field) => (
                  <fieldset key={field.key}>
                    <legend className="flex items-center gap-3 font-bold">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F6F2EC] text-xl text-[#687C70]">
                        {field.icon}
                      </span>
                      <span>
                        <span className="block">{field.title}</span>
                        <span className="mt-0.5 block text-sm font-normal text-[#806F60]">
                          {field.question}
                        </span>
                      </span>
                    </legend>
                    <div className="mt-4 grid grid-cols-5 gap-2 sm:gap-3">
                      {ratingOptions.map((option) => {
                        const selected = ratings[field.key] === option.value

                        return (
                          <button
                            key={option.value}
                            type="button"
                            aria-pressed={selected}
                            aria-label={`${field.title}: ${option.value}, ${option.label}`}
                            onClick={() =>
                              setRatings((current) => ({
                                ...current,
                                [field.key]: option.value
                              }))
                            }
                            className={`group rounded-2xl border px-1 py-3 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#687C70] sm:px-2 ${
                              selected
                                ? 'border-[#687C70] bg-[#687C70] text-white shadow-md'
                                : 'border-[#E9DED2] bg-[#FCFBF9] text-[#493B32] hover:border-[#9DAA9F] hover:bg-[#F4F5F1]'
                            }`}
                          >
                            <span className="block text-lg font-bold">
                              {option.value}
                            </span>
                            <span className="mt-1 block text-[10px] font-semibold sm:text-xs">
                              {option.label}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                    <p className="mt-2 text-xs text-[#89745E]">
                      {ratings[field.key]
                        ? ratingOptions.find(
                            (option) => option.value === ratings[field.key]
                          )?.description
                        : '1 is low · 5 is great'}
                    </p>
                  </fieldset>
                ))}
              </div>

              <div className="mt-8">
                <label
                  htmlFor="reflection"
                  className="block font-bold text-[#493B32]"
                >
                  Anything on your mind?
                  <span className="ml-2 text-sm font-normal text-[#89745E]">
                    Optional
                  </span>
                </label>
                <p className="mt-1 text-sm text-[#806F60]">
                  A few words about your day, or leave this blank.
                </p>
                <textarea
                  id="reflection"
                  value={reflection}
                  onChange={(event) => setReflection(event.target.value)}
                  rows={4}
                  maxLength={1000}
                  placeholder="What went well? What would you like to remember?"
                  className="mt-3 w-full resize-y rounded-2xl border border-[#E9DED2] bg-[#FCFBF9] px-4 py-3 text-[#493B32] outline-none transition placeholder:text-[#A09284] focus:border-[#687C70] focus:ring-2 focus:ring-[#687C70]/15"
                />
                <p className="mt-1 text-right text-xs text-[#89745E]">
                  {reflection.length}/1000
                </p>
              </div>

              <button
                type="submit"
                disabled={isSaving || Boolean(loadError)}
                className="mt-5 w-full rounded-2xl bg-[#687C70] px-6 py-4 font-bold text-white shadow-md transition hover:bg-[#526456] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSaving
                  ? 'Saving your check-in...'
                  : todayCheckin
                    ? 'Update today’s check-in →'
                    : 'Save today’s check-in →'}
              </button>
              <p className="mt-3 text-center text-xs text-[#89745E]">
                One check-in each day. You can update today’s entry anytime.
              </p>
            </form>
          </section>

          <section>
            <div className="mb-4">
              <p className="text-xs font-bold tracking-[3px] text-[#89745E]">
                YOUR REFLECTIONS
              </p>
              <h2 className="mt-2 text-2xl font-bold">Previous check-ins</h2>
              <p className="mt-1 text-sm text-[#806F60]">
                A gentle look at how your days have been.
              </p>
            </div>

            {checkins.length === 0 ? (
              <div className="rounded-[28px] border border-dashed border-[#CDBEAE] bg-white/70 p-8 text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#E9EDE5] text-2xl text-[#687C70]">
                  ◎
                </span>
                <h3 className="mt-4 font-bold">Your story starts here</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#806F60]">
                  Once you save a check-in, it’ll show up here for you to look
                  back on.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {checkins.map((checkin) => (
                  <article
                    key={checkin.id}
                    className="rounded-[24px] border border-[#E9DED2] bg-white p-5 shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-bold">
                        {formatDate(checkin.checkin_date)}
                      </h3>
                      {checkin.checkin_date === getLocalDate() && (
                        <span className="rounded-full bg-[#E9EDE5] px-3 py-1 text-xs font-bold text-[#526456]">
                          Today
                        </span>
                      )}
                    </div>
                    <div className="mt-4 grid grid-cols-3 gap-2">
                      {ratingFields.map((field) => (
                        <div
                          key={field.key}
                          className="rounded-2xl bg-[#F6F2EC] p-3"
                        >
                          <p className="text-xs text-[#89745E]">
                            {field.title}
                          </p>
                          <p className="mt-1 text-sm font-bold">
                            {getRatingLabel(checkin[field.key])}
                          </p>
                        </div>
                      ))}
                    </div>
                    {checkin.reflection_note && (
                      <div className="mt-4 border-t border-[#EEE8E0] pt-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-[#89745E]">
                          Reflection
                        </p>
                        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#493B32]">
                          {checkin.reflection_note}
                        </p>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        <p className="mt-10 text-center text-sm text-[#89745E]">
          No perfect days needed. Noticing is already a positive step.
        </p>
      </main>
    </div>
  )
}

export default DailyCheckin
