import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { sendBuddyMessage } from '../services/buddyAI'

const POSITION_KEY = 'unloop-buddy-position'
const AVATAR_SIZE = 64
const EDGE_GAP = 12
const CHAT_WIDTH = 320
const CHAT_HEIGHT = 440
const FIRST_GREETING = "Hey! How's your day going? Anything on your mind?"
const QUICK_REPLIES = [
  'Doing good 😊',
  'A bit stressed',
  'Just checking in',
  'Give me a quick tip'
]

function clampPosition(position) {
  return {
    x: Math.max(0, Math.min(position.x, window.innerWidth - AVATAR_SIZE)),
    y: Math.max(0, Math.min(position.y, window.innerHeight - AVATAR_SIZE))
  }
}

function getInitialPosition() {
  const savedPosition = window.localStorage.getItem(POSITION_KEY)

  if (savedPosition) {
    try {
      const parsed = JSON.parse(savedPosition)
      if (Number.isFinite(parsed.x) && Number.isFinite(parsed.y)) {
        return clampPosition(parsed)
      }
    } catch {
      window.localStorage.removeItem(POSITION_KEY)
    }
  }

  return clampPosition({
    x: window.innerWidth - AVATAR_SIZE - 24,
    y: window.innerHeight - AVATAR_SIZE - 24
  })
}

function getChatPosition(position) {
  const width = Math.max(
    0,
    Math.min(CHAT_WIDTH, window.innerWidth - EDGE_GAP * 2)
  )
  const height = Math.max(
    0,
    Math.min(CHAT_HEIGHT, window.innerHeight - EDGE_GAP * 2)
  )
  const alignRight = position.x + AVATAR_SIZE / 2 >= window.innerWidth / 2
  const openAbove = position.y >= height + EDGE_GAP * 2
  const left = alignRight ? position.x + AVATAR_SIZE - width : position.x
  const top = openAbove
    ? position.y - height - EDGE_GAP
    : position.y + AVATAR_SIZE + EDGE_GAP

  return {
    left: Math.max(EDGE_GAP, Math.min(left, window.innerWidth - width - EDGE_GAP)),
    top: Math.max(EDGE_GAP, Math.min(top, window.innerHeight - height - EDGE_GAP)),
    width,
    transformOrigin: `${openAbove ? 'bottom' : 'top'} ${alignRight ? 'right' : 'left'}`
  }
}

function createMessage(role, content) {
  return { id: `${Date.now()}-${Math.random()}`, role, content }
}

