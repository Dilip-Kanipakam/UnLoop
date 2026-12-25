import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import ModulePage from '../components/ModulePage'
import UnLoopLoader from '../components/UnLoopLoader'

function formatAccountDate(value) {
  if (!value) return 'Unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Unavailable'
  return date.toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  })
}

function Settings() {
  const [user, setUser] = useState(null)
  const [fullName, setFullName] = useState('')
  const [username, setUsername] = useState('')
  const [bio, setBio] = useState('')
  const [profileName, setProfileName] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [message, setMessage] = useState(null)
  const [loadError, setLoadError] = useState('')
  const navigate = useNavigate()
  const savedBio =
    typeof user?.user_metadata?.bio === 'string'
      ? user.user_metadata.bio.trim()
      : ''

  useEffect(() => {
    let isActive = true

    async function loadSettings() {
      try {
        const {
          data: { user: authenticatedUser },
          error: authError
        } = await supabase.auth.getUser()

        if (!isActive) return
        if (authError || !authenticatedUser) {
          navigate('/login', { replace: true })
          return
        }

        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('id', authenticatedUser.id)
          .maybeSingle()

        if (!isActive) return
        setUser(authenticatedUser)
        const metadata = authenticatedUser.user_metadata || {}
        const savedName = metadata.full_name || profile?.full_name || ''
        setFullName(savedName)
        setProfileName(savedName)
        setUsername(metadata.username || '')
        setBio(typeof metadata.bio === 'string' ? metadata.bio : '')
        if (profileError) {
          setLoadError(
            'Your profile name could not be loaded from your profile record. You can still update the name saved with your account.'
          )
        }
      } catch {
        if (isActive) {
          setLoadError('Your settings could not be loaded. Please try again.')
        }
      } finally {
        if (isActive) setIsLoading(false)
      }
    }

    loadSettings()
    return () => {
      isActive = false
    }
  }, [navigate])

  async function handleSave(event) {
    event.preventDefault()
    if (!user || isSaving) return

    const nextName = fullName.trim()
    const nextUsername = username.trim()
    const nextBio = bio.trim()
    if (!nextName || !nextUsername) {
      setMessage({
        type: 'error',
        text: 'Enter both your name and username before saving.'
      })
      return
    }

    if (nextBio.length > 250) {
      setMessage({
        type: 'error',
        text: 'Your bio must be 250 characters or fewer.'
      })
      return
    }

    setIsSaving(true)
    setMessage(null)
    try {
      const { data, error } = await supabase.auth.updateUser({
        data: {
          ...(user.user_metadata || {}),
          full_name: nextName,
          username: nextUsername,
          bio: nextBio
        }
      })

      if (error) {
        setMessage({
          type: 'error',
          text: 'Your profile changes could not be saved. Please try again.'
        })
      } else {
        setUser(data.user)
        setProfileName(nextName)
        setMessage({
          type: 'success',
          text: 'Your account profile was updated.'
        })
      }
    } catch {
      setMessage({
        type: 'error',
        text: 'Your profile changes could not be saved. Please try again.'
      })
    } finally {
      setIsSaving(false)
    }
  }

  async function handleLogout() {
    if (isLoggingOut) return
    setIsLoggingOut(true)
    setMessage(null)
    try {
      const { error } = await supabase.auth.signOut()
      if (error) {
        setMessage({
          type: 'error',
          text: 'You could not be logged out. Please try again.'
        })
      } else {
        navigate('/login', { replace: true })
      }
    } catch {
      setMessage({
        type: 'error',
        text: 'You could not be logged out. Please try again.'
      })
    } finally {
      setIsLoggingOut(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F2EC]">
        <UnLoopLoader />
      </div>
    )
  }

  return (
    <ModulePage
      eyebrow="YOUR ACCOUNT"
      title="Settings"
      description="Review your account details and update the profile information saved with your sign-in."
    >
      <div className="mx-auto grid max-w-4xl gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className="rounded-3xl border border-[#E9DED2] bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-2xl font-bold">Profile information</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#806F60]">
            These fields update your own Supabase authentication profile. Your email address is managed separately by your sign-in account.
          </p>
          {loadError && (
            <p
              role="status"
              className="mt-4 rounded-2xl bg-[#F5EEE4] p-4 text-sm text-[#66574B]"
            >
              {loadError}
            </p>
          )}
          {message && (
            <p
              role={message.type === 'error' ? 'alert' : 'status'}
              className={`mt-4 rounded-2xl p-4 text-sm ${
                message.type === 'success'
                  ? 'bg-[#E9EDE5] text-[#435849]'
                  : 'bg-[#F8E8E3] text-[#934C3D]'
              }`}
            >
              {message.text}
            </p>
          )}
          <form onSubmit={handleSave} className="mt-6 space-y-5">
            <div>
              <label htmlFor="settings-full-name" className="mb-2 block text-sm font-semibold">
                Full name
              </label>
              <input
                id="settings-full-name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                autoComplete="name"
                required
                className="w-full rounded-xl border border-[#E5DCD1] bg-[#FAF8F4] px-4 py-3 outline-none transition focus:border-[#687C70] focus:ring-2 focus:ring-[#687C70]/20"
              />
            </div>
            <div>
              <label htmlFor="settings-username" className="mb-2 block text-sm font-semibold">
                Username
              </label>
              <input
                id="settings-username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoComplete="username"
                required
                className="w-full rounded-xl border border-[#E5DCD1] bg-[#FAF8F4] px-4 py-3 outline-none transition focus:border-[#687C70] focus:ring-2 focus:ring-[#687C70]/20"
              />
            </div>
            <div>
              <label htmlFor="settings-bio" className="mb-2 block text-sm font-semibold">
                Bio
              </label>
              <textarea
                id="settings-bio"
                value={bio}
                onChange={(event) => setBio(event.target.value)}
                rows={3}
                maxLength={250}
                placeholder="Tell the community a little about yourself..."
                className="w-full resize-y rounded-xl border border-[#E5DCD1] bg-[#FAF8F4] px-4 py-3 outline-none transition placeholder:text-[#A09284] focus:border-[#687C70] focus:ring-2 focus:ring-[#687C70]/20"
              />
              <p className="mt-1 text-right text-xs text-[#89745E]">
                {bio.length}/250
              </p>
            </div>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-xl bg-[#687C70] px-6 py-3 font-semibold text-white transition hover:bg-[#526456] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving ? 'Saving...' : 'Save profile'}
            </button>
          </form>
        </section>

        <aside className="settings-side-column">
          <section className="settings-side-card rounded-3xl border border-[#E9DED2] bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold">Account information</h2>
            <dl className="mt-4 space-y-4 text-sm">
              <div>
                <dt className="text-[#89745E]">Email address</dt>
                <dd className="mt-1 break-all font-semibold">{user?.email || 'Unavailable'}</dd>
              </div>
              <div>
                <dt className="text-[#89745E]">Member since</dt>
                <dd className="mt-1 font-semibold">{formatAccountDate(user?.created_at)}</dd>
              </div>
              {profileName && (
                <div>
                  <dt className="text-[#89745E]">Profile name</dt>
                  <dd className="mt-1 font-semibold">{profileName}</dd>
                </div>
              )}
              <div>
                <dt className="text-[#89745E]">Bio</dt>
                <dd className="mt-1 whitespace-pre-wrap break-words font-semibold">
                  {savedBio || 'Not added yet'}
                </dd>
              </div>
            </dl>
          </section>
          <section className="settings-side-card rounded-3xl border border-[#E9DED2] bg-[#F5EEE4] p-6">
            <h2 className="text-lg font-bold">Sign out safely</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#66574B]">
              Signing out removes this session from the current browser.
            </p>
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="mt-4 w-full rounded-xl border border-[#B99C7D] px-4 py-3 text-sm font-semibold transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoggingOut ? 'Signing out...' : 'Log out'}
            </button>
          </section>
        </aside>
      </div>
    </ModulePage>
  )
}

export default Settings
