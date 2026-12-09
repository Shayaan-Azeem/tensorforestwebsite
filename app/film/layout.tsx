import type { Metadata } from 'next'

// Render target for scripts/render-film.js. Not linked from the site.
export const metadata: Metadata = { title: 'TensorForest film', robots: { index: false, follow: false } }

export default function FilmLayout({ children }: { children: React.ReactNode }) {
  return children
}
