import { BookOpen, Brain, FileText, Sparkles, Target, Trophy } from "lucide-react";

const features = [
  { icon: FileText, title: "Notes → Quizzes instantly", desc: "Drop in notes, PDFs, photos, or audio. Get summaries, flashcards, and quizzes in seconds." },
  { icon: Brain, title: "Smart explanations", desc: "Adaptive answers tuned to high school or college level — ask anything, in plain language." },
  { icon: Target, title: "Test yourself", desc: "Custom quizzes by topic, difficulty, and timer. Instant feedback and weakness analysis." },
  { icon: BookOpen, title: "Notes Hub", desc: "Organize by subject. Everything searchable, beautifully clean — like Notion for studying." },
  { icon: Trophy, title: "Streaks & XP", desc: "Daily streaks, levels, and badges that make studying actually feel rewarding." },
  { icon: Sparkles, title: "Personalized to you", desc: "Active recall, spaced repetition, Feynman — pick your method, AI adapts to it." },
];

export const Features = () => {
  return (
    <section id="features" className="container py-24 md:py-32">
      <div className="text-center max-w-2xl mx-auto">
        <h2 className="text-4xl md:text-5xl font-semibold tracking-tight">
          Everything you need to study, <span className="text-gradient">in one place.</span>
        </h2>
        <p className="mt-4 text-lg text-muted-foreground">
          Replace ten apps with one calm, focused workspace built for the way you actually study.
        </p>
      </div>

      <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {features.map((f, i) => (
          <div
            key={f.title}
            className="glass rounded-2xl p-6 transition hover:shadow-elevated hover:-translate-y-0.5"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <div className="h-10 w-10 rounded-xl bg-primary-soft text-primary grid place-items-center">
              <f.icon className="h-5 w-5" />
            </div>
            <h3 className="mt-5 font-semibold tracking-tight">{f.title}</h3>
            <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
          </div>
        ))}
      </div>
    </section>
  );
};
