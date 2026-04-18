import { Link } from "react-router-dom";
import logoMark from "@/assets/logo-mark.png";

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
      width={32}
      height={32}
      className="h-8 w-8 object-contain dark:invert"
      loading="lazy"
      decoding="async"
    />
    <span className="font-semibold tracking-tight text-lg">StudentOS</span>
  </Link>
);
