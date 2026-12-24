import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import ModulePage from '../components/ModulePage'

const scenarios = [
  {
    title: 'A friend offers you a cigarette',
    situation:
      'A few classmates are hanging out after school. Someone offers you a cigarette and says, “Come on, just try it.”',
    responses: [
      {
        label: '“No thanks, I don’t smoke. Want to head out?”',
        helpful: true,
        feedback:
          'A clear, calm boundary works well. Offering another plan can make it easier to move the moment along.'
      },
      {
        label: '“Maybe another time.”',
        helpful: false,
        feedback:
          'This may feel easier in the moment, but it can leave the invitation open. A simple, direct “no thanks” is a clearer boundary.'
      },
      {
        label: 'Say yes so nobody teases you.',
        helpful: false,
        feedback:
          'You deserve to make your own choice, even when fitting in feels important. A short refusal or stepping away can protect your boundary.'
      }
    ]
  },
  {
    title: 'Friends are encouraging you to drink',
    situation:
      'At a get-together, friends keep urging you to have an alcoholic drink. You would rather not.',
    responses: [
      {
        label: '“No thanks. I’m going to get a soft drink.”',
        helpful: true,
        feedback:
          'That is a direct response and gives you a comfortable next step without needing to explain yourself.'
      },
      {
        label: 'Text a trusted adult or friend and leave with them.',
        helpful: true,
        feedback:
          'Getting support and moving to a safer setting are strong choices. You do not have to handle pressure alone.'
      },
      {
        label: 'Agree so the group stops asking.',
        helpful: false,
        feedback:
          'Pressure can be uncomfortable, but you are allowed to say no. Try a short boundary, change the activity, or leave with someone you trust.'
      }
    ]
  },
  {
    title: 'Refusing feels awkward',
    situation:
      'You are with friends and everyone seems to expect you to join in. You are worried that saying no will make the moment awkward.',
    responses: [
      {
        label: 'Use a short “No, thanks,” then change the subject.',
        helpful: true,
        feedback:
          'You do not owe anyone a long explanation. A brief boundary and a topic change can keep the conversation moving.'
      },
      {
        label: 'Ask a friend you trust to stay with you.',
        helpful: true,
        feedback:
          'Having an ally can make it easier to stick with what feels right for you.'
      },
      {
        label: 'Go along with it to avoid an awkward pause.',
        helpful: false,
        feedback:
          'A brief awkward moment will pass. Your comfort and choices matter more than keeping everyone else happy.'
      }
    ]
  },
  {
    title: 'The pressure keeps happening',
    situation:
      'You have already said no, but someone keeps bringing it up and making jokes about your choice.',
    responses: [
      {
        label: 'Repeat your boundary and leave with someone you trust.',
        helpful: true,
        feedback:
          'Repeating your boundary and changing the situation is a practical way to respond to continued pressure.'
      },
      {
        label: 'Tell a trusted adult what is happening.',
        helpful: true,
        feedback:
          'Repeated pressure is a good reason to ask for support. A trusted adult can help you make a plan.'
      },
      {
        label: 'Give in so they will stop asking.',
        helpful: false,
        feedback:
          'You are not responsible for someone else ignoring your boundary. It is okay to step away and ask for help.'
      }
    ]
  },
  {
    title: 'Choose a different plan',
    situation:
      'Your group is deciding what to do. Some people suggest smoking or drinking, and you want to do something else.',
    responses: [
      {
        label: 'Suggest a game, a walk, or another activity you all enjoy.',
        helpful: true,
        feedback:
          'Offering an alternative helps the group focus on something everyone can do together.'
      },
      {
        label: 'Ask one friend to join you in a different activity.',
        helpful: true,
        feedback:
          'You can choose a plan that feels good to you, even if not everyone joins.'
      },
      {
        label: 'Join in because you cannot think of another plan.',
        helpful: false,
        feedback:
          'You can pause, suggest something simple, or leave. You do not need a perfect alternative to say no.'
      }
    ]
  }
]

