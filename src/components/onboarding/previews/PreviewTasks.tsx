import { Check, ListTodo } from "lucide-react";

const TASKS = [
  "Review Cell biology flashcards",
  "Watch lecture clip (Genetics)",
  "5-min quiz · weak topic",
  "Read pp. 22–28",
];

const PreviewTasks = () => (
  <div className="relative h-full w-full overflow-hidden rounded-2xl bg-gradient-to-br from-foreground/[0.04] to-foreground/[0.01] border border-border/60 p-5 flex flex-col">
    <div className="flex items-center gap-2 text-xs font-medium text-foreground/80">
      <ListTodo className="h-3.5 w-3.5" /> Today
    </div>

    <ul className="mt-4 space-y-2.5">
      {TASKS.map((t, i) => {
        const done = i < 2;
        return (
          <li
            key={t}
            className="flex items-center gap-3"
            style={{ animation: `slide-up 0.5s ease-out ${i * 0.12}s both` }}
          >
            <span
              className={`h-5 w-5 rounded-md grid place-items-center border ${
                done ? "bg-foreground text-background border-foreground" : "border-foreground/30"
              }`}
              style={done ? { animation: `check-pop 0.5s ease-out ${0.4 + i * 0.12}s both` } : undefined}
            >
              {done && <Check className="h-3 w-3" strokeWidth={3} />}
            </span>
            <span className={`text-xs ${done ? "line-through text-muted-foreground" : "text-foreground/85"}`}>
              {t}
            </span>
          </li>
        );
      })}
    </ul>

    <div className="mt-auto text-[10px] text-muted-foreground">+40 XP today</div>
  </div>
);

export default PreviewTasks;
