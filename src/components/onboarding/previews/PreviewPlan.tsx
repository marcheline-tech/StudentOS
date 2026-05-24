const PreviewPlan = () => (
  <div className="h-full w-full rounded-2xl bg-background/60 border border-border/60 p-5 backdrop-blur">
    <div className="flex items-center justify-between text-xs">
      <span className="font-semibold">Calculus midterm</span>
      <span className="text-muted-foreground">in 12 days</span>
    </div>
    <div className="mt-3 grid grid-cols-7 gap-1.5">
      {Array.from({ length: 14 }).map((_, i) => {
        const intensity = [0.15, 0.35, 0.6, 0.85, 0.45, 0.7, 1, 0.55, 0.3, 0.8, 0.9, 0.5, 0.65, 1][i];
        return (
          <div
            key={i}
            className="aspect-square rounded-md bg-foreground"
            style={{
              opacity: 0,
              animation: `pop 500ms ease-out ${i * 60}ms forwards`,
              ['--o' as never]: intensity,
            } as React.CSSProperties}
          />
        );
      })}
    </div>
    <div className="mt-4 space-y-2">
      {["Limits & continuity", "Derivatives drill", "Integrals quiz"].map((t, i) => (
        <div
          key={t}
          className="flex items-center gap-2 text-xs animate-fade-in"
          style={{ animationDelay: `${800 + i * 150}ms` }}
        >
          <div className="h-1.5 w-1.5 rounded-full bg-foreground" />
          <span>{t}</span>
          <span className="ml-auto text-muted-foreground">{30 + i * 10}m</span>
        </div>
      ))}
    </div>
  </div>
);

export default PreviewPlan;
