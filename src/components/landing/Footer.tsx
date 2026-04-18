import { Logo } from "@/components/Logo";

export const Footer = () => (
  <footer className="container py-12">
    <div className="glass rounded-2xl p-8 flex flex-col md:flex-row items-center justify-between gap-4">
      <Logo />
      <p className="text-sm text-muted-foreground">© {new Date().getFullYear()} StudentOS. Study smarter.</p>
    </div>
  </footer>
);
