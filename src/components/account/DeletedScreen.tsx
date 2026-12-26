import { CheckCircle2 } from "lucide-react";

import { plural } from "@/lib/usage";
import type { SignInRecord } from "@/services/account";

export interface DeletionOutcome { remaining: number; signIn: SignInRecord }

/** Says exactly what was and was not removed. */
export function DeletedScreen({ outcome }: { outcome: DeletionOutcome }): JSX.Element {
  const { remaining, signIn } = outcome;
  return (
    <main className="grid min-h-[calc(100dvh-56px)] place-items-center px-5 py-12">
      <div role="status" className="rise-in w-full max-w-md">
        <CheckCircle2 className="h-8 w-8 text-success" aria-hidden="true" />
        <h1 className="mt-5 font-serif text-[36px] font-medium leading-tight tracking-[-0.02em]">
          {signIn === "deleted" ? "Your account is deleted" : "Your library is deleted"}
        </h1>
        <div className="mt-3 space-y-3 text-[15px] leading-7 text-ink-secondary">
          <p>{remaining
            ? `${plural(remaining, "PDF")} ${remaining === 1 ? "is" : "are"} still being cleared from storage. Nobody can open ${remaining === 1 ? "it" : "them"}, and this finishes by itself, usually within 6 hours.`
            : "Your PDFs, concept maps and corrections are gone."}</p>
          {signIn === "deleted" ? <p>Your name and email were removed from sign-in too.</p> : null}
          {signIn === "too-new" ? <p>Your sign-in record (name and email) is less than 24 hours old, so it's kept for now. To remove it, sign in tomorrow and choose Delete account again.</p> : null}
          {signIn === "kept" ? <p>We couldn't remove your sign-in record (name and email). Sign in and try again later, or ask the developer using the contact in the <a className="text-accent underline underline-offset-2" href="/privacy.html">privacy policy</a>.</p> : null}
        </div>
        <a href="/" className="btn-secondary btn-lg mt-7">Go to the home page</a>
      </div>
    </main>
  );
}
