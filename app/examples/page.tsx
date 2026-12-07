"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
} from "lucide-react";
import { EXAMPLE_BRIEFS } from "@/lib/examples-data";

export default function ExamplesPage() {
  return (
    <div className="pt-28 pb-24 px-6 max-w-7xl mx-auto space-y-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-3xl space-y-3"
      >
        <span className="font-mono text-xs uppercase tracking-[0.22em] text-venice font-semibold">
          Curated Case Studies
        </span>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-venice tracking-tight">
          Real-World Client Briefs
        </h1>
        <p className="text-venice-deep/80 text-base sm:text-lg">
          Explore how Unmirage separates confirmed commitments from hedged
          wishlists, vague modifiers, and adversarial prompt injections, then load
          any brief directly into the live Analyzer.
        </p>
      </motion.div>

      <div className="space-y-8">
        {EXAMPLE_BRIEFS.map((brief, i) => {
          const confirmed = brief.previewPoints.filter(
            (p) => p.label === "confirmed"
          );
          const unclear = brief.previewPoints.filter(
            (p) => p.label === "unclear"
          );
          const missing = brief.previewPoints.filter(
            (p) => p.label === "missing"
          );

          return (
            <motion.article
              key={brief.id}
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ delay: i * 0.08, duration: 0.55 }}
              className="rounded-[2rem] bg-merino-light border border-merino-border p-6 sm:p-8 shadow-sm space-y-6"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-merino-border pb-5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-rock-mist text-venice font-semibold">
                      {brief.clientType}
                    </span>
                    <span className="font-mono text-xs text-venice/70">
                      {brief.tag}
                    </span>
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-venice">
                    {brief.title}
                  </h2>
                  <p className="text-sm text-venice-deep/75 max-w-2xl">
                    {brief.summary}
                  </p>
                </div>

                <Link
                  href={`/analyze?preset=${brief.id}`}
                  className="shrink-0 inline-flex items-center gap-2 rounded-full bg-venice hover:bg-venice-deep text-merino font-semibold text-sm px-5 py-3 transition-transform hover:-translate-y-0.5"
                >
                  <span>Load in Analyzer</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="rounded-2xl bg-merino border border-merino-border p-4 font-mono text-xs sm:text-sm text-venice-deep leading-relaxed">
                &ldquo;{brief.requestText}&rdquo;
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-venice text-merino p-5 space-y-3">
                  <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-rock">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Confirmed ({confirmed.length})</span>
                  </div>
                  <ul className="space-y-2 text-sm">
                    {confirmed.map((p) => (
                      <li key={p.id} className="bg-merino/10 rounded-xl p-3">
                        <div className="font-semibold">{p.text}</div>
                        <div className="font-mono text-[11px] text-rock mt-1">
                          &ldquo;{p.quote}&rdquo;
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl bg-rock-mist text-venice-deep border border-rock p-5 space-y-3">
                  <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-venice font-semibold">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Unclear ({unclear.length})</span>
                  </div>
                  <ul className="space-y-2 text-sm">
                    {unclear.map((p) => (
                      <li
                        key={p.id}
                        className="bg-merino/85 rounded-xl p-3 border border-rock/40"
                      >
                        <div className="font-semibold text-venice">
                          {p.text}
                        </div>
                        <div className="font-mono text-[11px] text-venice/75 mt-1">
                          &ldquo;{p.quote}&rdquo;
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl bg-merino border-2 border-dashed border-venice/30 p-5 space-y-3">
                  <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-venice font-semibold">
                    <HelpCircle className="w-4 h-4" />
                    <span>Missing ({missing.length})</span>
                  </div>
                  <ul className="space-y-2 text-sm">
                    {missing.map((p) => (
                      <li
                        key={p.id}
                        className="bg-merino-light rounded-xl px-3 py-2.5 border border-merino-border font-semibold text-venice"
                      >
                        {p.text}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </motion.article>
          );
        })}
      </div>
    </div>
  );
}
