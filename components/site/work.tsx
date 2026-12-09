'use client'

import type { ReactNode } from 'react'
import { DroneFigure, MapFigure, TerrainFigure } from '@/components/article/figures'
import { FireSection } from './fire-section'

function Block({ id, title, children, href, link, figure }: { id: string; title: string; children: ReactNode; href: string; link: string; figure: ReactNode }) {
  return (
    <div id={id} className="grid scroll-mt-20 gap-8 border-t border-line py-14 md:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)] md:gap-12 md:py-20">
      <div>
        <h2 className="text-[clamp(26px,3vw,38px)] font-medium leading-[1.05] tracking-[-0.03em] text-balance">{title}</h2>
        <p className="mt-4 max-w-[44ch] text-[16.5px] leading-relaxed text-ink-2">{children}</p>
        <a href={href} className="mt-5 inline-block text-[15px] underline decoration-1 underline-offset-4 hover:opacity-70">{link} <span aria-hidden>→</span></a>
      </div>
      <div className="overflow-hidden rounded-2xl">{figure}</div>
    </div>
  )
}

export function Work() {
  return (
    <section className="bg-paper">
      <div className="gutter pb-16">
        <div className="shell">
          <Block id="drone" title="The drone" href="/writing/drone" link="How it works" figure={<DroneFigure minimal />}>
            A carbon quad with a full-spectrum GoPro, a laser pointed straight down, and a Raspberry Pi logging it all. Prototype three. Two crashed so this one could fly.
          </Block>
          <Block id="survey" title="One forest, three layers" href="/writing/lidar-ndvi" link="What the data showed" figure={<TerrainFigure minimal />}>
            Five flights over an Oakville forest and the field next to it. Stacked: what the camera saw, how green it is, and how tall it stands. The forest came out 1.7× greener than the field.
          </Block>
          <Block id="fire" title="What would burn" href="/writing/fire" link="How the fire model works" figure={<FireSection minimal />}>
            We turned the survey into a fuel map and let a fire loose on it. Click the map to start one. It’s a toy model with made-up spread rates, not a forecast.
          </Block>
          <Block id="carbon" title="Carbon you can’t see" href="/writing/soil-carbon" link="How we built the model" figure={<MapFigure minimal />}>
            Across 2,791 Canadian peatland sites, 65% of the carbon in the top metre sits deeper than 30 cm. We trained a model to predict it from satellite imagery and terrain.
          </Block>
        </div>
      </div>
    </section>
  )
}
