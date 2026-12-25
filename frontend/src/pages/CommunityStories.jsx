import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import UnLoopLoader from '../components/UnLoopLoader'
import './CommunityStories.css'

const TITLE_MAX_LENGTH = 120
const CONTENT_MAX_LENGTH = 5000
const REACTION_PAGE_SIZE = 500
const REACTION_OPTIONS = [
  { type: 'heart', label: 'Heart', icon: '❤️' },
  { type: 'hug', label: 'Hug', icon: '🤗' },
  { type: 'fire', label: 'Fire', icon: '🔥' },
  { type: 'sparkle', label: 'Sparkle', icon: '✨' }
]

function createReactionSummary(stories, reactionRows, userId) {
  const summary = Object.fromEntries(
    stories.map((story) => [
      story.id,
      {
        counts: Object.fromEntries(REACTION_OPTIONS.map(({ type }) => [type, 0])),
        selected: Object.fromEntries(
          REACTION_OPTIONS.map(({ type }) => [type, false])
        )
      }
    ])
  )

  reactionRows.forEach((reaction) => {
    const storySummary = summary[reaction.story_id]
    if (
      !storySummary ||
      !REACTION_OPTIONS.some(({ type }) => type === reaction.reaction_type)
    ) {
      return
    }

    storySummary.counts[reaction.reaction_type] += 1
    if (reaction.user_id === userId) {
      storySummary.selected[reaction.reaction_type] = true
    }
  })

  return summary
}

function formatStoryDate(value) {
  if (!value) return 'Date unavailable'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'

  return date.toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  })
}

