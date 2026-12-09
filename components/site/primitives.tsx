import type { ReactNode } from 'react'

export function SectionHead({
  fig, kicker, title, children, dark = false,
}: { fig: string; kicker: string; title: ReactNode; children?: ReactNode; dark?: boolean }) {
  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] md:items-end">
      <div>
        <div className={`label flex items-center gap-3 ${dark ? 'text-night-mute' : 'text-mute'}`}>
          <span className={dark ? 'text-night-ink' : 'text-ink'}>{fig}</span>
          <span className={`h-px w-8 ${dark ? 'bg-night-line' : 'bg-line'}`} />
          <span>{kicker}</span>
        </div>
        <h2 className={`mt-4 text-[clamp(30px,4.2vw,56px)] font-medium leading-[1.02] tracking-[-0.035em] text-balance ${dark ? 'text-night-ink' : 'text-ink'}`}>
          {title}
        </h2>
      </div>
      {children && (
        <div className={`max-w-[60ch] text-[16.5px] leading-relaxed ${dark ? 'text-night-mute' : 'text-ink-2'}`}>{children}</div>
      )}
    </div>
  )
}

export function Stat({ value, label, dark = false }: { value: ReactNode; label: ReactNode; dark?: boolean }) {
  return (
    <div className={`border-t pt-3 ${dark ? 'border-night-line' : 'border-line'}`}>
      <div className={`tnum whitespace-nowrap text-[clamp(28px,3.2vw,42px)] font-medium leading-none tracking-[-0.03em] ${dark ? 'text-night-ink' : 'text-ink'}`}>
        {value}
      </div>
      <div className={`mt-2 text-[13.5px] leading-snug ${dark ? 'text-night-mute' : 'text-mute'}`}>{label}</div>
    </div>
  )
}

export function Caption({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return <p className={`mt-3 text-[13px] leading-snug ${dark ? 'text-night-mute' : 'text-mute'}`}>{children}</p>
}
