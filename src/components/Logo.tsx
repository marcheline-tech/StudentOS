import { Link } from "react-router-dom";

export const Logo = ({ className = "" }: { className?: string }) => (
  <Link to="/" className={`flex items-center gap-2 ${className}`}>
    <div className="relative h-8 w-8 rounded-xl bg-gradient-to-br from-primary to-[hsl(265_80%_60%)] shadow-soft">
      <div className="absolute inset-[3px] rounded-[10px] bg-background/40 backdrop-blur-sm" />
      <div className="absolute inset-0 grid place-items-center font-semibold text-primary-foreground text-sm">S</div>
    </div>
    <span className="font-semibold tracking-tight text-lg">StudentOS</span>
  </Link>
);
