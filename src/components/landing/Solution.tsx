import { useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, FileText, Sparkles, Brain, CalendarDays, Target } from "lucide-react";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { useParallax } from "@/hooks/useParallax";
import { cn } from "@/lib/utils";
import {
  NotesHubPreview,
  StudyPackPreview,
  TutorPreview,
  PlannerPreview,
  TestPreview,
} from "./SolutionPreviews";

const CARDS = [
  {
    key: "notes",
    icon: FileText,
    title: "Notes Hub",
    desc: "Keep every note in one clean, searchable workspace.",
    Preview: NotesHubPreview,
  },
  {
    key: "pack",
    icon: Sparkles,
    title: "AI Study Pack",
    desc: "Turn any note into summaries, flashcards, and quizzes — instantly.",
    Preview: StudyPackPreview,
  },
  {
    key: "tutor",
    icon: Brain,
    title: "AI Tutor",
    desc: "Ask anything. Get clear, simple answers in plain language.",
    Preview: TutorPreview,
  },
  {
    key: "planner",
    icon: CalendarDays,
    title: "Study Planner",
    desc: "A daily plan tailored to your exams and free time.",
    Preview: PlannerPreview,
  },
  {
    key: "test",
    icon: Target,
    title: "Test Yourself",
    desc: "Real exam practice with feedback on what to study next.",
    Preview: TestPreview,
  },
];

export const Solution = () => {
  const { t } = useTranslation();
  const { ref, revealed } = useScrollReveal<HTMLDivElement>();
  const { ref: parallaxRef, offset: parallaxOffset } = useParallax<HTMLDivElement>(0.05, 22);
  const [emblaRef, emblaApi] = useEmblaCarousel(
    { loop: true, align: "center", dragFree: false },
    [Autoplay({ delay: 4200, stopOnInteraction: true, stopOnMouseEnter: true })]
  );
  const [selected, setSelected] = useState(0);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => setSelected(emblaApi.selectedScrollSnap());
    emblaApi.on("select", onSelect);
    onSelect();
    return () => {
      emblaApi.off("select", onSelect);
    };
  }, [emblaApi]);

  return (
    <section className="container py-20 md:py-28">
      <div
        ref={ref}
        className={cn("reveal", revealed && "is-visible")}
      >
        <div className="text-center max-w-3xl mx-auto">
          <h2 className="text-4xl md:text-5xl font-semibold tracking-tight">
            {t("solution.title")}
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">{t("solution.subtitle")}</p>
        </div>

        <div
          ref={parallaxRef}
          className="relative mt-12 max-w-5xl mx-auto will-change-transform"
          style={{
            transform: `translate3d(0, ${parallaxOffset}px, 0)`,
            transition: "transform 140ms linear",
          }}
        >
          <div className="overflow-hidden rounded-3xl" ref={emblaRef}>
            <div className="flex touch-pan-y -ml-4">
              {CARDS.map(({ key, icon: Icon, title, desc, Preview }, i) => {
                const isActive = i === selected;
                return (
                  <div
                    key={key}
                    className="flex-[0_0_85%] sm:flex-[0_0_60%] md:flex-[0_0_48%] lg:flex-[0_0_40%] pl-4"
                  >
                    <div
                      className={cn(
                        "glass-translucent rounded-3xl p-8 md:p-10 h-full transition-all duration-500",
                        isActive
                          ? "scale-100 opacity-100 shadow-elevated"
                          : "scale-[0.92] opacity-60"
                      )}
                    >
                      <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-foreground/10 to-foreground/0 grid place-items-center text-foreground">
                        <Icon className="h-6 w-6" />
                      </div>
                      <h3 className="mt-6 text-xl md:text-2xl font-semibold tracking-tight">
                        {title}
                      </h3>
                      <p className="mt-2 text-muted-foreground leading-relaxed">{desc}</p>
                      <div className="mt-8">
                        <Preview active={isActive} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Controls */}
          <button
            type="button"
            aria-label="Previous"
            onClick={() => emblaApi?.scrollPrev()}
            className="hidden md:grid absolute left-2 top-1/2 -translate-y-1/2 h-11 w-11 place-items-center rounded-full glass-translucent text-foreground hover:scale-105 transition"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Next"
            onClick={() => emblaApi?.scrollNext()}
            className="hidden md:grid absolute right-2 top-1/2 -translate-y-1/2 h-11 w-11 place-items-center rounded-full glass-translucent text-foreground hover:scale-105 transition"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          {/* Dots */}
          <div className="mt-8 flex items-center justify-center gap-2">
            {CARDS.map((c, i) => (
              <button
                key={c.key}
                type="button"
                aria-label={`Go to slide ${i + 1}`}
                onClick={() => emblaApi?.scrollTo(i)}
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  selected === i ? "w-8 bg-foreground" : "w-2.5 bg-foreground/25 hover:bg-foreground/45"
                )}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
