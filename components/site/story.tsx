import { Film } from './film'

export function Story() {
  return (
    <section className="bg-paper">
      <div className="gutter pb-6 pt-20 md:pt-28">
        <div className="shell">
          <Film />
          <p className="mx-auto mt-12 max-w-[40ch] text-center text-[clamp(22px,2.4vw,32px)] font-medium leading-[1.25] tracking-[-0.02em] text-ink md:mt-16">
            Satellites are too coarse, surveys are slow, and good mapping drones cost $25,000 or more.
            <span className="text-mute"> So we built our own and made it open source.</span>
          </p>
        </div>
      </div>
    </section>
  )
}