function UnLoopBuddy() {
  const location = useLocation()
  const [position, setPosition] = useState(getInitialPosition)
  const [chatOpen, setChatOpen] = useState(false)
  const [chatMounted, setChatMounted] = useState(false)
  const [chatVisible, setChatVisible] = useState(false)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [sendError, setSendError] = useState('')
  const positionRef = useRef(position)
  const dragRef = useRef(null)
  const suppressClickRef = useRef(false)
  const greetedRef = useRef(false)
  const messageEndRef = useRef(null)
  const openFrameRef = useRef(null)
  const closeTimerRef = useRef(null)

  useEffect(() => {
    function handleResize() {
      const nextPosition = clampPosition(positionRef.current)
      positionRef.current = nextPosition
      setPosition(nextPosition)
      window.localStorage.setItem(POSITION_KEY, JSON.stringify(nextPosition))
    }

    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isTyping, chatOpen])

  useEffect(
    () => () => {
      if (openFrameRef.current !== null) {
        window.cancelAnimationFrame(openFrameRef.current)
      }
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current)
      }
    },
    []
  )

  function updatePosition(nextPosition) {
    const clamped = clampPosition(nextPosition)
    positionRef.current = clamped
    setPosition(clamped)
  }

  function handlePointerDown(event) {
    if (event.button !== 0) return
    event.preventDefault()
    suppressClickRef.current = false
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: positionRef.current.x,
      originY: positionRef.current.y,
      moved: false
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function handlePointerMove(event) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return

    const deltaX = event.clientX - drag.startX
    const deltaY = event.clientY - drag.startY
    if (Math.hypot(deltaX, deltaY) >= 5) drag.moved = true
    if (drag.moved) {
      updatePosition({
        x: drag.originX + deltaX,
        y: drag.originY + deltaY
      })
    }
  }

  function handlePointerUp(event) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    dragRef.current = null

    if (drag.moved) {
      suppressClickRef.current = true
      window.localStorage.setItem(
        POSITION_KEY,
        JSON.stringify(positionRef.current)
      )
      window.setTimeout(() => {
        suppressClickRef.current = false
      }, 0)
    }
  }

  function handleClick() {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }

    if (chatOpen) {
      setChatOpen(false)
      setChatVisible(false)
      if (openFrameRef.current !== null) {
        window.cancelAnimationFrame(openFrameRef.current)
        openFrameRef.current = null
      }
      closeTimerRef.current = window.setTimeout(() => {
        setChatMounted(false)
        closeTimerRef.current = null
      }, 250)
      return
    }

    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
    setChatMounted(true)
    setChatOpen(true)
    if (!greetedRef.current) {
      greetedRef.current = true
      setMessages([createMessage('assistant', FIRST_GREETING)])
    }
    openFrameRef.current = window.requestAnimationFrame(() => {
      setChatVisible(true)
      openFrameRef.current = null
    })
  }

  async function handleSend(messageText = draft) {
    const content = messageText.trim()
    if (!content || isTyping) return

    const nextMessages = [...messages, createMessage('user', content)]
    setMessages(nextMessages)
    setDraft('')
    setSendError('')
    setIsTyping(true)

    try {
      const reply = await sendBuddyMessage(nextMessages, {
        currentPage: location.pathname
      })
      setMessages([...nextMessages, createMessage('assistant', reply)])
    } catch {
      setSendError(
        'Oops, my brain glitched for a second—mind trying that again?'
      )
    } finally {
      setIsTyping(false)
    }
  }

  const chatPosition = getChatPosition(position)

  return (
    <>
      {chatMounted && (
        <section
          className={`unloop-buddy-chat${chatVisible ? ' is-open' : ''}`}
          aria-label="Chat with UnLoop Buddy"
          aria-hidden={!chatOpen}
          style={{
            left: `${chatPosition.left}px`,
            top: `${chatPosition.top}px`,
            width: `${chatPosition.width}px`,
            transformOrigin: chatPosition.transformOrigin
          }}
        >
          <header className="unloop-buddy-chat-header">
            <div>
              <p className="unloop-buddy-chat-title">UnLoop Buddy</p>
              <p className="unloop-buddy-chat-subtitle">
                Here for a little support
              </p>
            </div>
            <button
              className="unloop-buddy-close"
              type="button"
              aria-label="Close chat"
              onClick={handleClick}
            >
              ×
            </button>
          </header>

          <div className="unloop-buddy-messages" aria-live="polite">
            {messages.map((message) => (
              <p
                key={message.id}
                className={`unloop-buddy-message unloop-buddy-message-${message.role}`}
              >
                {message.content}
              </p>
            ))}
            {isTyping && (
              <div className="unloop-buddy-typing" role="status">
                <span className="sr-only">Buddy is thinking</span>
                <span className="unloop-buddy-typing-dots" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
              </div>
            )}
            <div ref={messageEndRef} />
          </div>

          {sendError && (
            <p className="unloop-buddy-error" role="alert">
              {sendError}
            </p>
          )}

          <div className="unloop-buddy-quick-replies">
            {QUICK_REPLIES.map((reply) => (
              <button
                key={reply}
                type="button"
                disabled={isTyping}
                onClick={() => handleSend(reply)}
              >
                {reply}
              </button>
            ))}
          </div>

          <form
            className="unloop-buddy-form"
            onSubmit={(event) => {
              event.preventDefault()
              handleSend()
            }}
          >
            <input
              aria-label="Message UnLoop Buddy"
              autoComplete="off"
              disabled={isTyping}
              maxLength={1000}
              placeholder="Write a message..."
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
            <button type="submit" disabled={isTyping || !draft.trim()}>
              Send
            </button>
          </form>
        </section>
      )}

      <button
        className="unloop-buddy-launcher"
        type="button"
        aria-label={chatOpen ? 'Close chat with UnLoop Buddy' : 'Chat with UnLoop Buddy'}
        aria-expanded={chatOpen}
        title="Chat with UnLoop Buddy"
        style={{ left: `${position.x}px`, top: `${position.y}px` }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          dragRef.current = null
        }}
        onClick={handleClick}
      >
        <img
          src="/buddy-avatar.png"
          alt="UnLoop Buddy"
          draggable={false}
        />
      </button>
    </>
  )
}

export default UnLoopBuddy
