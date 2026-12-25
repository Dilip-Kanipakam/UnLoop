function ModulePage({ eyebrow, title, description, children }) {
  return (
    <div className="min-h-screen bg-[#F6F2EC] text-[#493B32]">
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
