import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'

const REQUEST_FIELDS =
  'id, sender_id, receiver_id, status, created_at, updated_at'

function sameUserId(firstId, secondId) {
  return (
    typeof firstId === 'string' &&
    typeof secondId === 'string' &&
    firstId.trim().toLowerCase() === secondId.trim().toLowerCase()
  )
}

function formatDatabaseError(error) {
  const details = [
    error?.code ? `Code: ${error.code}` : '',
    error?.message ||
      (typeof error === 'string' ? error : 'Unknown Supabase error'),
    error?.details ? `Details: ${error.details}` : '',
    error?.hint ? `Hint: ${error.hint}` : ''
  ]

  return details.filter(Boolean).join(' — ')
}

function formatRequestDate(value) {
  if (!value) return 'Date unavailable'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })
}

function getStatusStyles(status) {
  if (status === 'accepted') return 'bg-[#E9EDE5] text-[#526456]'
  if (status === 'declined') return 'bg-[#F4E7E1] text-[#8A5547]'
  return 'bg-[#F6F2EC] text-[#806F60]'
}

function Connections() {
  const [user, setUser] = useState(null)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true)
  const [incomingRequests, setIncomingRequests] = useState([])
  const [outgoingRequests, setOutgoingRequests] = useState([])
  const [members, setMembers] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [incomingError, setIncomingError] = useState('')
  const [outgoingError, setOutgoingError] = useState('')
  const [memberError, setMemberError] = useState('')
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState(null)
  const [busyAction, setBusyAction] = useState('')
  const [refreshVersion, setRefreshVersion] = useState(0)
  const actionLock = useRef(false)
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

    async function loadConnections() {
      setIsLoading(true)
      setIncomingError('')
      setOutgoingError('')
      setMemberError('')

      try {
        const [incomingResult, outgoingResult, membersResult] =
          await Promise.all([
            Promise.resolve(
              supabase
                .from('connection_requests')
                .select(REQUEST_FIELDS)
                .eq('receiver_id', user.id)
                .order('created_at', { ascending: false })
                .order('id', { ascending: false })
            ).catch((error) => ({ data: null, error })),
            Promise.resolve(
              supabase
                .from('connection_requests')
                .select(REQUEST_FIELDS)
                .eq('sender_id', user.id)
                .order('created_at', { ascending: false })
                .order('id', { ascending: false })
            ).catch((error) => ({ data: null, error })),
            Promise.resolve(
              supabase
                .from('community_directory')
                .select('id, display_name')
                .neq('id', user.id)
            ).catch((error) => ({ data: null, error }))
          ])

        if (!isActive) return

        if (import.meta.env.DEV) {
          console.debug('[Connections] authenticated user ID:', user.id)
          console.debug(
            '[Connections] community_directory ID comparisons:',
            (membersResult.data || []).map((member) => ({
              memberId: member.id,
              matchesAuthenticatedUser: sameUserId(member.id, user.id)
            }))
          )
        }

        setIncomingRequests(incomingResult.data || [])
        setOutgoingRequests(outgoingResult.data || [])
        setMembers(
          (membersResult.data || []).filter(
            (member) => !sameUserId(member.id, user.id)
          )
        )

        setIncomingError(
          incomingResult.error
            ? `Incoming connection_requests query failed: ${formatDatabaseError(incomingResult.error)}`
            : ''
        )
        setOutgoingError(
          outgoingResult.error
            ? `Outgoing connection_requests query failed: ${formatDatabaseError(outgoingResult.error)}`
            : ''
        )
        setMemberError(
          membersResult.error
            ? `community_directory query failed: ${formatDatabaseError(membersResult.error)}`
            : ''
        )
      } catch (error) {
        if (isActive) {
          const queryError = `Connection data could not be loaded: ${formatDatabaseError(error)}`
          setIncomingError(queryError)
          setOutgoingError(queryError)
          setMemberError(
            `Member data could not be loaded: ${formatDatabaseError(error)}`
          )
        }
      } finally {
        if (isActive) setIsLoading(false)
      }
    }

    loadConnections()

    return () => {
      isActive = false
    }
  }, [isCheckingAuth, refreshVersion, user])

  const memberNames = Object.fromEntries(
    members.map((member) => [member.id, member.display_name?.trim()])
  )

  function getMemberName(memberId) {
    return memberNames[memberId] || 'Community member'
  }

  function refreshConnections() {
    setRefreshVersion((version) => version + 1)
  }

  async function getAuthenticatedUser() {
    const {
      data: { user: authenticatedUser },
      error
    } = await supabase.auth.getUser()

    if (error || !authenticatedUser) {
      navigate('/login', { replace: true })
      return null
    }

    return authenticatedUser
  }

  async function sendRequest(receiverId) {
    if (actionLock.current || receiverId === user?.id) return

    actionLock.current = true
    setBusyAction(`send:${receiverId}`)
    setNotice(null)

    try {
      const authenticatedUser = await getAuthenticatedUser()
      if (!authenticatedUser) return

      if (receiverId === authenticatedUser.id) {
        setNotice({
          type: 'error',
          text: 'You can’t send a connection request to yourself.'
        })
        return
      }

      const [outgoingResult, incomingResult] = await Promise.all([
        supabase
          .from('connection_requests')
          .select('id, status')
          .eq('sender_id', authenticatedUser.id)
          .eq('receiver_id', receiverId),
        supabase
          .from('connection_requests')
          .select('id, status')
          .eq('sender_id', receiverId)
          .eq('receiver_id', authenticatedUser.id)
      ])

      if (outgoingResult.error || incomingResult.error) {
        throw outgoingResult.error || incomingResult.error
      }

      const outgoing = outgoingResult.data || []
      const incoming = incomingResult.data || []
      const existingRequests = [...outgoing, ...incoming]

      if (existingRequests.some((request) => request.status === 'accepted')) {
        setNotice({
          type: 'info',
          text: 'You’re already connected with this member.'
        })
        refreshConnections()
        return
      }

      if (existingRequests.some((request) => request.status === 'pending')) {
        setNotice({
          type: 'info',
          text: 'A pending request already exists between you and this member.'
        })
        refreshConnections()
        return
      }

      if (outgoing.some((request) => request.status === 'declined')) {
        setNotice({
          type: 'info',
          text: 'A request to this member was previously declined.'
        })
        return
      }

      const { error } = await supabase.from('connection_requests').insert({
        sender_id: authenticatedUser.id,
        receiver_id: receiverId,
        status: 'pending'
      })

      if (error) {
        if (error.code === '23505') {
          setNotice({
            type: 'info',
            text: 'A request already exists for this member. Your list has been refreshed.'
          })
          refreshConnections()
          return
        }
        throw error
      }

      setNotice({
        type: 'success',
        text: `Connection request sent to ${getMemberName(receiverId)}.`
      })
      refreshConnections()
    } catch (error) {
      setNotice({
        type: 'error',
        text: `We couldn’t send that request: ${formatDatabaseError(error)}. Check the connection_requests SELECT and INSERT policies.`
      })
    } finally {
      actionLock.current = false
      setBusyAction('')
    }
  }

  async function respondToRequest(request, status) {
    if (
      actionLock.current ||
      request.receiver_id !== user?.id ||
      request.status !== 'pending'
    ) {
      return
    }

    actionLock.current = true
    setBusyAction(`request:${request.id}`)
    setNotice(null)

    try {
      const authenticatedUser = await getAuthenticatedUser()
      if (!authenticatedUser) return

      const { data, error } = await supabase
        .from('connection_requests')
        .update({ status })
        .eq('id', request.id)
        .eq('receiver_id', authenticatedUser.id)
        .eq('status', 'pending')
        .select('id')

      if (error) throw error

      if (!data?.length) {
        setNotice({
          type: 'info',
          text: 'This request was already updated. The list has been refreshed.'
        })
        refreshConnections()
        return
      }

      setNotice({
        type: 'success',
        text: `Connection request ${status}.`
      })
      refreshConnections()
    } catch (error) {
      setNotice({
        type: 'error',
        text: `We couldn’t update that request: ${formatDatabaseError(error)}. Check the receiver UPDATE policy and request status.`
      })
    } finally {
      actionLock.current = false
      setBusyAction('')
    }
  }

  async function cancelRequest(request) {
    if (
      actionLock.current ||
      request.sender_id !== user?.id ||
      request.status !== 'pending'
    ) {
      return
    }

    actionLock.current = true
    setBusyAction(`request:${request.id}`)
    setNotice(null)

    try {
      const authenticatedUser = await getAuthenticatedUser()
      if (!authenticatedUser) return

      const { data, error } = await supabase
        .from('connection_requests')
        .delete()
        .eq('id', request.id)
        .eq('sender_id', authenticatedUser.id)
        .eq('status', 'pending')
        .select('id')

      if (error) throw error

      if (!data?.length) {
        setNotice({
          type: 'info',
          text: 'This request was already updated. The list has been refreshed.'
        })
        refreshConnections()
        return
      }

      setNotice({
        type: 'success',
        text: 'Connection request canceled.'
      })
      refreshConnections()
    } catch (error) {
      setNotice({
        type: 'error',
        text: `We couldn’t cancel that request: ${formatDatabaseError(error)}. Check the sender DELETE policy and request status.`
      })
    } finally {
      actionLock.current = false
      setBusyAction('')
    }
  }

  const filteredMembers = members.filter(
    (member) =>
      !sameUserId(member.id, user.id) &&
      (member.display_name || 'Community member')
        .toLowerCase()
        .includes(search.trim().toLowerCase())
  )

  function getMemberRequestState(memberId) {
    const outgoing = outgoingRequests.find(
      (request) => request.receiver_id === memberId
    )
    const incoming = incomingRequests.find(
      (request) => request.sender_id === memberId
    )
    const requests = [outgoing, incoming].filter(Boolean)

    if (requests.some((request) => request.status === 'accepted')) {
      return { label: 'Connected', disabled: true }
    }
    if (requests.some((request) => request.status === 'pending')) {
      return {
        label: incoming?.status === 'pending' ? 'Respond to request' : 'Request pending',
        disabled: true
      }
    }
    if (outgoing?.status === 'declined') {
      return { label: 'Previously declined', disabled: true }
    }

    return { label: 'Send request', disabled: false }
  }

  if (isCheckingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F2EC] px-5">
        <p className="font-semibold text-[#687C70]" role="status">
          Preparing your UnLoop space...
        </p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F6F2EC] text-[#493B32]">
      <header className="border-b border-[#E9DED2] bg-white/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link
            to="/dashboard"
            className="flex items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#687C70]"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#493B32] text-2xl text-[#E9DED2]">
              ⟲
            </span>
            <span>
              <span className="block text-lg font-bold">UnLoop</span>
              <span className="block text-xs text-[#806F60]">
                Your community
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
        <section className="mb-8 rounded-[2rem] bg-[#493B32] px-6 py-9 text-white shadow-sm sm:px-10 sm:py-12">
          <p className="text-xs font-bold tracking-[3px] text-[#D9C5AD]">
            BUILD SUPPORT, ONE CONNECTION AT A TIME
          </p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-5xl">
            Personal Connections
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#E9DED2] sm:text-lg">
            Connect with community members who are on their own journeys, too.
          </p>
        </section>

        {notice && (
          <p
            role={notice.type === 'error' ? 'alert' : 'status'}
            className={`mb-6 rounded-2xl p-4 text-sm ${
              notice.type === 'success'
                ? 'bg-[#E9EDE5] text-[#526456]'
                : notice.type === 'info'
                  ? 'bg-[#EEE7D9] text-[#66574B]'
                  : 'bg-[#F8E8E3] text-[#934C3D]'
            }`}
          >
            {notice.text}
          </p>
        )}

        {(incomingError || outgoingError || memberError) && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E9DED2] bg-white px-5 py-4 text-sm text-[#934C3D]"
          >
            <div className="min-w-0 flex-1 space-y-1 whitespace-pre-line">
              {incomingError && <p>{incomingError}</p>}
              {outgoingError && <p>{outgoingError}</p>}
              {memberError && <p>{memberError}</p>}
              <p className="text-xs text-[#806F60]">
                If a query returned no rows without an error, the current RLS
                policies may be filtering those records.
              </p>
            </div>
            <button
              type="button"
              onClick={refreshConnections}
              className="font-semibold text-[#526456] underline underline-offset-2"
            >
              Try again
            </button>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-3xl border border-[#E9DED2] bg-white p-6 shadow-sm sm:p-7">
            <div className="mb-5">
              <p className="text-xs font-bold tracking-[2px] text-[#89745E]">
                YOUR INBOX
              </p>
              <h2 className="mt-2 text-2xl font-bold">Incoming requests</h2>
            </div>

            {isLoading ? (
              <p className="py-8 text-center text-sm font-semibold text-[#687C70]" role="status">
                Loading incoming requests...
              </p>
            ) : incomingError ? (
              <p className="py-8 text-center text-sm text-[#806F60]">
                Incoming requests are temporarily unavailable.
              </p>
            ) : incomingRequests.length === 0 ? (
              <div className="rounded-2xl bg-[#F6F2EC] px-5 py-8 text-center">
                <h3 className="font-bold">No incoming requests</h3>
                <p className="mt-2 text-sm text-[#806F60]">
                  If you expected a request, check that its receiver_id matches
                  your signed-in account and that the SELECT policy allows you
                  to read it.
                </p>
              </div>
            ) : (
              <ul className="space-y-3">
                {incomingRequests.map((request) => (
                  <li
                    key={request.id}
                    className="rounded-2xl border border-[#EEE7DF] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold">
                          {getMemberName(request.sender_id)}
                        </p>
                        <p className="mt-1 text-xs text-[#89745E]">
                          Sent {formatRequestDate(request.created_at)}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${getStatusStyles(request.status)}`}
                      >
                        {request.status}
                      </span>
                    </div>
                    {request.status === 'pending' && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => respondToRequest(request, 'accepted')}
                          disabled={Boolean(busyAction)}
                          className="rounded-xl bg-[#687C70] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#526456] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {busyAction === `request:${request.id}`
                            ? 'Updating...'
                            : 'Accept'}
                        </button>
                        <button
                          type="button"
                          onClick={() => respondToRequest(request, 'declined')}
                          disabled={Boolean(busyAction)}
                          className="rounded-xl border border-[#D8CBBE] px-4 py-2 text-sm font-semibold text-[#66574B] transition hover:bg-[#F6F2EC] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Decline
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-3xl border border-[#E9DED2] bg-white p-6 shadow-sm sm:p-7">
            <div className="mb-5">
              <p className="text-xs font-bold tracking-[2px] text-[#89745E]">
                REQUESTS YOU’VE SENT
              </p>
              <h2 className="mt-2 text-2xl font-bold">Outgoing requests</h2>
            </div>

            {isLoading ? (
              <p className="py-8 text-center text-sm font-semibold text-[#687C70]" role="status">
                Loading outgoing requests...
              </p>
            ) : outgoingError ? (
              <p className="py-8 text-center text-sm text-[#806F60]">
                Outgoing requests are temporarily unavailable.
              </p>
            ) : outgoingRequests.length === 0 ? (
              <div className="rounded-2xl bg-[#F6F2EC] px-5 py-8 text-center">
                <h3 className="font-bold">No outgoing requests</h3>
                <p className="mt-2 text-sm text-[#806F60]">
                  If you expected a request, check that its sender_id matches
                  your signed-in account and that the SELECT policy allows you
                  to read it.
                </p>
              </div>
            ) : (
              <ul className="space-y-3">
                {outgoingRequests.map((request) => (
                  <li
                    key={request.id}
                    className="rounded-2xl border border-[#EEE7DF] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold">
                          {getMemberName(request.receiver_id)}
                        </p>
                        <p className="mt-1 text-xs text-[#89745E]">
                          Sent {formatRequestDate(request.created_at)}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${getStatusStyles(request.status)}`}
                      >
                        {request.status}
                      </span>
                    </div>
                    {request.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => cancelRequest(request)}
                        disabled={Boolean(busyAction)}
                        className="mt-4 rounded-xl border border-[#D8CBBE] px-4 py-2 text-sm font-semibold text-[#66574B] transition hover:bg-[#F6F2EC] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {busyAction === `request:${request.id}`
                          ? 'Canceling...'
                          : 'Cancel request'}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className="mt-7 rounded-3xl border border-[#E9DED2] bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold tracking-[2px] text-[#89745E]">
                FIND YOUR PEOPLE
              </p>
              <h2 className="mt-2 text-2xl font-bold">Community members</h2>
              <p className="mt-2 text-sm text-[#806F60]">
                Send a request to someone you’d like to connect with.
              </p>
            </div>
            <label className="w-full sm:max-w-xs">
              <span className="sr-only">Search community members</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search members"
                className="w-full rounded-xl border border-[#E5DCD1] bg-[#FAF8F4] px-4 py-2.5 text-sm outline-none transition placeholder:text-[#A09284] focus:border-[#687C70] focus:ring-2 focus:ring-[#687C70]/20"
              />
            </label>
          </div>

          {isLoading ? (
            <p className="py-10 text-center text-sm font-semibold text-[#687C70]" role="status">
              Loading community members...
            </p>
          ) : memberError ? (
            <div className="mt-5 rounded-2xl bg-[#F6F2EC] px-5 py-8 text-center">
              <p className="text-sm text-[#806F60]">
                Member search is temporarily unavailable.
              </p>
            </div>
          ) : filteredMembers.length === 0 ? (
            <div className="mt-5 rounded-2xl bg-[#F6F2EC] px-5 py-8 text-center">
              <h3 className="font-bold">
                {search ? 'No matching members' : 'No community members available'}
              </h3>
              <p className="mt-2 text-sm text-[#806F60]">
                {search
                  ? 'Try another name or clear your search.'
                  : 'No other community members are available right now.'}
              </p>
            </div>
          ) : (
            <ul className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filteredMembers.map((member) => {
                const requestState = getMemberRequestState(member.id)
                const isSending = busyAction === `send:${member.id}`

                return (
                  <li
                    key={member.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#EEE7DF] p-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold">
                        {getMemberName(member.id)}
                      </p>
                      <p className="mt-1 text-xs text-[#89745E]">
                        UnLoop community member
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => sendRequest(member.id)}
                      disabled={
                        requestState.disabled ||
                        Boolean(busyAction) ||
                        incomingError !== '' ||
                        outgoingError !== ''
                      }
                      className={`shrink-0 rounded-xl px-3 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                        requestState.disabled
                          ? 'border border-[#E9DED2] text-[#806F60]'
                          : 'bg-[#687C70] text-white hover:bg-[#526456]'
                      }`}
                    >
                      {isSending ? 'Sending...' : requestState.label}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </main>
    </div>
  )
}

export default Connections
