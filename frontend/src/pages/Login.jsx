
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const navigate = useNavigate()

  async function handleLogin(event) {
    event.preventDefault()
    setMessage('')
    setIsSubmitting(true)

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password
      })

      if (error) {
        setMessage(error.message)
      } else {
        navigate('/dashboard')
      }
    } catch (error) {
      setMessage('Something went wrong. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F2EC] flex items-center justify-center p-5">

      <div className="w-full max-w-5xl bg-white rounded-[32px] shadow-xl overflow-hidden grid md:grid-cols-2">

        {/* LEFT SIDE */}
        <div className="bg-[#493B32] text-white p-9 sm:p-12 flex flex-col justify-between min-h-[520px]">

          <div>
            <div className="text-5xl text-[#D9C5AD] mb-3">⟲</div>

            <h1 className="text-4xl font-bold tracking-wide">
              UnLoop
            </h1>

            <p className="text-[#E9DED2] mt-2">
              Break the Cycle. Build Your Future.
            </p>
          </div>

          <div className="my-12">
            <div className="w-48 h-48 rounded-full border-[22px] border-[#687C70]/50 flex items-center justify-center mx-auto">
              <div className="w-32 h-32 rounded-full border-[16px] border-[#D9C5AD]/50 flex items-center justify-center">
                <span className="text-6xl text-[#E9DED2]">↗</span>
              </div>
            </div>

            <h2 className="text-3xl font-bold mt-10 leading-snug">
              Every new day is a chance to choose better.
            </h2>

            <p className="text-[#E9DED2] mt-4 leading-relaxed">
              Your journey matters. Take small steps, build healthy habits
              and move towards the future you want.
            </p>
          </div>

          <p className="text-sm text-[#D9C5AD]">
            A space to grow. A chance to begin again.
          </p>

        </div>

        {/* RIGHT SIDE */}
        <div className="p-8 sm:p-12 flex flex-col justify-center">

          <div className="mb-8">
            <p className="text-sm font-bold tracking-[3px] text-[#687C70]">
              WELCOME BACK
            </p>

            <h2 className="text-3xl sm:text-4xl font-bold text-[#493B32] mt-3">
              Let's continue your journey.
            </h2>

            <p className="text-[#89745E] mt-3">
              Sign in to your UnLoop account.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">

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
                className="w-full px-4 py-3.5 rounded-xl border border-[#E5DCD1] bg-[#FAF8F4] text-[#493B32] outline-none focus:border-[#687C70] focus:ring-2 focus:ring-[#687C70]/20 transition"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#493B32] mb-2">
                Password
              </label>

              <input
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                className="w-full px-4 py-3.5 rounded-xl border border-[#E5DCD1] bg-[#FAF8F4] text-[#493B32] outline-none focus:border-[#687C70] focus:ring-2 focus:ring-[#687C70]/20 transition"
              />
            </div>

            {message && (
              <div className="bg-[#F8E8E3] text-[#934C3D] p-3 rounded-xl text-sm">
                {message}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-[#687C70] text-white py-3.5 rounded-xl font-semibold hover:bg-[#526456] transition shadow-md disabled:opacity-60"
            >
              {isSubmitting ? 'Logging in...' : 'Login to UnLoop →'}
            </button>

          </form>

          <div className="mt-8 text-center">
            <p className="text-[#806F60]">
              Don't have an account?{' '}
              <Link
                to="/register"
                className="text-[#687C70] font-bold hover:underline"
              >
                Create Account
              </Link>
            </p>
          </div>

          <p className="text-center text-xs text-[#A09284] mt-10">
            Your journey. Your choices. Your future.
          </p>

        </div>

      </div>
    </div>
  )
}

export default Login
