import { Link } from 'react-router-dom'
import ModulePage from '../components/ModulePage'

const resourceLinks = [
  {
    name: 'WHO: Tobacco and nicotine',
    description:
      'Evidence-based information about tobacco and nicotine risks, including why young people deserve protection.',
    href: 'https://www.who.int/news-room/fact-sheets/detail/tobacco'
  },
  {
    name: 'WHO: Alcohol',
    description:
      'Global health information about alcohol and its risks, including for young people.',
    href: 'https://www.who.int/news-room/fact-sheets/detail/alcohol'
  },
  {
    name: 'Find A Helpline',
    description:
      'Find free, confidential emotional support options by country, including services that list substance-use support.',
    href: 'https://findahelpline.com/'
  }
]

function TrustedResources() {
  return (
    <ModulePage
      eyebrow="SUPPORT, INFORMATION, AND NEXT STEPS"
      title="Trusted Support Resources"
      description="Practical ways to protect your wellbeing and find support that feels safe for you."
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(280px,0.9fr)]">
        <section className="space-y-5">
          <article className="rounded-3xl border border-[#E9DED2] bg-white p-6 shadow-sm sm:p-8">
            <p className="text-xs font-bold tracking-[2px] text-[#89745E]">
              WHEN YOU FEEL PRESSURED
            </p>
            <h2 className="mt-2 text-2xl font-bold">You are allowed to say no</h2>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-[#66574B]">
              <li className="rounded-2xl bg-[#F6F2EC] p-4">
                Keep it simple: “No thanks” is enough. You do not owe anyone a detailed explanation.
              </li>
              <li className="rounded-2xl bg-[#F6F2EC] p-4">
                Repeat your boundary, change the activity, or leave with someone you trust if pressure continues.
              </li>
              <li className="rounded-2xl bg-[#F6F2EC] p-4">
                Plan a check-in with a trusted friend or adult before a situation that might feel difficult.
              </li>
            </ul>
          </article>

          <article className="rounded-3xl border border-[#E9DED2] bg-white p-6 shadow-sm sm:p-8">
            <p className="text-xs font-bold tracking-[2px] text-[#89745E]">
              HEALTHIER HABITS
            </p>
            <h2 className="mt-2 text-2xl font-bold">Build change gently</h2>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-[#66574B]">
              <li>Choose one small, realistic action rather than changing everything at once.</li>
              <li>Notice what helps you feel supported, rested, connected, or focused.</li>
              <li>If you are worried about smoking, alcohol, or another habit, tell a trusted adult and ask for professional support.</li>
            </ul>
          </article>
        </section>

        <section className="space-y-5">
          <article className="rounded-3xl border border-[#E9DED2] bg-[#E9EDE5] p-6 sm:p-8">
            <p className="text-xs font-bold tracking-[2px] text-[#526456]">
              ASKING FOR HELP
            </p>
            <h2 className="mt-2 text-2xl font-bold">You don’t have to do it alone</h2>
            <p className="mt-3 text-sm leading-relaxed text-[#526456]">
              Consider talking with a parent or caregiver, school counselor,
              teacher, coach, doctor, or another adult you trust. You could
              start with: “I’m dealing with pressure and I’d like help figuring
              out what to do.”
            </p>
            <p className="mt-4 text-sm leading-relaxed text-[#526456]">
              If you feel in immediate danger, move somewhere safer and contact
              a trusted adult or your local emergency service.
            </p>
          </article>

          <article className="rounded-3xl border border-[#E9DED2] bg-white p-6 shadow-sm sm:p-8">
            <p className="text-xs font-bold tracking-[2px] text-[#89745E]">
              VERIFIED INFORMATION
            </p>
            <h2 className="mt-2 text-2xl font-bold">Explore reliable sources</h2>
            <ul className="mt-4 space-y-3">
              {resourceLinks.map((resource) => (
                <li
                  key={resource.href}
                  className="rounded-2xl border border-[#EEE7DF] p-4"
                >
                  <a
                    href={resource.href}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-[#526456] underline underline-offset-2"
                  >
                    {resource.name} ↗
                  </a>
                  <p className="mt-2 text-sm leading-relaxed text-[#806F60]">
                    {resource.description}
                  </p>
                </li>
              ))}
            </ul>
          </article>
        </section>
      </div>

      <p className="mt-6 rounded-2xl border border-[#D8CBBE] bg-white p-5 text-sm leading-relaxed text-[#66574B]">
        UnLoop is an educational support tool, not a replacement for medical,
        counseling, or emergency services. Support options and phone numbers
        differ by location; use the directory above to find help in your
        country.
      </p>
      <div className="mt-6 text-center">
        <Link
          to="/prevention-simulator"
          className="inline-flex rounded-xl bg-[#687C70] px-5 py-3 font-semibold text-white transition hover:bg-[#526456]"
        >
          Practice responding to pressure
        </Link>
      </div>
    </ModulePage>
  )
}

export default TrustedResources
