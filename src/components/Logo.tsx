import { Link } from "react-router-dom";
import logoMark from "@/assets/logo-mark-96.png";

/**
 * StudentOS brand mark — isometric open cube with a stylized brain on top.
 * The asset is rendered as solid black; in dark mode we invert it to white
 * so it always reads against the surface without shipping two files.
 */
export const Logo = ({ className = "" }: { className?: string }) => (
  <Link to="/" className={`flex items-center gap-2 ${className}`} aria-label="StudentOS — home">
    <img
      src={logoMark}
      alt=""
      width={40}
      height={40}
      className="h-10 w-10 object-contain dark:invert"
      loading="eager"
      fetchPriority="high"
      decoding="async"
    />
    <span className="font-semibold tracking-tight text-lg">StudentOS</span>
  </Link>
);
