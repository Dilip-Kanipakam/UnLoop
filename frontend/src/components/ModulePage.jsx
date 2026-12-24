import { Link } from 'react-router-dom'

function ModulePage({ eyebrow, title, description, children }) {
  return (
    <div className="min-h-screen bg-[#F6F2EC] text-[#493B32]">
      <header className="border-b border-[#E9DED2] bg-white/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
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
        <section className="mb-8 rounded-[32px] bg-[#493B32] px-6 py-8 text-white shadow-sm sm:px-10 sm:py-10">
          <p className="text-xs font-bold tracking-[3px] text-[#D9C5AD]">
            {eyebrow}
          </p>
          <h1 className="mt-3 text-3xl font-extrabold leading-tight sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 max-w-2xl leading-relaxed text-[#E9DED2]">
            {description}
          </p>
        </section>
        {children}
      </main>
    </div>
  )
}

export default ModulePage
