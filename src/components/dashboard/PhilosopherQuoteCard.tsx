// Hourly rotating quote from a famous philosopher.
// Selection is deterministic per UTC hour so it's identical across tabs and
// across the day for everyone — and updates exactly on the hour without polling.
import { useEffect, useMemo, useState } from "react";
import { Quote } from "lucide-react";

type Q = { text: string; author: string };

const QUOTES: Q[] = [
  { text: "The unexamined life is not worth living.", author: "Socrates" },
  { text: "We are what we repeatedly do. Excellence, then, is not an act, but a habit.", author: "Aristotle" },
  { text: "He who has a why to live can bear almost any how.", author: "Friedrich Nietzsche" },
  { text: "I think, therefore I am.", author: "René Descartes" },
  { text: "Man is condemned to be free.", author: "Jean-Paul Sartre" },
  { text: "Happiness is not something ready made. It comes from your own actions.", author: "Dalai Lama" },
  { text: "It is not death that a man should fear, but he should fear never beginning to live.", author: "Marcus Aurelius" },
  { text: "Waste no more time arguing what a good man should be. Be one.", author: "Marcus Aurelius" },
  { text: "You have power over your mind — not outside events. Realize this, and you will find strength.", author: "Marcus Aurelius" },
  { text: "We suffer more often in imagination than in reality.", author: "Seneca" },
  { text: "While we wait for life, life passes.", author: "Seneca" },
  { text: "Difficulties strengthen the mind, as labor does the body.", author: "Seneca" },
  { text: "Wealth consists not in having great possessions, but in having few wants.", author: "Epictetus" },
  { text: "It's not what happens to you, but how you react to it that matters.", author: "Epictetus" },
  { text: "The function of prayer is not to influence God, but rather to change the nature of the one who prays.", author: "Søren Kierkegaard" },
  { text: "Life can only be understood backwards; but it must be lived forwards.", author: "Søren Kierkegaard" },
  { text: "What does not kill me makes me stronger.", author: "Friedrich Nietzsche" },
  { text: "He who fights with monsters should look to it that he himself does not become a monster.", author: "Friedrich Nietzsche" },
  { text: "The only true wisdom is in knowing you know nothing.", author: "Socrates" },
  { text: "An unexamined life is no life for a human being.", author: "Plato" },
  { text: "Knowing yourself is the beginning of all wisdom.", author: "Aristotle" },
  { text: "Quality is not an act, it is a habit.", author: "Aristotle" },
  { text: "Patience is bitter, but its fruit is sweet.", author: "Jean-Jacques Rousseau" },
  { text: "I would rather have my mind opened by wonder than closed by belief.", author: "Gerry Spence" },
  { text: "Whereof one cannot speak, thereof one must be silent.", author: "Ludwig Wittgenstein" },
  { text: "The limits of my language mean the limits of my world.", author: "Ludwig Wittgenstein" },
  { text: "Liberty is the right to do what the law permits.", author: "Montesquieu" },
  { text: "The greatest hazard of all, losing one's self, can occur very quietly in the world, as if it were nothing at all.", author: "Søren Kierkegaard" },
  { text: "Reading furnishes the mind only with materials of knowledge; it is thinking that makes what we read ours.", author: "John Locke" },
  { text: "Doubt is the origin of wisdom.", author: "René Descartes" },
  { text: "The greatest wealth is to live content with little.", author: "Plato" },
  { text: "Hell is other people.", author: "Jean-Paul Sartre" },
  { text: "Existence precedes essence.", author: "Jean-Paul Sartre" },
  { text: "Man is the measure of all things.", author: "Protagoras" },
  { text: "By three methods we may learn wisdom: reflection, imitation, and experience.", author: "Confucius" },
  { text: "It does not matter how slowly you go as long as you do not stop.", author: "Confucius" },
  { text: "Real knowledge is to know the extent of one's ignorance.", author: "Confucius" },
  { text: "The mind is everything. What you think you become.", author: "Buddha" },
  { text: "If you are depressed you are living in the past. If you are anxious you are living in the future. If you are at peace you are living in the present.", author: "Lao Tzu" },
  { text: "A journey of a thousand miles begins with a single step.", author: "Lao Tzu" },
];

// Hours-since-epoch → stable index for the current hour, same for everyone.
function pickIndex(now = new Date()): number {
  const hourEpoch = Math.floor(now.getTime() / 3_600_000);
  return hourEpoch % QUOTES.length;
}

function msUntilNextHour(now = new Date()): number {
  const next = new Date(now);
  next.setHours(next.getHours() + 1, 0, 0, 0);
  return next.getTime() - now.getTime();
}

export function PhilosopherQuoteCard() {
  const [tick, setTick] = useState(0);

  // Schedule a single timeout to fire on the next hour boundary, then re-arm.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const arm = () => {
      timer = setTimeout(() => {
        setTick((t) => t + 1);
        arm();
      }, msUntilNextHour() + 50); // small slack so the index has flipped
    };
    arm();
    return () => clearTimeout(timer);
  }, []);

  const quote = useMemo(() => QUOTES[pickIndex()] ?? QUOTES[0]!, [tick]);

  return (
    <div className="paper-cell p-6 h-full min-h-[260px] flex flex-col gap-4">
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] font-mono text-muted-foreground">
        <Quote className="h-4 w-4 text-primary" /> Daily wisdom
      </div>
      <blockquote
        key={tick}
        className="font-serif text-lg md:text-xl leading-snug tracking-tight text-foreground animate-fade-in"
      >
        <span className="text-primary/70 mr-1 align-top text-2xl leading-none">“</span>
        {quote.text}
        <span className="text-primary/70 ml-0.5 align-top text-2xl leading-none">”</span>
      </blockquote>
      <figcaption className="mt-auto text-xs text-muted-foreground">
        — <span className="font-medium text-foreground/80">{quote.author}</span>
        <span className="ml-2 opacity-60">· refreshes hourly</span>
      </figcaption>
    </div>
  );
}
