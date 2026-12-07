import Link from "next/link";

export function Footer() {
  return (
    <footer className="bg-venice text-merino border-t border-rock/30 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 py-16 grid grid-cols-1 md:grid-cols-12 gap-10 relative z-10">
        <div className="md:col-span-6 space-y-4">
          <p className="font-mono text-xs uppercase tracking-[0.22em] text-rock">
            Deterministic Scope Verification
          </p>
          <h2 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-merino">
            Unmirage
          </h2>
          <p className="text-merino/80 max-w-md text-sm leading-relaxed">
            AI extracts atomic claims from messy client briefs; plain TypeScript
            enforces quote provenance, detects hedges and buzzwords, and exposes
            what is truly missing.
          </p>

          {/* Palette showcase strip */}
          <div className="pt-4 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-full bg-merino/10 px-3 py-1.5 border border-merino/20">
              <span className="w-3.5 h-3.5 rounded-full bg-merino border border-merino/40" />
              <span className="font-mono text-[11px] text-merino/90">
                Merino #F5EEDD
              </span>
            </div>
            <div className="flex items-center gap-2 rounded-full bg-merino/10 px-3 py-1.5 border border-merino/20">
              <span className="w-3.5 h-3.5 rounded-full bg-rock" />
              <span className="font-mono text-[11px] text-merino/90">
                Rock Blue #84B3CE
              </span>
            </div>
            <div className="flex items-center gap-2 rounded-full bg-merino/10 px-3 py-1.5 border border-merino/20">
              <span className="w-3.5 h-3.5 rounded-full bg-venice-deep border border-rock/60" />
              <span className="font-mono text-[11px] text-merino/90">
                Venice Blue #14537B
              </span>
            </div>
          </div>
        </div>

        <div className="md:col-span-3 space-y-3">
          <h3 className="font-mono text-xs uppercase tracking-widest text-rock">
            Pages
          </h3>
          <ul className="space-y-2 text-sm text-merino/85">
            <li>
              <Link href="/" className="hover:text-rock transition-colors">
                Overview &amp; 3D Prism
              </Link>
            </li>
            <li>
              <Link href="/analyze" className="hover:text-rock transition-colors">
                Live Scope Workbench
              </Link>
            </li>
            <li>
              <Link href="/gate" className="hover:text-rock transition-colors">
                Provenance Gate Explorer
              </Link>
            </li>
            <li>
              <Link href="/examples" className="hover:text-rock transition-colors">
                Case Studies &amp; Briefs
              </Link>
            </li>
            <li>
              <Link href="/sponsors" className="hover:text-rock transition-colors">
                Sponsors &amp; Diagnostics
              </Link>
            </li>
          </ul>
        </div>

        <div className="md:col-span-3 space-y-3">
          <h3 className="font-mono text-xs uppercase tracking-widest text-rock">
            Guarantees
          </h3>
          <ul className="space-y-2 text-sm text-merino/80 font-mono">
            <li>01 / AI never marks confirmed</li>
            <li>02 / Exact quote or retry</li>
            <li>03 / 6-point scope checklist</li>
            <li>04 / 502 preserves user input</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-merino/15 py-5 px-6 text-center text-xs font-mono text-merino/60">
        Unmirage | Slaygency | CodeAstra India 2026
      </div>
    </footer>
  );
}
