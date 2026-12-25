const API_URL = import.meta.env.VITE_BUDDY_API_URL?.trim()
const API_KEY = import.meta.env.VITE_BUDDY_API_KEY?.trim()
const MODEL = import.meta.env.VITE_BUDDY_MODEL?.trim() || 'gemini-2.0-flash'
const HISTORY_LIMIT = 8
const REQUEST_TIMEOUT_MS = 20_000

const SYSTEM_PROMPT =
  'You are UnLoop Buddy, a warm, casual, supportive friend. Keep replies short and conversational. Listen without judgment, encourage manageable next steps, and do not give medical advice or diagnosis.'

function getFallbackReply(messages) {
  const latestMessage = messages
    .filter((message) => message.role === 'user')
    .at(-1)
    ?.content.toLowerCase() || ''

  if (/stress|overwhelm|anxious|worried|hard|tough/.test(latestMessage)) {
    return 'That sounds like a lot to carry. Want to take one slow breath with me, then pick one small thing that might make this moment easier?'
  }

  if (/good|great|happy|better|😊|🙂/.test(latestMessage)) {
    return 'I’m glad to hear that 😊 What’s one thing that helped your day feel a little brighter?'
  }

  if (/tip|advice|idea/.test(latestMessage)) {
    return 'Quick tip: make your next step so small it feels easy to start—two minutes still count. What tiny step could you try today?'
  }

  if (/check|hello|hey|hi/.test(latestMessage)) {
    return 'I’m glad you stopped by. You don’t need a big update—how are you feeling in this moment?'
  }

  return 'Thanks for sharing that with me. You deserve a little patience while you figure things out. What feels like one kind next step for you?'
}

function redactApiKey(value) {
  let message = String(value ?? '')

  if (API_KEY) {
    message = message
      .replaceAll(API_KEY, '[REDACTED]')
      .replaceAll(encodeURIComponent(API_KEY), '[REDACTED]')
  }

  return message.replace(/([?&]key=)[^&\s]+/gi, '$1[REDACTED]')
}

async function getGeminiErrorMessage(response) {
  const errorBody = await response.text()
  if (!errorBody) return redactApiKey(response.statusText)

  try {
    const errorData = JSON.parse(errorBody)
    return redactApiKey(
      errorData.error?.message || errorData.message || errorBody
    )
  } catch {
    return redactApiKey(errorBody)
  }
}

function getGeminiEndpoint() {
  const modelsUrl = API_URL.replace(/\/+$/, '')
  const endpoint = modelsUrl.endsWith('/models')
    ? `${modelsUrl}/${encodeURIComponent(MODEL)}:generateContent`
    : API_URL

  if (/(?:[?&])key=/.test(endpoint)) return endpoint
  return `${endpoint}${endpoint.includes('?') ? '&' : '?'}key=${encodeURIComponent(API_KEY)}`
}

function getSystemInstruction(userContext) {
  const context =
    typeof userContext === 'string'
      ? userContext
      : userContext
        ? JSON.stringify(userContext)
        : ''

  return context
    ? `${SYSTEM_PROMPT}\n\nHelpful app context: ${context}`
    : SYSTEM_PROMPT
}

export async function sendBuddyMessage(messages, userContext) {
  if (!API_KEY) {
    console.info('UnLoop Buddy API key is missing; using a fallback reply.')
    await new Promise((resolve) => setTimeout(resolve, 450))
    return getFallbackReply(messages)
  }

  if (!API_URL) {
    console.warn('UnLoop Buddy API URL is missing; using a fallback reply.')
    await new Promise((resolve) => setTimeout(resolve, 450))
    return getFallbackReply(messages)
  }

  const controller = new AbortController()
  const timeoutId = setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS
  )

  try {
    const response = await fetch(getGeminiEndpoint(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: getSystemInstruction(userContext) }]
        },
        contents: messages
          .slice(-HISTORY_LIMIT)
          .filter(
            (message) =>
              (message.role === 'user' || message.role === 'assistant') &&
              typeof message.content === 'string'
          )
          .map(({ role, content }) => ({
            role: role === 'assistant' ? 'model' : 'user',
            parts: [{ text: content }]
          })),
        generationConfig: {
          maxOutputTokens: 200
        }
      })
    })

    if (!response.ok) {
      const errorMessage = await getGeminiErrorMessage(response)
      console.error('Buddy API error:', response.status, errorMessage)
      return getFallbackReply(messages)
    }

    const data = await response.json()
    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text
    if (typeof reply !== 'string' || !reply.trim()) {
      throw new Error('Gemini response did not include a reply.')
    }

    return reply.trim()
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : String(error)
    console.error(
      'Buddy request failed:',
      redactApiKey(errorMessage)
    )
    return getFallbackReply(messages)
  } finally {
    clearTimeout(timeoutId)
  }
}
