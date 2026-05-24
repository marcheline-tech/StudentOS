import { Check } from "lucide-react";

const PreviewTasks = () => (
  <div className="h-full w-full rounded-2xl bg-background/60 border border-border/60 p-5 backdrop-blur space-y-2">
    {[
      { t: "Review weak topic: Vectors", done: true },
      { t: "Flashcards · Biology unit 3", done: true },
      { t: "Retake quiz: Kinematics", done: false },
      { t: "Read Chapter 7", done: false },
      { t: "Plan block · 45 min", done: false },
    ].map((task, i) => (
      <div
        key={task.t}
        className="flex items-center gap-3 px-3 py-2.5 rounded-xl border border-border/60 bg-background/50 animate-fade-in"
        style={{ animationDelay: `${i * 120}ms` }}
      >
        <div
          className={`h-5 w-5 rounded-md border grid place-items-center transition-all ${
            task.done ? "bg-foreground border-foreground" : "border-foreground/30"
          }`}
          style={task.done ? { animation: `check-pop 400ms ease-out ${i * 120 + 400}ms both` } : undefined}
        >
          {task.done && <Check className="h-3 w-3 text-background" strokeWidth={3} />}
        </div>
        <span className={`text-xs ${task.done ? "line-through text-muted-foreground" : ""}`}>
          {task.t}
        </span>
      </div>
    ))}
  </div>
);

export default PreviewTasks;
