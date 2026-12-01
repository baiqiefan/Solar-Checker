import { Calculator } from 'lucide-react'

export default function HomePage() {
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-5 py-8 sm:px-10 sm:py-12">
      <section
        aria-labelledby="intro-heading"
        className="grid overflow-hidden rounded-2xl bg-ink text-white md:grid-cols-[3fr_2fr]"
      >
        <div className="self-center px-6 py-9 sm:p-12">
          <h1 id="intro-heading" className="max-w-md text-4xl leading-tight font-semibold tracking-tight sm:text-5xl">
            Does rooftop solar fit your home?
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-mist sm:text-lg">
            We're building Solar-Checker to help Malaysian households review a solar quotation
            alongside their electricity use.
          </p>
        </div>
        <div className="solar-art" aria-hidden="true">
          <span className="solar-panel" />
        </div>
      </section>

      <section aria-labelledby="calculator-heading" className="rounded-2xl border border-line bg-white p-6 sm:p-9">
        <div className="flex items-center gap-3">
          <Calculator className="shrink-0 text-ink" size={24} aria-hidden="true" />
          <h2 id="calculator-heading" className="text-2xl font-semibold tracking-tight">Solar Calculator</h2>
        </div>
        <p className="mt-3 max-w-2xl leading-relaxed text-muted">
          The calculator is in development. Once it's ready, you'll be able to enter your
          household's electricity use and rooftop solar quotation here.
        </p>
      </section>
    </main>
  )
}
