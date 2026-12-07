import type { BlindTestResponse, BlockType } from "./schema";

/**
 * Blind Builder comparison (Page 7 pseudocode):
 *   chosen = set(b.type for b in blocks if b.decision == "keep")
 *   rebuilt = builderAgent(briefText)   # no request, no previews, no choices
 *   missing = chosen - rebuilt          # brief failed to carry it
 *   guessed = rebuilt - chosen          # brief left room to guess
 */
export function compareBlindBuild(
  chosenBlockTypes: BlockType[],
  rebuiltBlockTypes: BlockType[],
  mode: "ai" | "deterministic_fallback" = "deterministic_fallback"
): BlindTestResponse {
  const chosenSet = new Set<BlockType>(chosenBlockTypes);
  const rebuiltSet = new Set<BlockType>(rebuiltBlockTypes);

  const missing = Array.from(chosenSet).filter((t) => !rebuiltSet.has(t));
  const guessed = Array.from(rebuiltSet).filter((t) => !chosenSet.has(t));

  const intersectionCount = Array.from(chosenSet).filter((t) =>
    rebuiltSet.has(t)
  ).length;
  const unionSet = new Set<BlockType>([...chosenSet, ...rebuiltSet]);

  const matchScore =
    unionSet.size === 0
      ? 100
      : Math.round((intersectionCount / unionSet.size) * 100);

  let summary = "";
  if (missing.length === 0 && guessed.length === 0) {
    summary =
      "Clean handoff: the brief carried all chosen blocks with zero builder guesses (note: matching ≠ perfect).";
  } else {
    const parts: string[] = [];
    if (missing.length > 0) {
      parts.push(
        `Brief failed to carry ${missing.length} chosen block(s): ${missing.join(", ")}`
      );
    }
    if (guessed.length > 0) {
      parts.push(
        `Brief left room for builder to guess ${guessed.length} extra block(s): ${guessed.join(", ")}`
      );
    }
    summary = parts.join(". ") + ".";
  }

  return {
    rebuiltBlocks: Array.from(rebuiltSet),
    missing,
    guessed,
    matchScore,
    summary,
    mode,
  };
}