function CommunityStories() {
  const [user, setUser] = useState(null)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true)
  const [stories, setStories] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isPublishing, setIsPublishing] = useState(false)
  const [feedError, setFeedError] = useState('')
  const [reactionSummary, setReactionSummary] = useState({})
  const [isLoadingReactions, setIsLoadingReactions] = useState(true)
  const [reactionError, setReactionError] = useState('')
  const [reactionMessage, setReactionMessage] = useState(null)
  const [isTogglingReaction, setIsTogglingReaction] = useState(false)
  const [message, setMessage] = useState(null)
  const [isComposerOpen, setIsComposerOpen] = useState(false)
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [reactionRefreshVersion, setReactionRefreshVersion] = useState(0)
  const [form, setForm] = useState({
    title: '',
    content: '',
    isAnonymous: false
  })
  const reactionLock = useRef(false)
  const navigate = useNavigate()

  useEffect(() => {
    let isActive = true

    async function checkAuthentication() {
      try {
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
        setIsCheckingAuth(false)
      } catch {
        if (isActive) {
          navigate('/login', { replace: true })
        }
      }
    }

    checkAuthentication()

    return () => {
      isActive = false
    }
  }, [navigate])

  useEffect(() => {
    if (isCheckingAuth || !user) return undefined

    let isActive = true

    async function loadStories() {
      setIsLoading(true)
      setFeedError('')

      try {
        const { data, error } = await supabase
          .from('community_stories_feed')
          .select('id, title, content, is_anonymous, created_at, updated_at')
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })

        if (error) {
          throw error
        }

        if (isActive) {
          setStories(data || [])
        }
      } catch {
        if (isActive) {
          setFeedError('We couldn’t load community stories. Please try again.')
        }
      } finally {
        if (isActive) setIsLoading(false)
      }
    }

    loadStories()

    return () => {
      isActive = false
    }
  }, [isCheckingAuth, refreshVersion, user])

  useEffect(() => {
    if (isCheckingAuth || !user) return undefined

    let isActive = true

    async function loadReactions() {
      if (!stories.length) {
        setReactionSummary({})
        setReactionError('')
        setIsLoadingReactions(false)
        return
      }

      setIsLoadingReactions(true)
      setReactionError('')

      try {
        const storyIds = stories.map((story) => story.id)
        const reactionRows = []
        let offset = 0

        while (true) {
          const { data, error } = await supabase
            .from('story_reactions')
            .select('story_id, user_id, reaction_type')
            .in('story_id', storyIds)
            .order('created_at', { ascending: true })
            .order('id', { ascending: true })
            .range(offset, offset + REACTION_PAGE_SIZE - 1)

          if (error) throw error

          reactionRows.push(...(data || []))
          if (!data || data.length < REACTION_PAGE_SIZE) break
          offset += REACTION_PAGE_SIZE
        }

        if (isActive) {
          setReactionSummary(createReactionSummary(stories, reactionRows, user.id))
        }
      } catch {
        if (isActive) {
          setReactionError('We couldn’t load story reactions. Please try again.')
          setReactionSummary({})
        }
      } finally {
        if (isActive) setIsLoadingReactions(false)
      }
    }

    loadReactions()

    return () => {
      isActive = false
    }
  }, [isCheckingAuth, reactionRefreshVersion, stories, user])

  useEffect(() => {
    if (!isComposerOpen) return undefined

    function handleModalKeyDown(event) {
      if (event.key === 'Escape' && !isPublishing) {
        setIsComposerOpen(false)
      }
    }

    window.addEventListener('keydown', handleModalKeyDown)
    return () => window.removeEventListener('keydown', handleModalKeyDown)
  }, [isComposerOpen, isPublishing])

  function updateForm(field, value) {
    setForm((currentForm) => ({ ...currentForm, [field]: value }))
  }

  function refreshStories() {
    setIsLoading(true)
    setRefreshVersion((version) => version + 1)
  }

  async function handleReactionToggle(storyId, reactionType) {
    if (reactionLock.current) return

    reactionLock.current = true
    setIsTogglingReaction(true)
    setReactionMessage(null)

    try {
      const {
        data: { user: authenticatedUser },
        error: authError
      } = await supabase.auth.getUser()

      if (authError || !authenticatedUser) {
        navigate('/login', { replace: true })
        return
      }

      const isSelected =
        reactionSummary[storyId]?.selected[reactionType] === true

      if (isSelected) {
        const { error } = await supabase
          .from('story_reactions')
          .delete()
          .eq('story_id', storyId)
          .eq('user_id', authenticatedUser.id)
          .eq('reaction_type', reactionType)

        if (error) throw error

        setReactionMessage({
          storyId,
          type: 'success',
          text: 'Your reaction was removed.'
        })
      } else {
        const { error } = await supabase.from('story_reactions').insert({
          story_id: storyId,
          user_id: authenticatedUser.id,
          reaction_type: reactionType
        })

        if (error) {
          if (error.code === '23505') {
            setReactionMessage({
              storyId,
              type: 'info',
              text: 'You’ve already added this reaction.'
            })
            setReactionRefreshVersion((version) => version + 1)
            return
          }

          throw error
        }

        setReactionMessage({
          storyId,
          type: 'success',
          text: 'Your reaction was added.'
        })
      }

      setReactionRefreshVersion((version) => version + 1)
    } catch {
      setReactionMessage({
        storyId,
        type: 'error',
        text: 'We couldn’t update your reaction. Please try again.'
      })
    } finally {
      reactionLock.current = false
      setIsTogglingReaction(false)
    }
  }

  async function handlePublish(event) {
    event.preventDefault()
    if (isPublishing) return

    const title = form.title.trim()
    const content = form.content.trim()

    if (!title || !content) {
      setMessage({
        type: 'error',
        text: 'Add both a title and your story before publishing.'
      })
      return
    }

    if (title.length > TITLE_MAX_LENGTH || content.length > CONTENT_MAX_LENGTH) {
      setMessage({
        type: 'error',
        text: 'Your title or story is longer than the allowed limit.'
      })
      return
    }

    setIsPublishing(true)
    setMessage(null)

    try {
      const {
        data: { user: authenticatedUser },
        error: authError
      } = await supabase.auth.getUser()

      if (authError || !authenticatedUser) {
        navigate('/login', { replace: true })
        return
      }

      const { error } = await supabase.from('community_stories').insert({
        user_id: authenticatedUser.id,
        title,
        content,
        is_anonymous: form.isAnonymous
      })

      if (error) {
        throw error
      }

      setForm({ title: '', content: '', isAnonymous: false })
      setMessage({
        type: 'success',
        text: 'Your story has been shared with the community.'
      })
      setIsComposerOpen(false)
      refreshStories()
    } catch {
      setMessage({
        type: 'error',
        text: 'We couldn’t publish your story. Please try again.'
      })
    } finally {
      setIsPublishing(false)
    }
  }

  if (isCheckingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F2EC] px-5">
        <UnLoopLoader />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F6F2EC] text-[#493B32]">
      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
        <section className="mb-8 rounded-[2rem] bg-[#493B32] px-6 py-9 text-white shadow-sm sm:px-10 sm:py-12">
          <p className="text-xs font-bold tracking-[3px] text-[#D9C5AD]">
            A SPACE TO SHARE AND BE HEARD
          </p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-5xl">
            Community Stories
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#E9DED2] sm:text-lg">
            Every journey matters. Your story can inspire someone else.
          </p>
        </section>

        <section
          aria-labelledby="community-feed-heading"
          className="community-story-feed"
        >
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold tracking-[2px] text-[#89745E]">
                  STORIES FROM THE COMMUNITY
                </p>
                <h2 id="community-feed-heading" className="mt-2 text-2xl font-bold">
                  Community feed
                </h2>
              </div>
              <div className="community-story-feed-actions">
                <button
                  type="button"
                  onClick={refreshStories}
                  disabled={isLoading}
                  className="rounded-full border border-[#D8CBBE] bg-white px-4 py-2 text-sm font-semibold text-[#526456] transition hover:bg-[#E9EDE5] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isLoading ? 'Refreshing...' : '↻ Refresh'}
                </button>
                <button
                  type="button"
                  className="community-story-compose-button"
                  aria-haspopup="dialog"
                  onClick={() => {
                    setMessage(null)
                    setIsComposerOpen(true)
                  }}
                >
                  <span aria-hidden="true">+</span>
                  New Story
                </button>
              </div>
            </div>

            {reactionError && (
              <div
                role="alert"
                className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E9DED2] bg-white px-4 py-3 text-sm text-[#934C3D]"
              >
                <span>{reactionError}</span>
                <button
                  type="button"
                  onClick={() =>
                    setReactionRefreshVersion((version) => version + 1)
                  }
                  className="font-semibold text-[#526456] underline underline-offset-2"
                >
                  Retry reactions
                </button>
              </div>
            )}

            {isLoading ? (
              <div className="rounded-3xl border border-[#E9DED2] bg-white p-8 text-center shadow-sm">
                <p className="font-semibold text-[#687C70]" role="status">
                  Loading community stories...
                </p>
              </div>
            ) : feedError ? (
              <div className="rounded-3xl border border-[#E9DED2] bg-white p-6 text-center shadow-sm">
                <p className="text-sm text-[#934C3D]" role="alert">{feedError}</p>
                <button
                  type="button"
                  onClick={refreshStories}
                  className="mt-4 rounded-full bg-[#687C70] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#526456]"
                >
                  Try again
                </button>
              </div>
            ) : stories.length === 0 ? (
              <div className="rounded-3xl border border-[#E9DED2] bg-white px-6 py-12 text-center shadow-sm">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F6F2EC] text-2xl text-[#687C70]">
                  ✦
                </span>
                <h3 className="mt-4 text-lg font-bold">A story starts here</h3>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[#806F60]">
                  There are no stories to show yet. Share yours to help this
                  community grow.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {stories.map((story) => (
                  <article
                    key={story.id}
                    className="rounded-3xl border border-[#E9DED2] bg-white p-6 shadow-sm sm:p-7"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-2 rounded-full bg-[#F6F2EC] px-3 py-1.5 text-xs font-semibold text-[#526456]">
                        <span aria-hidden="true">{story.is_anonymous ? '◉' : '○'}</span>
                        {story.is_anonymous ? 'Anonymous Member' : 'Community Member'}
                      </span>
                      <time
                        dateTime={story.created_at || undefined}
                        className="text-xs text-[#89745E]"
                      >
                        {formatStoryDate(story.created_at)}
                      </time>
                    </div>
                    <h3 className="mt-4 text-xl font-bold leading-snug">{story.title}</h3>
                    <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-[#66574B]">
                      {story.content}
                    </p>
                    <div className="mt-5 border-t border-[#F0E9E1] pt-4">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold tracking-wide text-[#806F60]">
                          Send a little support
                        </p>
                        {isLoadingReactions && (
                          <span className="text-xs text-[#89745E]" role="status">
                            Loading reactions...
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                        {REACTION_OPTIONS.map((reaction) => {
                          const isSelected =
                            reactionSummary[story.id]?.selected[reaction.type] ===
                            true
                          const count =
                            reactionSummary[story.id]?.counts[reaction.type] || 0

                          return (
                            <button
                              key={reaction.type}
                              type="button"
                              aria-pressed={isSelected}
                              aria-label={`${reaction.label}, ${count} reactions${isSelected ? ', selected' : ''}`}
                              onClick={() =>
                                handleReactionToggle(story.id, reaction.type)
                              }
                              disabled={
                                isLoadingReactions ||
                                Boolean(reactionError) ||
                                isTogglingReaction
                              }
                              className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                                isSelected
                                  ? 'border-[#687C70] bg-[#E9EDE5] text-[#526456] shadow-sm'
                                  : 'border-[#E9DED2] bg-white text-[#493B32] hover:bg-[#F6F2EC]'
                              }`}
                            >
                              <span aria-hidden="true">{reaction.icon}</span>
                              <span>{reaction.label}</span>
                              <span className="rounded-full bg-black/5 px-2 py-0.5 text-xs">
                                {count}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                      {reactionMessage?.storyId === story.id && (
                        <p
                          role="status"
                          className={`mt-3 text-xs ${
                            reactionMessage.type === 'error'
                              ? 'text-[#934C3D]'
                              : reactionMessage.type === 'info'
                                ? 'text-[#806F60]'
                                : 'text-[#526456]'
                          }`}
                        >
                          {reactionMessage.text}
                        </p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
        </section>

        {isComposerOpen && (
          <div
            className="community-story-modal-backdrop"
            onClick={(event) => {
              if (event.target === event.currentTarget && !isPublishing) {
                setIsComposerOpen(false)
              }
            }}
          >
            <section
              className="community-story-modal-card"
              role="dialog"
              aria-modal="true"
              aria-labelledby="community-story-modal-title"
            >
              <header className="community-story-modal-header">
                <div>
                  <p className="text-xs font-bold tracking-[2px] text-[#89745E]">
                    YOUR VOICE MATTERS
                  </p>
                  <h2
                    id="community-story-modal-title"
                    className="mt-2 text-2xl font-bold"
                  >
                    Publish a story
                  </h2>
                </div>
                <button
                  type="button"
                  className="community-story-modal-close"
                  aria-label="Close story composer"
                  disabled={isPublishing}
                  onClick={() => setIsComposerOpen(false)}
                >
                  ×
                </button>
              </header>

              <div className="community-story-modal-content">
                <p className="mb-6 text-sm leading-relaxed text-[#806F60]">
                  Share a moment, a lesson, or a step forward. You choose
                  whether your story is anonymous.
                </p>

                <form onSubmit={handlePublish} className="space-y-5">
                  <p className="rounded-2xl bg-[#F6F2EC] p-4 text-xs leading-relaxed text-[#806F60]">
                    Keep yourself and others safe: don’t include full names,
                    school names, addresses, phone numbers, or other identifying
                    details. In-app story reporting is not available yet; if
                    something feels unsafe, speak with a trusted adult.
                  </p>
                  <div>
                    <label
                      htmlFor="story-title"
                      className="mb-2 block text-sm font-semibold"
                    >
                      Story title
                    </label>
                    <input
                      id="story-title"
                      type="text"
                      value={form.title}
                      onChange={(event) =>
                        updateForm('title', event.target.value)
                      }
                      maxLength={TITLE_MAX_LENGTH}
                      placeholder="Give your story a title"
                      required
                      autoFocus
                      className="w-full rounded-xl border border-[#E5DCD1] bg-[#FAF8F4] px-4 py-3 text-[#493B32] outline-none transition placeholder:text-[#A09284] focus:border-[#687C70] focus:ring-2 focus:ring-[#687C70]/20"
                    />
                    <p className="mt-1 text-right text-xs text-[#89745E]">
                      {form.title.length}/{TITLE_MAX_LENGTH}
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="story-content"
                      className="mb-2 block text-sm font-semibold"
                    >
                      Your story
                    </label>
                    <textarea
                      id="story-content"
                      value={form.content}
                      onChange={(event) =>
                        updateForm('content', event.target.value)
                      }
                      maxLength={CONTENT_MAX_LENGTH}
                      placeholder="What would you like the community to know?"
                      rows={8}
                      required
                      className="w-full resize-y rounded-xl border border-[#E5DCD1] bg-[#FAF8F4] px-4 py-3 text-[#493B32] outline-none transition placeholder:text-[#A09284] focus:border-[#687C70] focus:ring-2 focus:ring-[#687C70]/20"
                    />
                    <p className="mt-1 text-right text-xs text-[#89745E]">
                      {form.content.length}/{CONTENT_MAX_LENGTH}
                    </p>
                  </div>

                  <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-[#F6F2EC] p-4">
                    <input
                      type="checkbox"
                      checked={form.isAnonymous}
                      onChange={(event) =>
                        updateForm('isAnonymous', event.target.checked)
                      }
                      className="mt-1 h-4 w-4 accent-[#687C70]"
                    />
                    <span>
                      <span className="block text-sm font-semibold">
                        Share anonymously
                      </span>
                      <span className="mt-1 block text-xs leading-relaxed text-[#806F60]">
                        Your name won’t be shown with this story.
                      </span>
                    </span>
                  </label>

                  {message && (
                    <p
                      role="status"
                      className={`rounded-xl p-3 text-sm ${
                        message.type === 'success'
                          ? 'bg-[#E9EDE5] text-[#526456]'
                          : 'bg-[#F8E8E3] text-[#934C3D]'
                      }`}
                    >
                      {message.text}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isPublishing}
                    className="w-full rounded-xl bg-[#687C70] px-5 py-3.5 font-bold text-white shadow-sm transition hover:bg-[#526456] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isPublishing ? 'Publishing...' : 'Publish story'}
                  </button>
                </form>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  )
}

export default CommunityStories