function PreventionSimulator() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true)
  const [scenarioIndex, setScenarioIndex] = useState(0)
  const [selectedResponse, setSelectedResponse] = useState(null)
  const [helpfulChoices, setHelpfulChoices] = useState(0)
  const [isComplete, setIsComplete] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    let isActive = true

    async function checkAuthentication() {
      try {
        const {
          data: { user },
          error
        } = await supabase.auth.getUser()

        if (!isActive) return
        if (error || !user) {
          navigate('/login', { replace: true })
          return
        }
        setIsCheckingAuth(false)
      } catch {
        if (isActive) navigate('/login', { replace: true })
      }
    }

    checkAuthentication()
    return () => {
      isActive = false
    }
  }, [navigate])

  function chooseResponse(response) {
    setSelectedResponse(response)
    if (response.helpful) setHelpfulChoices((count) => count + 1)
  }

  function continueScenario() {
    if (scenarioIndex === scenarios.length - 1) {
      setIsComplete(true)
      return
    }
    setScenarioIndex((index) => index + 1)
    setSelectedResponse(null)
  }

  function retrySimulator() {
    setScenarioIndex(0)
    setSelectedResponse(null)
    setHelpfulChoices(0)
    setIsComplete(false)
  }

  if (isCheckingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F2EC]">
        <p className="font-semibold text-[#687C70]" role="status">
          Preparing your practice space...
        </p>
      </div>
    )
  }

  return (
    <ModulePage
      eyebrow="PRACTICE AT YOUR OWN PACE"
      title="Prevention Simulator"
      description="Try supportive ways to respond to pressure. These fictional situations are practice—not a test, and there are no perfect answers."
    >
      {isComplete ? (
        <section className="mx-auto max-w-3xl rounded-3xl border border-[#E9DED2] bg-white p-7 text-center shadow-sm sm:p-10">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#E9EDE5] text-3xl text-[#687C70]">
            ✦
          </span>
          <p className="mt-5 text-xs font-bold tracking-[2px] text-[#89745E]">
            PRACTICE COMPLETE
          </p>
          <h2 className="mt-2 text-2xl font-bold sm:text-3xl">
            You practiced {helpfulChoices} of {scenarios.length} helpful responses.
          </h2>
          <p className="mx-auto mt-4 max-w-xl leading-relaxed text-[#806F60]">
            The goal is not to get every answer right. You explored ways to set
            boundaries, change the situation, and ask someone you trust for help.
            You can take those ideas at your own pace.
          </p>
          <button
            type="button"
            onClick={retrySimulator}
            className="mt-7 rounded-xl bg-[#687C70] px-6 py-3 font-semibold text-white transition hover:bg-[#526456]"
          >
            Practice again
          </button>
        </section>
      ) : (
        <section className="mx-auto max-w-3xl rounded-3xl border border-[#E9DED2] bg-white p-6 shadow-sm sm:p-9">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-bold tracking-[2px] text-[#89745E]">
              SITUATION {scenarioIndex + 1} OF {scenarios.length}
            </p>
            <div
              className="flex gap-1.5"
              aria-label={`Situation ${scenarioIndex + 1} of ${scenarios.length}`}
            >
              {scenarios.map((scenario, index) => (
                <span
                  key={scenario.title}
                  className={`h-2 w-8 rounded-full ${
                    index <= scenarioIndex ? 'bg-[#687C70]' : 'bg-[#E9DED2]'
                  }`}
                />
              ))}
            </div>
          </div>
          <h2 className="mt-5 text-2xl font-bold">
            {scenarios[scenarioIndex].title}
          </h2>
          <p className="mt-3 rounded-2xl bg-[#F6F2EC] p-5 leading-relaxed text-[#66574B]">
            {scenarios[scenarioIndex].situation}
          </p>
          <fieldset className="mt-6">
            <legend className="font-semibold">What could you do?</legend>
            <div className="mt-3 space-y-3">
              {scenarios[scenarioIndex].responses.map((response) => {
                const isSelected = selectedResponse === response
                return (
                  <button
                    key={response.label}
                    type="button"
                    disabled={Boolean(selectedResponse)}
                    onClick={() => chooseResponse(response)}
                    className={`w-full rounded-2xl border p-4 text-left leading-relaxed transition ${
                      isSelected
                        ? 'border-[#687C70] bg-[#E9EDE5] text-[#435849]'
                        : 'border-[#E9DED2] bg-white hover:bg-[#FCFBF9] disabled:opacity-70'
                    }`}
                  >
                    {response.label}
                  </button>
                )
              })}
            </div>
          </fieldset>
          {selectedResponse && (
            <div
              role="status"
              className={`mt-5 rounded-2xl p-4 text-sm leading-relaxed ${
                selectedResponse.helpful
                  ? 'bg-[#E9EDE5] text-[#435849]'
                  : 'bg-[#F5EEE4] text-[#66574B]'
              }`}
            >
              <p className="font-bold">
                {selectedResponse.helpful ? 'That can help.' : 'Consider another option.'}
              </p>
              <p className="mt-1">{selectedResponse.feedback}</p>
            </div>
          )}
          <div className="mt-6 flex flex-wrap justify-between gap-3">
            <button
              type="button"
              onClick={retrySimulator}
              className="rounded-xl border border-[#D8CBBE] px-5 py-3 text-sm font-semibold text-[#66574B] transition hover:bg-[#F6F2EC]"
            >
              Start over
            </button>
            {selectedResponse && (
              <button
                type="button"
                onClick={continueScenario}
                className="rounded-xl bg-[#687C70] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#526456]"
              >
                {scenarioIndex === scenarios.length - 1
                  ? 'See summary'
                  : 'Next situation'}
              </button>
            )}
          </div>
        </section>
      )}
      <p className="mx-auto mt-6 max-w-3xl text-center text-sm leading-relaxed text-[#806F60]">
        If pressure feels unsafe or continues, move to a safer place and speak
        with a trusted adult. You deserve support.
      </p>
    </ModulePage>
  )
}

export default PreventionSimulator
