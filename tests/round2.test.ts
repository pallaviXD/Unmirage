import { describe, expect, it } from "vitest";
import { compareBlindBuild } from "@/lib/compare";
import {
  applyReplyDeterministic,
  blindBuildDeterministic,
  extractDeterministic,
  interpretDeterministic,
} from "@/lib/deterministic";
import { buildBrief, detectConflicts } from "@/lib/merge";
import type { Block } from "@/lib/schema";

describe("Round 2 deterministic engine, smart merge, and blind builder", () => {
  it("Plan B deterministic extractor matches bakery scope expectations", () => {
    const request =
      "I need a modern website for my bakery, with online ordering, quickly.";
    const points = extractDeterministic(request);

    const confirmed = points
      .filter((p) => p.label === "confirmed")
      .map((p) => p.text.toLowerCase());
    const unclear = points
      .filter((p) => p.label === "unclear")
      .map((p) => p.text.toLowerCase());
    const missing = points
      .filter((p) => p.label === "missing")
      .map((p) => p.text.toLowerCase());

    expect(confirmed).toEqual(
      expect.arrayContaining(["website for my bakery", "online ordering"])
    );
    expect(unclear).toEqual(
      expect.arrayContaining(["modern design", "deliver quickly"])
    );
    expect(missing).toEqual([
      "pages",
      "content owner",
      "budget",
      "definition of done",
    ]);
  });

  it("interpretDeterministic produces 3 differing readings and preserves said facts", () => {
    const points = extractDeterministic(
      "I need a website for my bakery with online ordering."
    );
    const readings = interpretDeterministic(points);

    expect(readings).toHaveLength(3);
    const signatures = readings.map((r) =>
      r.blocks
        .map((b) => b.type)
        .sort()
        .join(",")
    );
    expect(new Set(signatures).size).toBe(3);

    for (const r of readings) {
      expect(r.blocks.some((b) => b.origin === "said")).toBe(true);
    }
  });

  it("assumed blocks left undecided never reach the brief", () => {
    const points = extractDeterministic(
      "I need a website for my bakery with online ordering."
    );
    const blocks: Block[] = [
      {
        id: "b1",
        type: "HeroBlock",
        title: "Bakery Website",
        content: "Bakery storefront hero",
        origin: "said",
        decision: "keep",
        linkedQuote: "website for my bakery",
      },
      {
        id: "b2",
        type: "GalleryBlock",
        title: "Photo Gallery",
        content: "Assumed photo showcase",
        origin: "assumed",
        decision: "undecided",
      },
    ];

    const brief = buildBrief(points, blocks);
    expect(brief.briefText).toContain("Bakery Website");
    expect(brief.briefText).not.toContain("Photo Gallery");
    expect(brief.briefText).not.toContain("GalleryBlock");
  });

  it("Smart Merge surfaces conflicts when a said fact is removed or one page + shop page are kept", () => {
    const blocks: Block[] = [
      {
        id: "b1",
        type: "OrderBlock",
        title: "Online Ordering",
        content: "Shop page ordering",
        origin: "said",
        decision: "remove",
        linkedQuote: "online ordering",
      },
      {
        id: "b2",
        type: "HeroBlock",
        title: "One page layout",
        content: "Single-page brochure site",
        origin: "chosen",
        decision: "keep",
      },
      {
        id: "b3",
        type: "MenuBlock",
        title: "Shop page catalog",
        content: "Multi-page storefront catalog",
        origin: "chosen",
        decision: "keep",
      },
    ];

    const conflicts = detectConflicts(blocks);
    expect(conflicts.some((c) => c.id.startsWith("conflict-said-removed-"))).toBe(
      true
    );
    expect(conflicts.some((c) => c.id === "conflict-one-page-vs-shop")).toBe(
      true
    );
  });

  it("Blind Builder comparison reports missing and guessed blocks accurately", () => {
    const briefText = `CONFIRMED SCOPE (SAID OR CHOSEN ONLY)
- Deliverable: Bakery website ["website for my bakery"]
- HeroBlock: Bakery Hero ["website for my bakery"]

OPEN / TO BE CONFIRMED
- Budget: To be confirmed (MISSING)`;

    const rebuilt = blindBuildDeterministic(briefText);
    const comparison = compareBlindBuild(["HeroBlock", "OrderBlock"], rebuilt);

    expect(comparison.rebuiltBlocks).toContain("HeroBlock");
    expect(comparison.missing).toContain("OrderBlock");
  });

  it("Client reply updates missing/unclear points through the provenance gate", () => {
    const initial = extractDeterministic(
      "I need a modern website for my bakery, with online ordering, quickly."
    );
    const reply =
      "Launch by Dec 20. Budget is $1,500. Our team will supply photos and prices by Friday.";

    const { points, changes } = applyReplyDeterministic(initial, reply);
    expect(changes.length).toBeGreaterThanOrEqual(2);

    const budgetPt = points.find((p) => /1,500|budget/i.test(p.text));
    expect(budgetPt?.label).toBe("confirmed");
  });
});
