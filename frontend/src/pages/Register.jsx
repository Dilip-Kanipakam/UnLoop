
import { useState, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'

function Register() {
  const [fullName, setFullName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const submitLock = useRef(false)
  const navigate = useNavigate()

  async function handleRegister(event) {
    event.preventDefault()

    if (submitLock.current) return

    setMessage('')

    if (password !== confirmPassword) {
      setMessage('Passwords do not match.')
      return
    }

    if (
      password.length < 8 ||
      !/[a-z]/.test(password) ||
      !/[A-Z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      setMessage(
        'Password must contain at least 8 characters, one uppercase letter, one lowercase letter and one number.'
      )
      return
    }

    submitLock.current = true
    setIsSubmitting(true)

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            username
          }
        }
      })

      if (error) {
        setMessage(error.message)
      } else if (data.session === null) {
        setMessage(
          'Registration successful! Please check your email to verify your account.'
        )
      } else {
        navigate('/dashboard')
      }
    } catch (error) {
      setMessage('Something went wrong. Please try again.')
    } finally {
      submitLock.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F2EC] flex items-center justify-center p-5">

      <div className="w-full max-w-5xl bg-white rounded-[32px] shadow-xl overflow-hidden grid md:grid-cols-2">

        {/* LEFT SIDE */}
        <div className="bg-[#493B32] text-white p-9 sm:p-12 flex flex-col justify-between">

          <div>
            <div className="text-5xl text-[#D9C5AD] mb-3">⟲</div>
            <h1 className="text-4xl font-bold">UnLoop</h1>
            <p className="text-[#E9DED2] mt-2">
              Break the Cycle. Build Your Future.
            </p>
          </div>

          <div className="my-10">
            <div className="w-44 h-44 rounded-full border-[20px] border-[#687C70]/50 flex items-center justify-center mx-auto">
              <div className="w-28 h-28 rounded-full border-[14px] border-[#D9C5AD]/50 flex items-center justify-center">
                <span className="text-5xl text-[#E9DED2]">↗</span>
              </div>
            </div>

            <h2 className="text-3xl font-bold mt-10 leading-snug">
              A new beginning starts with one decision.
            </h2>

            <p className="text-[#E9DED2] mt-4 leading-relaxed">
              Create your space, discover your strengths and take steps
              towards healthier choices.
            </p>
          </div>

          <p className="text-sm text-[#D9C5AD]">
            Every positive step matters.
          </p>
        </div>

        {/* RIGHT SIDE */}
        <div className="p-8 sm:p-12">

          <div className="mb-7">
            <p className="text-sm font-bold tracking-[3px] text-[#687C70]">
              GET STARTED
            </p>

            <h2 className="text-3xl font-bold text-[#493B32] mt-3">
              Create your account.
            </h2>

            <p className="text-[#89745E] mt-2">
              Your journey towards positive change starts here.
            </p>
          </div>

          <form onSubmit={handleRegister} className="space-y-4">

            <div>
              <label className="block text-sm font-semibold text-[#493B32] mb-2">
                Full Name
              </label>
              <input
                type="text"
                placeholder="Enter your full name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                required
                className="w-full px-4 py-3 rounded-xl border border-[#E5DCD1] bg-[#FAF8F4] outline-none focus:border-[#687C70] focus:ring-2 focus:ring-[#687C70]/20 transition"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#493B32] mb-2">
                Username
              </label>
              <input
                type="text"
                placeholder="Choose a username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                required
                className="w-full px-4 py-3 rounded-xl border border-[#E5DCD1] bg-[#FAF8F4] outline-none focus:border-[#687C70] focus:ring-2 focus:ring-[#687C70]/20 transition"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#493B32] mb-2">
                Email Address
              </label>
              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                className="w-full px-4 py-3 rounded-xl border border-[#E5DCD1] bg-[#FAF8F4] outline-none focus:border-[#687C70] focus:ring-2 focus:ring-[#687C70]/20 transition"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#493B32] mb-2">
                Password
              </label>
              <input
                type="password"
                placeholder="Create a password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                className="w-full px-4 py-3 rounded-xl border border-[#E5DCD1] bg-[#FAF8F4] outline-none focus:border-[#687C70] focus:ring-2 focus:ring-[#687C70]/20 transition"
              />
              <p className="text-xs text-[#89745E] mt-2">
                Minimum 8 characters, including uppercase, lowercase and a number.
              </p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#493B32] mb-2">
                Confirm Password
              </label>
              <input
                type="password"
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
                className="w-full px-4 py-3 rounded-xl border border-[#E5DCD1] bg-[#FAF8F4] outline-none focus:border-[#687C70] focus:ring-2 focus:ring-[#687C70]/20 transition"
              />
            </div>

            {message && (
              <div className="bg-[#F8E8E3] text-[#934C3D] p-3 rounded-xl text-sm leading-relaxed">
                {message}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-[#687C70] text-white py-3.5 rounded-xl font-semibold hover:bg-[#526456] transition shadow-md disabled:opacity-60"
            >
              {isSubmitting ? 'Creating account...' : 'Create Account →'}
            </button>

          </form>

          <div className="mt-7 text-center">
            <p className="text-[#806F60]">
              Already have an account?{' '}
              <Link
                to="/login"
                className="text-[#687C70] font-bold hover:underline"
              >
                Login
              </Link>
            </p>
          </div>

        </div>
      </div>
    </div>
  )
}

export default Register
