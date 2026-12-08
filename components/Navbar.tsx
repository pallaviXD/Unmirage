"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { useState } from "react";

const NAV_LINKS = [
  { href: "/", label: "Overview" },
  { href: "/analyze", label: "Workspace" },
  { href: "/gate", label: "Rule Engine" },
  { href: "/examples", label: "Case Studies" },
  { href: "/sponsors", label: "Integrations" },
];

export function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="fixed top-0 inset-x-0 z-50 px-4 sm:px-6 pt-4 pointer-events-none">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 pointer-events-auto rounded-full bg-merino/85 backdrop-blur-xl border border-merino-border/90 px-4 sm:px-6 py-2.5 shadow-[0_12px_40px_-15px_rgba(20,83,123,0.2)]">
        {/* Brand */}
        <Link
          href="/"
          className="flex items-center gap-2.5 group"
          onClick={() => setMobileOpen(false)}
        >
          <motion.div
            whileHover={{ rotate: 180, scale: 1.05 }}
            transition={{ type: "spring", stiffness: 260, damping: 18 }}
            className="w-8 h-8 rounded-full bg-venice flex items-center justify-center text-merino shadow-sm"
          >
            <svg
              viewBox="0 0 24 24"
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <polygon points="12 2 21 19 3 19" />
              <line x1="12" y1="2" x2="12" y2="19" strokeOpacity="0.6" />
              <line x1="7.5" y1="10.5" x2="16.5" y2="10.5" strokeOpacity="0.6" />
            </svg>
          </motion.div>
          <span className="font-display text-xl font-bold tracking-tight text-venice">
            Unmirage
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1 bg-merino-light/80 rounded-full p-1 border border-merino-border/60">
          {NAV_LINKS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative px-3.5 py-1.5 text-sm font-medium rounded-full transition-colors ${
                  active
                    ? "text-merino"
                    : "text-venice/80 hover:text-venice"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nav-active-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-full bg-venice -z-0"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right CTA */}
        <div className="flex items-center gap-2">
          <Link
            href="/analyze"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-venice hover:bg-venice-deep text-merino text-sm font-semibold px-4 py-2 transition-all hover:scale-[1.03] active:scale-[0.98] shadow-sm"
          >
            <span>Open Workspace</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>

          <button
            type="button"
            aria-label="Toggle navigation"
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden p-2 rounded-full text-venice hover:bg-rock-mist/60 transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          className="md:hidden pointer-events-auto max-w-7xl mx-auto mt-2 rounded-3xl bg-merino/95 backdrop-blur-xl border border-merino-border p-4 shadow-xl flex flex-col gap-2"
        >
          {NAV_LINKS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`px-4 py-2.5 rounded-2xl text-sm font-semibold transition-colors ${
                  active
                    ? "bg-venice text-merino"
                    : "text-venice hover:bg-rock-mist/50"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </motion.div>
      )}
    </header>
  );
}
