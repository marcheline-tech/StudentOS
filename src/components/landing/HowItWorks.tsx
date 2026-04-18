const steps = [
  { n: "01", title: "Drop in your material", desc: "Upload notes, PDFs, recordings, or photos. Even a YouTube link." },
  { n: "02", title: "Pick your study method", desc: "Active recall, spaced repetition, Feynman — your call." },
  { n: "03", title: "Learn, test, and master", desc: "Quizzes, flashcards, and mind maps tuned to your level." },
];

export const HowItWorks = () => (
  <section id="how" className="container py-24 md:py-32">
    <div className="text-center max-w-2xl mx-auto">
      <h2 className="text-4xl md:text-5xl font-semibold tracking-tight">
        From chaos to clarity in three steps.
      </h2>
    </div>
    <div className="mt-14 grid md:grid-cols-3 gap-5">
      {steps.map((s) => (
        <div key={s.n} className="glass rounded-2xl p-7">
          <div className="text-sm font-mono text-primary">{s.n}</div>
          <h3 className="mt-3 text-xl font-semibold tracking-tight">{s.title}</h3>
          <p className="mt-2 text-muted-foreground">{s.desc}</p>
        </div>
      ))}
    </div>
  </section>
);
