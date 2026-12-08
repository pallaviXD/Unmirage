import Link from "next/link";

export function Footer() {
  return (
    <footer className="bg-venice text-merino border-t border-rock/25 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 py-16 grid grid-cols-1 md:grid-cols-12 gap-10 relative z-10">
        <div className="md:col-span-6 space-y-4">
          <p className="font-mono text-xs uppercase tracking-[0.22em] text-rock">
            Verified Project Scoping
          </p>
          <h2 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-merino">
            Unmirage
          </h2>
          <p className="text-merino/80 max-w-md text-sm leading-relaxed">
            Turn ambiguous client requests into source-traced briefs. Every
            confirmed requirement is backed by a verified quote or an explicit
            client decision before engineering begins.
          </p>
        </div>

        <div className="md:col-span-3 space-y-3">
          <h3 className="font-mono text-xs uppercase tracking-widest text-rock">
            Product
          </h3>
          <ul className="space-y-2 text-sm text-merino/85">
            <li>
              <Link href="/" className="hover:text-rock transition-colors">
                Overview
              </Link>
            </li>
            <li>
              <Link href="/analyze" className="hover:text-rock transition-colors">
                Brief Workspace
              </Link>
            </li>
            <li>
              <Link href="/gate" className="hover:text-rock transition-colors">
                Verification Rules
              </Link>
            </li>
            <li>
              <Link href="/examples" className="hover:text-rock transition-colors">
                Case Studies
              </Link>
            </li>
            <li>
              <Link href="/sponsors" className="hover:text-rock transition-colors">
                Integrations
              </Link>
            </li>
          </ul>
        </div>

        <div className="md:col-span-3 space-y-3">
          <h3 className="font-mono text-xs uppercase tracking-widest text-rock">
            Core Guarantees
          </h3>
          <ul className="space-y-2 text-sm text-merino/80">
            <li>01 / Quote-backed confirmation</li>
            <li>02 / Hedge &amp; vague-word detection</li>
            <li>03 / 6-point scope audit</li>
            <li>04 / Blind handoff verification</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-merino/15 py-5 px-6 text-center text-xs text-merino/65">
        Unmirage &middot; Built for agencies, freelancers, and product teams
      </div>
    </footer>
  );
}
