import { Logo } from "@/components/ui/logo";

export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-canvas">
      <div
        aria-hidden="true"
        className="dot-grid pointer-events-none absolute inset-0 opacity-45 [mask-image:radial-gradient(ellipse_at_top,black,transparent_68%)]"
      />
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Logo />
        <p className="hidden text-xs font-medium text-muted sm:block">
          Secure Weitrade accounts
        </p>
      </header>

      <main
        id="main-content"
        className="relative z-10 flex flex-1 items-center justify-center px-4 pb-10 pt-2 sm:px-6 lg:pb-16"
      >
        {children}
      </main>

      <p className="relative z-10 pb-6 text-center text-xs text-muted">
        © {new Date().getFullYear()} Weitrade · Built for Rwanda
      </p>
    </div>
  );
}
