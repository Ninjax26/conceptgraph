import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { MotionConfig } from "framer-motion";
import { BookOpen, Github, Moon, Network, Sun } from "lucide-react";

import AppErrorBoundary from "@/components/AppErrorBoundary";
import { Wordmark } from "@/components/Brand";
import DemoAccessGate from "@/components/DemoAccessGate";
import { Spinner } from "@/components/ui/primitives";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const Home = lazy(() => import("@/pages/Home"));
const Dashboard = lazy(() => import("@/pages/Dashboard"));
const SampleExplorer = lazy(() => import("@/pages/SampleExplorer"));

export type Page = "home" | "dashboard" | "sample" | "missing";

const TITLES: Record<Page, string> = {
  missing: "Page not found | ConceptGraph",
  home: "ConceptGraph | Understand the connections. Verify the answers.",
  sample: "Prepared sample | ConceptGraph",
  dashboard: "Reviewer workspace | ConceptGraph",
};

export default function App(): JSX.Element {
  const [page, setPage] = useState<Page>(() => getPageFromPath());
  const [theme, toggleTheme] = useTheme();
  const mainRef = useRef<HTMLDivElement>(null);

  function navigate(nextPage: Page, search = ""): void {
    const path = (nextPage === "home" ? "/" : `/${nextPage}`) + search;
    window.history.pushState({}, "", path);
    setPage(nextPage);
    window.scrollTo(0, 0);
    window.requestAnimationFrame(() => mainRef.current?.focus({ preventScroll: true }));
  }

  useEffect(() => {
    const handlePopState = () => setPage(getPageFromPath());
    // Any <a data-route> in the app navigates client-side; modifier clicks,
    // new-tab targets and hash links keep normal browser behaviour.
    const onClick = (event: globalThis.MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.("a[data-route]") as HTMLAnchorElement | null;
      if (!anchor || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || anchor.target) return;
      const url = new URL(anchor.href);
      const next = pageFromPathname(url.pathname);
      if (url.origin !== window.location.origin || !next || url.hash) return;
      event.preventDefault();
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      navigate(next, url.search);
    };
    window.addEventListener("popstate", handlePopState);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      document.removeEventListener("click", onClick);
    };
    // navigate only uses stable setters and refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { document.title = TITLES[page]; }, [page]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-canvas text-ink">
        <a href="#main-content" className="btn-ink sr-only fixed left-3 top-2 z-[100] focus:not-sr-only">Skip to content</a>
        <header className="sticky top-0 z-50 border-b border-line bg-canvas/92 backdrop-blur-md supports-[backdrop-filter]:bg-canvas/80">
          <nav aria-label="Primary" className="mx-auto flex h-14 w-full items-center gap-2 px-3 sm:gap-3 sm:px-5">
            <a href="/" data-route aria-label="ConceptGraph home" className="mr-1 rounded-md">
              <span className="sm:hidden"><Wordmark compact /></span>
              <span className="hidden sm:inline"><Wordmark /></span>
            </a>
            <span className="hidden h-5 w-px bg-line sm:block" aria-hidden="true" />
            <div className="flex items-center gap-0.5">
              <NavLink href="/sample" active={page === "sample"} icon={BookOpen} label="Sample" longLabel="Prepared sample" />
              <NavLink href="/dashboard" active={page === "dashboard"} icon={Network} label="Workspace" longLabel="Reviewer workspace" />
            </div>
            <div className="ml-auto flex items-center gap-1.5">
              {(page === "sample" || page === "dashboard") ? (
                <span className={cn("hidden md:inline-flex", page === "sample" ? "badge-neutral" : "badge-accent")}>
                  <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full", page === "sample" ? "bg-ink-muted" : "bg-accent")} />
                  {page === "sample" ? "Prepared sample · no AI calls" : "Live workspace"}
                </span>
              ) : null}
              <a
                href="https://github.com/Ninjax26/conceptgraph"
                target="_blank"
                rel="noreferrer"
                className="icon-btn tooltip tooltip-end hidden sm:inline-grid"
                data-tip="Source code"
                aria-label="Source code on GitHub (opens in a new tab)"
              >
                <Github className="h-[18px] w-[18px]" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={toggleTheme}
                className="icon-btn tooltip tooltip-end"
                data-tip={theme === "dark" ? "Light theme" : "Dark theme"}
                aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              >
                {theme === "dark" ? <Sun className="h-[18px] w-[18px]" aria-hidden="true" /> : <Moon className="h-[18px] w-[18px]" aria-hidden="true" />}
              </button>
            </div>
          </nav>
        </header>
        <div id="main-content" ref={mainRef} tabIndex={-1}>
          <AppErrorBoundary>
            <Suspense fallback={<div className="grid min-h-[calc(100dvh-56px)] place-items-center text-sm text-ink-muted"><Spinner label="Loading…" /></div>}>
              {page === "missing" && <main className="mx-auto max-w-xl p-8"><h1>Page not found</h1><a data-route href="/" className="btn-primary mt-4">Return home</a></main>}
              {page === "home" && <Home />}
              {page === "sample" && <SampleExplorer />}
              {page === "dashboard" && (
                <DemoAccessGate>
                  <Dashboard />
                </DemoAccessGate>
              )}
            </Suspense>
          </AppErrorBoundary>
        </div>
      </div>
    </MotionConfig>
  );
}

function NavLink({ href, active, icon: Icon, label, longLabel }: {
  href: string; active: boolean; icon: typeof BookOpen; label: string; longLabel: string;
}): JSX.Element {
  return (
    <a
      href={href}
      data-route
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative inline-flex min-h-9 items-center gap-1.5 rounded-md px-2.5 text-toolbar font-medium transition-colors duration-100",
        active ? "text-ink" : "text-ink-muted hover:bg-surface-hover hover:text-ink",
      )}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      <span className="sm:hidden">{label}</span>
      <span className="hidden sm:inline">{longLabel}</span>
      {active ? <span aria-hidden="true" className="absolute inset-x-2.5 -bottom-[11px] h-0.5 rounded-full bg-accent" /> : null}
    </a>
  );
}

function pageFromPathname(pathname: string): Page | null {
  if (["/dashboard", "/reviewer"].includes(pathname)) return "dashboard";
  if (pathname === "/sample") return "sample";
  if (pathname === "/") return "home";
  return null;
}

function getPageFromPath(): Page {
  return pageFromPathname(window.location.pathname) ?? "missing";
}
