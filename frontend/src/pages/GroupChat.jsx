import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import ModulePage from '../components/ModulePage'

const MESSAGE_PAGE_SIZE = 200

async function fetchGroupMessages(groupId) {
  const messages = []
  let offset = 0

  while (true) {
    const { data, error } = await supabase
      .from('buddy_group_messages')
      .select('id, group_id, user_id, message, created_at')
      .eq('group_id', groupId)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(offset, offset + MESSAGE_PAGE_SIZE - 1)

    if (error) return { data: null, error }
    const page = data || []
    messages.push(...page)
    if (page.length < MESSAGE_PAGE_SIZE) return { data: messages, error: null }
    offset += MESSAGE_PAGE_SIZE
  }
}

function formatMessageTimestamp(value) {
  if (!value) return 'Time unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Time unavailable'
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  })
}

function GroupChat() {
  const { groupId } = useParams()
  const navigate = useNavigate()
  const messageListRef = useRef(null)
  const [userId, setUserId] = useState('')
  const [group, setGroup] = useState(null)
  const [messages, setMessages] = useState([])
  const [senderNames, setSenderNames] = useState({})
  const [isMember, setIsMember] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const [draft, setDraft] = useState('')
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [loadError, setLoadError] = useState('')
  const [nameError, setNameError] = useState('')
  const [notice, setNotice] = useState(null)

  useEffect(() => {
    let isActive = true

    async function loadChat() {
      setIsLoading(true)
      setLoadError('')
      setNameError('')
      setIsMember(false)
      setGroup(null)
      setMessages([])
      setSenderNames({})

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
        setUserId(user.id)

        const [groupResult, membershipResult] = await Promise.all([
          supabase
            .from('buddy_groups')
            .select('id, name, description, weekly_goal_percent')
            .eq('id', groupId)
            .maybeSingle(),
          supabase
            .from('buddy_group_members')
            .select('group_id, user_id')
            .eq('group_id', groupId)
            .eq('user_id', user.id)
            .maybeSingle()
        ])

        if (!isActive) return
        if (groupResult.error) {
          setLoadError(`This group could not be loaded: ${groupResult.error.message}`)
          return
        }
        if (!groupResult.data) {
          setLoadError('This group could not be found.')
          return
        }
        setGroup(groupResult.data)

        if (membershipResult.error) {
          setLoadError(
            `Your group membership could not be verified: ${membershipResult.error.message}`
          )
          return
        }
        if (!membershipResult.data) {
          setIsMember(false)
          return
        }
        setIsMember(true)

        const messagesResult = await fetchGroupMessages(groupId)
        if (!isActive) return
        if (messagesResult.error) {
          setLoadError(
            `Group messages could not be loaded. Confirm your membership and try again. ${messagesResult.error.message}`
          )
          return
        }

        const loadedMessages = messagesResult.data || []
        setMessages(loadedMessages)
        const senderIds = [...new Set(loadedMessages.map((message) => message.user_id))]

        if (senderIds.length) {
          const { data: directory, error: directoryError } = await supabase
            .from('community_directory')
            .select('id, display_name')
            .in('id', senderIds)

          if (!isActive) return
          if (directoryError) {
            setNameError(
              `Sender names could not be loaded: ${directoryError.message}`
            )
          } else {
            setSenderNames(
              Object.fromEntries(
                (directory || []).map((member) => [
                  member.id,
                  member.display_name?.trim() || 'Community member'
                ])
              )
            )
          }
        } else {
          setSenderNames({})
        }
      } catch (error) {
        if (isActive) {
          setLoadError(
            `Group chat could not be loaded: ${error.message || 'Please try again.'}`
          )
        }
      } finally {
        if (isActive) setIsLoading(false)
      }
    }

    loadChat()
    return () => {
      isActive = false
    }
  }, [groupId, navigate, refreshVersion])

  useEffect(() => {
    const list = messageListRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [messages])

  async function sendMessage(event) {
    event.preventDefault()
    const content = draft.trim()
    if (!content) {
      setNotice({
        type: 'error',
        text: 'Write a message before sending.'
      })
      return
    }
    if (!userId || !isMember || isSending) return

    setIsSending(true)
    setNotice(null)
    try {
      const { error } = await supabase.from('buddy_group_messages').insert({
        group_id: groupId,
        user_id: userId,
        message: content
      })

      if (error) {
        setNotice({
          type: 'error',
          text: `Your message could not be sent. Confirm that you are still a group member. ${error.message}`
        })
      } else {
        setDraft('')
        setNotice({ type: 'success', text: 'Message sent.' })
        setRefreshVersion((version) => version + 1)
      }
    } catch (error) {
      setNotice({
        type: 'error',
        text: `Your message could not be sent: ${error.message || 'Please try again.'}`
      })
    } finally {
      setIsSending(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F2EC]">
        <p className="font-semibold text-[#687C70]" role="status">
          Checking your group access...
        </p>
      </div>
    )
  }

  return (
    <ModulePage
      eyebrow="BUDDY GROUP CONVERSATION"
      title={group?.name || 'Group chat'}
      description={
        group?.description ||
        'Encourage one another with kind, supportive messages.'
      }
    >
      <div className="mx-auto max-w-4xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/buddy-groups"
            className="text-sm font-semibold text-[#526456] underline underline-offset-2"
          >
            ← Back to Buddy Groups
          </Link>
          {isMember && (
            <button
              type="button"
              onClick={() => setRefreshVersion((version) => version + 1)}
              className="rounded-full border border-[#D8CBBE] bg-white px-4 py-2 text-sm font-semibold text-[#526456] transition hover:bg-[#E9EDE5]"
            >
              ↻ Refresh messages
            </button>
          )}
        </div>

        {loadError ? (
          <section
            role="alert"
            className="rounded-3xl border border-[#E9DED2] bg-white p-7 text-center shadow-sm"
          >
            <h2 className="text-xl font-bold">
              {isMember ? 'Chat unavailable' : 'Group access required'}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#934C3D]">
              {loadError}
            </p>
            <button
              type="button"
              onClick={() => setRefreshVersion((version) => version + 1)}
              className="mt-5 rounded-xl bg-[#687C70] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#526456]"
            >
              Try again
            </button>
          </section>
        ) : !isMember ? (
          <section className="rounded-3xl border border-[#E9DED2] bg-white p-7 text-center shadow-sm">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F5EEE4] text-2xl text-[#89745E]">
              ◌
            </span>
            <h2 className="mt-4 text-xl font-bold">You’re not a member of this group</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#806F60]">
              Join the group from Buddy Groups before opening its chat. Group
              message access is also enforced by Supabase RLS.
            </p>
            <Link
              to="/buddy-groups"
              className="mt-5 inline-flex rounded-xl bg-[#687C70] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#526456]"
            >
              Find this group
            </Link>
          </section>
        ) : (
          <section className="overflow-hidden rounded-3xl border border-[#E9DED2] bg-white shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b border-[#E9DED2] bg-[#FCFBF9] px-5 py-4 sm:px-7">
              <div>
                <h2 className="font-bold">Group conversation</h2>
                <p className="mt-1 text-xs text-[#89745E]">
                  Keep it kind. Share encouragement, not private personal information.
                </p>
              </div>
              <span className="rounded-full bg-[#E9EDE5] px-3 py-1 text-xs font-bold text-[#526456]">
                Members only
              </span>
            </div>

            {nameError && (
              <p
                role="status"
                className="border-b border-[#E9DED2] bg-[#F5EEE4] px-5 py-3 text-xs text-[#66574B] sm:px-7"
              >
                {nameError} Names that could not be matched will appear as “Community member”.
              </p>
            )}
            {notice && (
              <p
                role={notice.type === 'error' ? 'alert' : 'status'}
                className={`px-5 py-3 text-sm ${
                  notice.type === 'error'
                    ? 'bg-[#F8E8E3] text-[#934C3D]'
                    : 'bg-[#E9EDE5] text-[#435849]'
                }`}
              >
                {notice.text}
              </p>
            )}

            <ol
              ref={messageListRef}
              role="log"
              aria-live="polite"
              aria-label="Group messages"
              className="flex max-h-[60vh] min-h-[280px] flex-col gap-3 overflow-y-auto bg-[#F6F2EC] p-4 sm:p-6"
            >
              {messages.length === 0 ? (
                <li className="m-auto max-w-sm rounded-2xl bg-white p-6 text-center shadow-sm">
                  <span className="text-2xl text-[#687C70]">✦</span>
                  <h3 className="mt-2 font-bold">Start the conversation</h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#806F60]">
                    There are no messages yet. Send a kind hello or a little encouragement.
                  </p>
                </li>
              ) : (
                messages.map((message) => {
                  const isOwnMessage = message.user_id === userId
                  return (
                    <li
                      key={message.id}
                      className={`flex ${isOwnMessage ? 'justify-end' : 'justify-start'}`}
                    >
                      <article
                        className={`max-w-[88%] rounded-2xl px-4 py-3 shadow-sm sm:max-w-[75%] ${
                          isOwnMessage
                            ? 'rounded-br-md bg-[#687C70] text-white'
                            : 'rounded-bl-md border border-[#E9DED2] bg-white text-[#493B32]'
                        }`}
                      >
                        <p
                          className={`text-xs font-bold ${
                            isOwnMessage ? 'text-white/85' : 'text-[#526456]'
                          }`}
                        >
                          {isOwnMessage
                            ? 'You'
                            : senderNames[message.user_id] || 'Community member'}
                        </p>
                        <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed">
                          {message.message}
                        </p>
                        <time
                          dateTime={message.created_at || undefined}
                          className={`mt-2 block text-right text-[10px] ${
                            isOwnMessage ? 'text-white/75' : 'text-[#89745E]'
                          }`}
                        >
                          {formatMessageTimestamp(message.created_at)}
                        </time>
                      </article>
                    </li>
                  )
                })
              )}
            </ol>

            <form onSubmit={sendMessage} className="border-t border-[#E9DED2] p-4 sm:p-5">
              <label htmlFor="group-message" className="sr-only">
                Write a group message
              </label>
              <div className="flex items-end gap-3">
                <textarea
                  id="group-message"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  rows={2}
                  required
                  placeholder="Write a supportive message..."
                  className="min-h-12 flex-1 resize-y rounded-xl border border-[#E5DCD1] bg-[#FAF8F4] px-4 py-3 text-sm outline-none transition focus:border-[#687C70] focus:ring-2 focus:ring-[#687C70]/20"
                />
                <button
                  type="submit"
                  disabled={isSending || !draft.trim()}
                  className="shrink-0 rounded-xl bg-[#687C70] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#526456] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSending ? 'Sending...' : 'Send'}
                </button>
              </div>
            </form>
          </section>
        )}
      </div>
    </ModulePage>
  )
}

export default GroupChat
