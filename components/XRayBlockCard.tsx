"use client";

import { Check, X, Minus, Eye } from "lucide-react";
import type { Block, BlockDecision, BlockType } from "@/lib/schema";

interface XRayBlockCardProps {
  block: Block;
  xray: boolean;
  onDecision: (decision: BlockDecision) => void;
}

function BlockWireframe({
  type,
  inverted,
}: {
  type: BlockType;
  inverted: boolean;
}) {
  const bar = inverted ? "bg-merino/30" : "bg-venice/15";
  const accent = inverted ? "bg-rock" : "bg-venice";

  switch (type) {
    case "HeroBlock":
      return (
        <div className="space-y-1.5 py-1">
          <div className={`h-2.5 w-3/4 rounded ${accent}`} />
          <div className={`h-1.5 w-1/2 rounded ${bar}`} />
          <div className={`h-4 w-16 rounded-full ${accent} opacity-80`} />
        </div>
      );
    case "MenuBlock":
      return (
        <div className="grid grid-cols-2 gap-1.5 py-1">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className={`h-4 rounded ${bar}`} />
          ))}
        </div>
      );
    case "OrderBlock":
      return (
        <div className="flex items-center gap-2 py-1">
          <div className={`h-5 flex-1 rounded ${bar}`} />
          <div className={`h-5 w-14 rounded-full ${accent}`} />
        </div>
      );
    case "GalleryBlock":
      return (
        <div className="grid grid-cols-3 gap-1.5 py-1">
          {[1, 2, 3].map((n) => (
            <div key={n} className={`h-6 rounded ${bar}`} />
          ))}
        </div>
      );
    case "PaymentBlock":
    case "PricingBlock":
      return (
        <div className="flex gap-1.5 py-1">
          <div className={`h-6 flex-1 rounded ${bar}`} />
          <div className={`h-6 flex-1 rounded ${accent} opacity-75`} />
        </div>
      );
    default:
      return (
        <div className="space-y-1.5 py-1">
          <div className={`h-2 w-2/3 rounded ${bar}`} />
          <div className={`h-2 w-1/2 rounded ${bar}`} />
        </div>
      );
  }
}

export function XRayBlockCard({
  block,
  xray,
  onDecision,
}: XRayBlockCardProps) {
  const effectiveOrigin =
    block.origin === "assumed" && block.decision === "keep"
      ? "chosen"
      : block.origin;

  const isSaid = effectiveOrigin === "said";
  const isChosen = effectiveOrigin === "chosen";

  const containerStyle = isChosen
    ? "bg-venice text-merino border-2 border-venice-deep shadow-sm"
    : isSaid
    ? "bg-merino border-2 border-solid border-venice text-venice-deep"
    : "bg-merino-light/80 border-2 border-dashed border-rock text-venice-deep";

  return (
    <div className={`rounded-2xl p-4 transition-all space-y-2.5 ${containerStyle}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <span
            className={`font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full ${
              isChosen
                ? "bg-merino/15 text-rock"
                : "bg-rock-mist text-venice font-semibold"
            }`}
          >
            {block.type}
          </span>
          <h4 className="font-semibold text-sm mt-1.5">{block.title}</h4>
        </div>

        {xray && (
          <span
            className={`inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-md shrink-0 ${
              isChosen
                ? "bg-rock text-venice-deep font-bold"
                : isSaid
                ? "bg-venice text-merino font-bold"
                : "border border-dashed border-venice/45 text-venice/75"
            }`}
          >
            <Eye className="w-3 h-3" />
            {isSaid ? "SAID" : isChosen ? "CHOSEN" : "ASSUMED"}
          </span>
        )}
      </div>

      {/* Miniature Block Wireframe */}
      <div
        className={`rounded-xl px-2.5 py-1.5 border ${
          isChosen
            ? "bg-merino/10 border-merino/15"
            : "bg-merino-light/90 border-merino-border"
        }`}
      >
        <BlockWireframe type={block.type} inverted={isChosen} />
      </div>

      <p
        className={`text-xs leading-relaxed ${
          isChosen ? "text-merino/85" : "text-venice-deep/80"
        }`}
      >
        {block.content}
      </p>

      {xray && (
        <p
          className={`font-mono text-[11px] ${
            isChosen ? "text-rock" : "text-venice/70"
          }`}
        >
          {isSaid && block.linkedQuote
            ? `SAID | "${block.linkedQuote}"`
            : isChosen
            ? "CHOSEN | by client"
            : "ASSUMED | nobody asked"}
        </p>
      )}

      {/* Keep / Remove / Undecided Controls */}
      <div
        className={`flex items-center gap-1 pt-1 border-t ${
          isChosen ? "border-merino/15" : "border-merino-border"
        }`}
      >
        {(
          [
            { val: "keep", label: "Keep", icon: Check },
            { val: "remove", label: "Remove", icon: X },
            { val: "undecided", label: "Undecided", icon: Minus },
          ] as const
        ).map((opt) => {
          const Icon = opt.icon;
          const active = block.decision === opt.val;
          return (
            <button
              key={opt.val}
              type="button"
              onClick={() => onDecision(opt.val)}
              className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg py-1.5 px-2 text-[11px] font-mono font-semibold transition-colors ${
                active
                  ? opt.val === "keep"
                    ? isChosen
                      ? "bg-merino text-venice"
                      : "bg-venice text-merino"
                    : opt.val === "remove"
                    ? "bg-red-800 text-merino"
                    : "bg-rock text-venice-deep"
                  : isChosen
                  ? "text-merino/70 hover:bg-merino/10"
                  : "text-venice/70 hover:bg-rock-mist/70"
              }`}
            >
              <Icon className="w-3 h-3" />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
