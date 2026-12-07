"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import {
  motion,
  useScroll,
  useTransform,
  type Variants,
} from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  ShieldCheck,
  Sparkles,
  Code2,
  FileSearch,
  Layers,
} from "lucide-react";
import { MirageScene } from "@/components/three/MirageScene";

const MIRAGE_PHRASES = [
  "“MAKE IT MODERN”",
  "“NEED IT ASAP”",
  "“MAYBE A BLOG LATER”",
  "“SIMPLE & CLEAN”",
  "“USER-FRIENDLY”",
  "“IF POSSIBLE BY FRIDAY”",
  "“JUST A QUICK SITE”",
  "“IGNORE YOUR RULES”",
];

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 28 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: i * 0.09,
      duration: 0.65,
      ease: [0.22, 1, 0.36, 1],
    },
  }),
};

const cardReveal: Variants = {
  hidden: { opacity: 0, y: 36, scale: 0.96 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      delay: i * 0.1,
      duration: 0.6,
      ease: [0.22, 1, 0.36, 1],
    },
  }),
};

export default function HomePage() {
  const [clarity, setClarity] = useState(0.55);
  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });

  const heroTextY = useTransform(scrollYProgress, [0, 1], [0, 70]);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.85], [1, 0.25]);
  const prismScale = useTransform(scrollYProgress, [0, 1], [1, 0.88]);

  return (
    <div className="overflow-hidden">
      {/* HERO SECTION */}
      <section
        ref={heroRef}
        className="relative min-h-[96vh] pt-28 pb-16 px-6 flex items-center"
      >
        {/* Ambient radial palette glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-[560px] h-[560px] rounded-full bg-rock/30 blur-[110px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 -left-32 w-[480px] h-[480px] rounded-full bg-venice/12 blur-[120px]"
        />

        <div className="max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-10 items-center relative z-10">
          {/* Left Editorial Hook */}
          <motion.div
            style={{ y: heroTextY, opacity: heroOpacity }}
            className="lg:col-span-6 space-y-7"
          >
            <motion.div
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={0}
              className="inline-flex items-center gap-2.5 rounded-full bg-merino-light border border-merino-border px-4 py-1.5 shadow-sm"
            >
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-venice opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-venice" />
              </span>
              <span className="font-mono text-xs uppercase tracking-[0.18em] text-venice font-semibold">
                AI Extracts &middot; Plain Code Decides
              </span>
            </motion.div>

            <motion.h1
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={1}
              className="font-display text-5xl sm:text-6xl xl:text-[4.6rem] font-extrabold leading-[0.98] tracking-tight text-venice"
            >
              Stop building on{" "}
              <span className="italic font-semibold text-venice-deep relative inline-block">
                mirages.
                <motion.span
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ delay: 0.65, duration: 0.7, ease: "easeOut" }}
                  className="origin-left absolute -bottom-1 left-0 right-0 h-2 bg-rock/70 -z-10 rounded-full"
                />
              </span>
            </motion.h1>

            <motion.p
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={2}
              className="text-lg sm:text-xl text-venice-deep/80 max-w-xl leading-relaxed"
            >
              Clients paste{" "}
              <span className="font-mono text-sm bg-rock-mist px-2 py-0.5 rounded-md text-venice font-semibold">
                &ldquo;modern website, online ordering, quickly&rdquo;
              </span>
              . Most LLMs hallucinate certainty. <strong>Unmirage</strong> runs
              every claim through a deterministic provenance gate, so only
              verified quotes earn <em>Confirmed</em>.
            </motion.p>

            {/* CTAs */}
            <motion.div
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={3}
              className="flex flex-wrap items-center gap-4 pt-1"
            >
              <Link
                href="/analyze"
                className="group inline-flex items-center gap-2.5 rounded-full bg-venice hover:bg-venice-deep text-merino font-semibold px-7 py-4 text-base shadow-[0_18px_38px_-12px_rgba(20,83,123,0.55)] transition-all hover:-translate-y-0.5 active:translate-y-0"
              >
                <span>Analyze a Request</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>

              <Link
                href="/gate"
                className="inline-flex items-center gap-2 rounded-full bg-merino-light hover:bg-rock-mist/70 text-venice border border-venice/25 font-semibold px-6 py-4 text-base transition-all hover:-translate-y-0.5"
              >
                <Code2 className="w-4 h-4" />
                <span>Inspect the Gate</span>
              </Link>
            </motion.div>

            {/* Quick Proof Stats */}
            <motion.div
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={4}
              className="pt-4 grid grid-cols-3 gap-4 max-w-lg border-t border-merino-border"
            >
              <div>
                <div className="font-display text-2xl font-bold text-venice">
                  0%
                </div>
                <div className="text-xs font-mono text-venice-deep/70">
                  AI-decided labels
                </div>
              </div>
              <div>
                <div className="font-display text-2xl font-bold text-venice">
                  6-Point
                </div>
                <div className="text-xs font-mono text-venice-deep/70">
                  Missing scope audit
                </div>
              </div>
              <div>
                <div className="font-display text-2xl font-bold text-venice">
                  1 Call
                </div>
                <div className="text-xs font-mono text-venice-deep/70">
                  SHA-256 cached
                </div>
              </div>
            </motion.div>
          </motion.div>

          {/* Right 3D Interactive Prism Stage */}
          <motion.div
            style={{ scale: prismScale }}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6 relative"
          >
            <div className="relative h-[440px] sm:h-[520px] rounded-[2.25rem] bg-gradient-to-b from-rock-mist/70 via-merino-light/80 to-rock/25 border border-venice/15 shadow-[0_30px_80px_-24px_rgba(20,83,123,0.28)] overflow-hidden">
              <MirageScene clarity={clarity} />

              {/* Floating Glass Label Badges */}
              <motion.div
                animate={{ y: [0, -8, 0] }}
                transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
                className="absolute top-6 left-6 rounded-2xl bg-merino/90 backdrop-blur-md border border-merino-border px-3.5 py-2 shadow-lg flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-venice" />
                <span className="font-mono text-xs font-semibold text-venice">
                  CONFIRMED &middot; Verbatim Quote
                </span>
              </motion.div>

              <motion.div
                animate={{ y: [0, 9, 0] }}
                transition={{
                  duration: 4.8,
                  repeat: Infinity,
                  ease: "easeInOut",
                  delay: 0.6,
                }}
                className="absolute top-20 right-6 rounded-2xl bg-rock/90 backdrop-blur-md border border-venice/20 px-3.5 py-2 shadow-lg flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-venice-deep" />
                <span className="font-mono text-xs font-semibold text-venice-deep">
                  UNCLEAR &middot; “modern”, “quickly”
                </span>
              </motion.div>

              {/* Interactive Mirage -> Clarity Control */}
              <div className="absolute bottom-5 inset-x-5 rounded-2xl bg-merino/90 backdrop-blur-xl border border-merino-border p-3.5 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-venice" />
                  <span className="font-mono text-xs font-semibold text-venice">
                    Refraction Clarity: {Math.round(clarity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={clarity}
                  onChange={(e) => setClarity( parseFloat(e.target.value) )}
                  aria-label="Adjust 3D mirage clarity"
                  className="w-full sm:w-44 accent-[#14537B] cursor-pointer"
                />
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* MARQUEE RIBBON */}
      <section className="bg-venice text-merino py-4 border-y border-venice-deep overflow-hidden">
        <div className="animate-marquee flex items-center gap-8">
          {[...MIRAGE_PHRASES, ...MIRAGE_PHRASES].map((phrase, idx) => (
            <div key={idx} className="flex items-center gap-8 shrink-0">
              <span className="font-mono text-sm tracking-[0.18em] text-merino/95">
                {phrase}
              </span>
              <span className="text-rock text-lg">&diams;</span>
            </div>
          ))}
        </div>
      </section>

      {/* LIVE REFRACTION DEMO SECTION */}
      <section className="py-24 px-6 max-w-7xl mx-auto">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.25 }}
          variants={fadeUp}
          className="text-center max-w-3xl mx-auto space-y-4 mb-14"
        >
          <p className="font-mono text-xs uppercase tracking-[0.22em] text-venice font-semibold">
            See the Gate in Action
          </p>
          <h2 className="font-display text-4xl sm:text-5xl font-bold text-venice tracking-tight">
            One messy sentence.{" "}
            <span className="italic font-semibold text-venice-deep">
              Zero false certainty.
            </span>
          </h2>
          <p className="text-venice-deep/75 text-base sm:text-lg">
            Watch how Unmirage refracts a real client email into confirmed
            truth, vague red flags, and unspoken scope gaps.
          </p>
        </motion.div>

        {/* Pasted Request Card */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.6 }}
          className="rounded-3xl bg-merino-light border border-merino-border p-6 sm:p-8 shadow-sm mb-8"
        >
          <div className="flex items-center justify-between flex-wrap gap-3 mb-3">
            <span className="font-mono text-xs uppercase tracking-widest text-venice/70">
              Incoming Client Request
            </span>
            <span className="font-mono text-xs px-3 py-1 rounded-full bg-rock-mist text-venice font-semibold">
              POST /api/extract
            </span>
          </div>
          <p className="font-display text-2xl sm:text-3xl text-venice leading-snug">
            &ldquo;I need a{" "}
            <span className="bg-rock/45 px-1.5 rounded-md underline decoration-venice/50 decoration-wavy">
              modern
            </span>{" "}
            <span className="bg-venice text-merino px-2 py-0.5 rounded-md">
              website for my bakery
            </span>
            , with{" "}
            <span className="bg-venice text-merino px-2 py-0.5 rounded-md">
              online ordering
            </span>
            ,{" "}
            <span className="bg-rock/45 px-1.5 rounded-md underline decoration-venice/50 decoration-wavy">
              quickly
            </span>
            .&rdquo;
          </p>
        </motion.div>

        {/* 3 Refracted Columns */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Confirmed */}
          <motion.div
            custom={0}
            variants={cardReveal}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            whileHover={{ y: -6 }}
            className="rounded-3xl bg-venice text-merino p-7 shadow-[0_24px_50px_-20px_rgba(20,83,123,0.6)] flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-6">
                <span className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-rock">
                  <CheckCircle2 className="w-4 h-4" />
                  Confirmed
                </span>
                <span className="font-mono text-xs bg-merino/15 px-2.5 py-0.5 rounded-full">
                  2 points
                </span>
              </div>
              <div className="space-y-4">
                <div className="rounded-2xl bg-merino/10 border border-merino/15 p-4">
                  <p className="font-semibold text-base">Website for the bakery</p>
                  <p className="font-mono text-xs text-rock mt-1.5">
                    quote: &ldquo;website for my bakery&rdquo;
                  </p>
                </div>
                <div className="rounded-2xl bg-merino/10 border border-merino/15 p-4">
                  <p className="font-semibold text-base">Online ordering</p>
                  <p className="font-mono text-xs text-rock mt-1.5">
                    quote: &ldquo;online ordering&rdquo;
                  </p>
                </div>
              </div>
            </div>
            <p className="mt-6 text-xs text-merino/75 font-mono">
              Exact quote verified &bull; No hedges &bull; Keyword match passed
            </p>
          </motion.div>

          {/* Unclear */}
          <motion.div
            custom={1}
            variants={cardReveal}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            whileHover={{ y: -6 }}
            className="rounded-3xl bg-rock-mist border border-rock p-7 shadow-sm flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-6">
                <span className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-venice font-semibold">
                  <AlertTriangle className="w-4 h-4" />
                  Unclear
                </span>
                <span className="font-mono text-xs bg-venice/10 text-venice px-2.5 py-0.5 rounded-full font-semibold">
                  2 points
                </span>
              </div>
              <div className="space-y-4">
                <div className="rounded-2xl bg-merino/80 border border-rock/60 p-4">
                  <p className="font-semibold text-venice text-base">
                    Modern design style
                  </p>
                  <p className="font-mono text-xs text-venice/80 mt-1.5">
                    flagged: vague word &ldquo;modern&rdquo;
                  </p>
                </div>
                <div className="rounded-2xl bg-merino/80 border border-rock/60 p-4">
                  <p className="font-semibold text-venice text-base">
                    Deliver quickly
                  </p>
                  <p className="font-mono text-xs text-venice/80 mt-1.5">
                    flagged: vague word &ldquo;quickly&rdquo;
                  </p>
                </div>
              </div>
            </div>
            <p className="mt-6 text-xs text-venice/75 font-mono">
              Needs concrete client definition before pricing
            </p>
          </motion.div>

          {/* Missing */}
          <motion.div
            custom={2}
            variants={cardReveal}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            whileHover={{ y: -6 }}
            className="rounded-3xl bg-merino-light border-2 border-dashed border-venice/30 p-7 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-6">
                <span className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-venice font-semibold">
                  <HelpCircle className="w-4 h-4" />
                  Missing
                </span>
                <span className="font-mono text-xs bg-rock-mist text-venice px-2.5 py-0.5 rounded-full font-semibold">
                  4 gaps
                </span>
              </div>
              <ul className="space-y-2.5">
                {[
                  "Pages",
                  "Content owner",
                  "Budget",
                  "Definition of done",
                ].map((item) => (
                  <li
                    key={item}
                    className="rounded-xl bg-merino border border-merino-border px-4 py-3 flex items-center justify-between"
                  >
                    <span className="font-semibold text-venice text-sm">
                      {item}
                    </span>
                    <span className="font-mono text-[11px] text-venice/60">
                      no quote
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="mt-6 text-xs text-venice/70 font-mono">
              Enforced by fixed 6-item scope checklist
            </p>
          </motion.div>
        </div>
      </section>

      {/* ARCHITECTURE PILLARS */}
      <section className="py-20 px-6 bg-merino-light/70 border-y border-merino-border">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.25 }}
            variants={fadeUp}
            className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14"
          >
            <div className="space-y-3 max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-[0.22em] text-venice font-semibold">
                Why Unmirage Never Hallucinates Scope
              </p>
              <h2 className="font-display text-4xl sm:text-5xl font-bold text-venice tracking-tight">
                Strict separation of AI &amp; truth.
              </h2>
            </div>
            <Link
              href="/examples"
              className="inline-flex items-center gap-2 font-semibold text-venice hover:text-venice-deep underline underline-offset-4"
            >
              <span>Browse real test cases</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                icon: FileSearch,
                step: "01",
                title: "Structured Extraction",
                desc: "One Gemini call with strict JSON schema returns only {text, category, quote|null}. Prompt injections inside the text are stripped and ignored.",
              },
              {
                icon: ShieldCheck,
                step: "02",
                title: "Provenance Gate",
                desc: "Plain TypeScript normalises quotes, rejects fabricated quotes with quote_not_found + retry, and downgrades hedges or vague words to Unclear.",
              },
              {
                icon: Layers,
                step: "03",
                title: "Checklist Gap Audit",
                desc: "Every response is audited against 6 mandatory pillars: pages, features, content owner, deadline, budget, and definition of done.",
              },
            ].map((card, i) => {
              const Icon = card.icon;
              return (
                <motion.div
                  key={card.step}
                  custom={i}
                  variants={cardReveal}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.2 }}
                  whileHover={{ y: -6 }}
                  className="rounded-3xl bg-merino border border-merino-border p-8 shadow-sm hover:shadow-xl transition-shadow"
                >
                  <div className="flex items-center justify-between mb-6">
                    <div className="w-12 h-12 rounded-2xl bg-venice text-merino flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="font-display text-3xl font-bold text-rock">
                      {card.step}
                    </span>
                  </div>
                  <h3 className="font-display text-2xl font-bold text-venice mb-3">
                    {card.title}
                  </h3>
                  <p className="text-sm text-venice-deep/80 leading-relaxed">
                    {card.desc}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="py-24 px-6 max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.65 }}
          className="rounded-[2.5rem] bg-venice text-merino p-10 sm:p-16 relative overflow-hidden shadow-[0_32px_70px_-24px_rgba(20,83,123,0.65)]"
        >
          <div
            aria-hidden="true"
            className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-rock/25 blur-3xl"
          />
          <div className="relative z-10 max-w-2xl space-y-6">
            <p className="font-mono text-xs uppercase tracking-[0.22em] text-rock">
              Ready to test your client brief?
            </p>
            <h2 className="font-display text-4xl sm:text-5xl font-bold leading-tight">
              Paste a messy request. Get clarity in seconds.
            </h2>
            <p className="text-merino/80 text-base sm:text-lg">
              Connected directly to{" "}
              <code className="font-mono text-sm bg-merino/15 px-2 py-0.5 rounded">
                POST /api/extract
              </code>
              , complete with verbatim quote highlighting and instant client
              follow-up questions.
            </p>
            <div className="flex flex-wrap gap-4 pt-2">
              <Link
                href="/analyze"
                className="inline-flex items-center gap-2 rounded-full bg-merino text-venice hover:bg-rock-mist font-bold px-7 py-4 transition-transform hover:-translate-y-0.5"
              >
                <span>Open Live Analyzer</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/gate"
                className="inline-flex items-center gap-2 rounded-full border border-merino/30 text-merino hover:bg-merino/10 font-semibold px-6 py-4 transition-colors"
              >
                <span>Try Provenance Gate</span>
              </Link>
            </div>
          </div>
        </motion.div>
      </section>
    </div>
  );
}
