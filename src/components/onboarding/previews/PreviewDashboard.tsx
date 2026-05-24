const PreviewDashboard = () => (
  <div className="h-full w-full rounded-2xl bg-background/60 border border-border/60 p-4 backdrop-blur grid grid-cols-3 gap-2">
    {[
      { label: "Streak", value: "12d", big: true },
      { label: "XP", value: "2840" },
      { label: "Tasks", value: "3/5" },
      { label: "Weakest", value: "Vectors", wide: true },
      { label: "Next", value: "Lab · 2pm", wide: true },
    ].map((w, i) => (
      <div
        key={w.label}
        className={`rounded-xl border border-border/60 bg-background/50 p-3 animate-fade-in ${
          w.wide ? "col-span-3" : w.big ? "col-span-1 row-span-1" : ""
        }`}
        style={{ animationDelay: `${i * 100}ms` }}
      >
        <div className="text-[10px] font-semibold tracking-widest uppercase text-muted-foreground">
          {w.label}
        </div>
        <div className="mt-1 text-lg font-semibold tracking-tight">{w.value}</div>
      </div>
    ))}
  </div>
);

export default PreviewDashboard;
