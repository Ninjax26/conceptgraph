import { useEffect, useState } from "react";
import { AlertTriangle, ArrowRight, Cpu, Info, Lock, RotateCw, Trash2 } from "lucide-react";

import type { Usage } from "@/components/SessionContext";
import { Spinner } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { plural } from "@/lib/usage";
import { GoogleButton } from "./GoogleButton";

export type SignInPhase = "checking" | "signed-out" | "redirecting" | "unreachable";
export interface Notice { tone: "info" | "danger"; text: string }

const FACTS = [
  { icon: Lock, text: "Other people using ConceptGraph can't open your PDFs, answers or concept maps." },
  { icon: Cpu, text: "AI providers process document text and questions to produce answers. Upload only what you can share with them." },
  { icon: Trash2, text: "Delete a PDF whenever you like. Its indexed passages and concepts go with it." },
];

export function SignInScreen({ phase, notice, limits, onSignIn, onRetry, onSignOut }: {
  phase: SignInPhase;
  notice: Notice | null;
  limits?: Usage["limits"];
  onSignIn: () => void;
  onRetry: () => void;
  onSignOut: () => void;
}): JSX.Element {
  return (
    <main className="grid min-h-[calc(100dvh-56px)] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside className="lapis-band relative hidden flex-col justify-between overflow-hidden px-10 py-12 lg:flex xl:px-16 xl:py-16" aria-hidden="true">
        <p className="font-serif text-[44px] font-medium leading-[1.08] tracking-[-0.02em] xl:text-[56px]">
          Your course notes,<br />connected and cited.
        </p>
        <LibraryDrawing />
        <p className="max-w-md text-[15px] leading-7 text-white/75">
          Every answer points to the page it came from, and every concept to what you should learn before it.
        </p>
      </aside>

      <section className="flex items-center justify-center px-5 py-10 sm:px-10" aria-labelledby="sign-in-title">
        <div className="rise-in w-full max-w-[26rem]">
          {phase === "checking" ? <Checking /> : phase === "unreachable" ? (
            <>
              <h1 id="sign-in-title" className="font-serif text-[34px] font-medium leading-tight tracking-[-0.02em]">We can't open your library yet</h1>
              <p role="alert" className="mt-3 text-[15px] leading-7 text-ink-secondary">
                You're still signed in, but the server didn't answer. It sleeps when nobody is using it and takes about 30 seconds to wake.
              </p>
              <button type="button" className="btn-primary btn-lg mt-7 w-full" onClick={onRetry}><RotateCw className="h-4 w-4" aria-hidden="true" /> Try again</button>
              <button type="button" className="btn-ghost btn-lg mt-2 w-full" onClick={onSignOut}>Sign out</button>
            </>
          ) : (
            <>
              <h1 id="sign-in-title" className="font-serif text-[38px] font-medium leading-[1.1] tracking-[-0.02em] sm:text-[42px]">Open your library</h1>
              <p className="mt-3 text-[15px] leading-7 text-ink-secondary">
                Sign in to upload course PDFs, ask questions about them and see how their concepts connect.
              </p>
              {notice ? (
                <p role={notice.tone === "danger" ? "alert" : "status"} className={cn("mt-5 flex gap-2.5 rounded-md px-3.5 py-3 text-sm leading-6",
                  notice.tone === "danger" ? "bg-danger-soft text-danger" : "bg-info-soft text-info")}>
                  {notice.tone === "danger" ? <AlertTriangle className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" /> : <Info className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />}
                  {notice.text}
                </p>
              ) : null}
              <div className="mt-7"><GoogleButton busy={phase === "redirecting"} onClick={onSignIn} /></div>
              {limits ? (
                <p className="mt-3 text-center text-[13px] leading-5 text-ink-muted">
                  Free: {plural(limits.documents, "PDF")}, {plural(limits.questions, "question")} a day.
                </p>
              ) : null}
              <a href="/sample" data-route className="group mt-6 flex items-center gap-3 rounded-lg border border-line bg-surface px-4 py-3.5 transition-colors duration-100 hover:border-line-control hover:bg-surface-hover/60">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">Try the sample first</span>
                  <span className="block text-[13px] leading-5 text-ink-secondary">Three prepared PDFs, no account needed.</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-accent transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
              </a>
              <ul className="mt-8 space-y-3 border-t border-line pt-6">
                {FACTS.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex gap-3 text-[13px] leading-5 text-ink-secondary">
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />{text}
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-[13px] text-ink-muted">
                <a className="underline underline-offset-2 hover:text-ink" href="/privacy.html">Read the privacy policy</a>
              </p>
            </>
          )}
        </div>
      </section>
    </main>
  );
}

function Checking(): JSX.Element {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 4000);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div>
      <h1 id="sign-in-title" className="font-serif text-[34px] font-medium leading-tight tracking-[-0.02em]">Opening your library</h1>
      <p className="mt-4 text-[15px] text-ink-secondary"><Spinner label="Checking your account…" /></p>
      {/* Reserve the line so the message does not shift the page. */}
      <p role="status" className="mt-3 min-h-[3rem] text-sm leading-6 text-ink-muted">{slow ? "The server was asleep and is waking up. This can take about 30 seconds." : ""}</p>
    </div>
  );
}

/** A page whose highlighted line leads to a small prerequisite chain. Decorative. */
function LibraryDrawing(): JSX.Element {
  const line = (y: number, width: number) => <rect key={y} x="46" y={y} width={width} height="5" rx="2.5" fill="#10163F" opacity="0.16" />;
  const node = (x: number, y: number, label: string, filled: boolean, delay: number) => (
    <g className="hg-fade" style={{ animationDelay: `${delay}ms` }}>
      <circle cx={x} cy={y} r="15" fill={filled ? "#A3B3FF" : "#10163F"} stroke="#A3B3FF" strokeWidth="2" />
      <text x={x} y={y + 36} textAnchor="middle" fill="#FFFEFB" fontSize="14" fontWeight="600">{label}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 560 300" className="my-8 w-full max-w-[600px]" role="presentation">
      <g transform="rotate(-5 120 150)">
        <rect x="36" y="34" width="176" height="232" rx="8" fill="#A3B3FF" opacity="0.35" />
      </g>
      <rect x="28" y="28" width="180" height="236" rx="8" fill="#FFFEFB" />
      <rect x="46" y="48" width="84" height="9" rx="3" fill="#2B3D9B" />
      {[76, 90, 104].map((y, i) => line(y, [140, 128, 136][i]))}
      <rect x="42" y="121" width="150" height="17" rx="3" fill="#F6E3A1" />
      <rect x="46" y="127" width="138" height="5" rx="2.5" fill="#10163F" opacity="0.7" />
      {[150, 164, 178, 206, 220].map((y, i) => line(y, [132, 142, 96, 138, 110][i]))}
      <path className="hg-trace" d="M194 130 C 240 130, 244 84, 285 84" fill="none" stroke="#F6E3A1" strokeWidth="2.5" style={{ strokeDasharray: 160, strokeDashoffset: 160, animationDelay: "200ms" }} />
      <path className="hg-trace" d="M315 90 L 385 124" fill="none" stroke="#A3B3FF" strokeWidth="2" style={{ animationDelay: "600ms" }} />
      <path className="hg-trace" d="M415 138 L 485 176" fill="none" stroke="#A3B3FF" strokeWidth="2" style={{ animationDelay: "850ms" }} />
      {node(300, 84, "HTTP", true, 450)}
      {node(400, 131, "TLS", false, 750)}
      {node(500, 184, "HTTPS", false, 1000)}
    </svg>
  );
}
