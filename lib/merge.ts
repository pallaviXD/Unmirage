import type {
  Block,
  BriefField,
  BriefResponse,
  ChecklistEntry,
  ClientQuestion,
  ConflictFlag,
  Point,
} from "./schema";

/**
 * Smart Merge conflict detection (plain TypeScript, no AI).
 * - Rule 1: A "said" block cannot be removed silently.
 * - Rule 2: Contradictory page/scope blocks (e.g. one page vs shop page) raise a conflict.
 * - Rule 3: Assumed blocks still undecided are warned to stay out of the brief.
 */
export function detectConflicts(blocks: Block[]): ConflictFlag[] {
  const conflicts: ConflictFlag[] = [];

  for (const b of blocks) {
    if (b.origin === "said" && b.decision === "remove") {
      conflicts.push({
        id: `conflict-said-removed-${b.id}`,
        severity: "error",
        message: `Said fact "${b.title}" (${
          b.linkedQuote ? `"${b.linkedQuote}"` : b.content
        }) cannot be removed silently. Restore it or confirm removal with the client.`,
        blockIds: [b.id],
      });
    }
  }

  const keptBlocks = blocks.filter((b) => b.decision === "keep");
  const combinedKeptText = keptBlocks
    .map((b) => `${b.title} ${b.content} ${b.type}`.toLowerCase())
    .join(" | ");

  const hasOnePage =
    /\b(?:one[\s-]?page|single[\s-]?page|landing\s+page\s+only)\b/i.test(
      combinedKeptText
    );
  const hasShopOrMultiPage =
    /\b(?:shop\s+page|multi[\s-]?page|storefront|e-?commerce\s+catalog|multiple\s+pages)\b/i.test(
      combinedKeptText
    ) ||
    (keptBlocks.some((b) => b.type === "OrderBlock") &&
      keptBlocks.some((b) => b.type === "PaymentBlock") &&
      hasOnePage);

  if (hasOnePage && hasShopOrMultiPage) {
    conflicts.push({
      id: "conflict-one-page-vs-shop",
      severity: "error",
      message:
        "Scope conflict: kept blocks mix a single/one-page layout with a multi-page shop/storefront.",
      blockIds: keptBlocks.map((b) => b.id),
    });
  }

  // Check duplicate kept block types with conflicting content
  const byType = new Map<string, Block[]>();
  for (const b of keptBlocks) {
    const arr = byType.get(b.type) ?? [];
    arr.push(b);
    byType.set(b.type, arr);
  }
  for (const [type, group] of byType.entries()) {
    if (group.length > 1) {
      const uniqueContents = new Set(
        group.map((g) => g.content.trim().toLowerCase())
      );
      if (uniqueContents.size > 1) {
        conflicts.push({
          id: `conflict-dup-${type}`,
          severity: "warning",
          message: `Multiple kept ${type} blocks with differing specs (${group
            .map((g) => g.title)
            .join(", ")}). Consolidate into one clear choice.`,
          blockIds: group.map((g) => g.id),
        });
      }
    }
  }

  const undecidedAssumed = blocks.filter(
    (b) => b.origin === "assumed" && b.decision === "undecided"
  );
  if (undecidedAssumed.length > 0) {
    conflicts.push({
      id: "info-assumed-excluded",
      severity: "warning",
      message: `${undecidedAssumed.length} assumed block(s) are still undecided and will stay excluded from the brief unless you mark them Keep.`,
      blockIds: undecidedAssumed.map((b) => b.id),
    });
  }

  return conflicts;
}

function categoryLabel(category: Point["category"]): string {
  switch (category) {
    case "deliverable":
      return "Deliverable";
    case "feature":
      return "Feature";
    case "constraint":
      return "Constraint";
    case "date":
      return "Timeline";
    case "responsibility":
      return "Responsibility";
  }
}

export function buildQuestions(
  points: Point[],
  keptBlocks: Block[]
): ClientQuestion[] {
  const questions: ClientQuestion[] = [];
  const unclear = points.filter((p) => p.label === "unclear");
  const missing = points.filter((p) => p.label === "missing");

  const hasMissingOrUnclear = (pattern: RegExp) =>
    [...unclear, ...missing].some((p) =>
      pattern.test(`${p.text} ${p.quote ?? ""}`)
    );

  // 1. Deadline
  if (
    hasMissingOrUnclear(/\b(?:deadline|date|quickly|quick|asap|timeline|launch)\b/i)
  ) {
    questions.push({
      id: "q-deadline",
      priority: 1,
      question: "What exact date do you need the project live?",
      reason: "Sets what can be built at all",
      targetLabel: missing.some((p) => /deadline/i.test(p.text))
        ? "missing"
        : "unclear",
    });
  }

  // 2. Ordering / Payment specifics if ordering exists
  const hasOrdering =
    points.some((p) => /order/i.test(`${p.text} ${p.quote ?? ""}`)) ||
    keptBlocks.some((b) => b.type === "OrderBlock");
  const hasConfirmedPayment = points.some(
    (p) =>
      p.label === "confirmed" &&
      /\b(?:pay|payment|stripe|cash|pickup|delivery|cod)\b/i.test(
        `${p.text} ${p.quote ?? ""}`
      )
  );
  if (hasOrdering && !hasConfirmedPayment) {
    questions.push({
      id: "q-ordering-payment",
      priority: 2,
      question:
        "For online ordering, do customers pay online, on pickup, or on delivery, and who receives incoming orders?",
      reason: "Online payment and fulfilment change the build",
      targetLabel: "missing",
    });
  }

  // 3. Pages
  if (missing.some((p) => /\bpages?\b/i.test(p.text))) {
    questions.push({
      id: "q-pages",
      priority: 3,
      question: "Which specific pages or sections do you want included?",
      reason: "Changes design and effort",
      targetLabel: "missing",
    });
  }

  // 4. Content owner
  if (missing.some((p) => /\bcontent\b/i.test(p.text))) {
    questions.push({
      id: "q-content-owner",
      priority: 4,
      question:
        "Who will supply text, photos, prices, and branding assets, and by when?",
      reason: "Work can stall without content",
      targetLabel: "missing",
    });
  }

  // 5. Budget
  if (missing.some((p) => /\bbudget\b/i.test(p.text))) {
    questions.push({
      id: "q-budget",
      priority: 5,
      question: "Is there a target budget limit or range?",
      reason: "Limits scope",
      targetLabel: "missing",
    });
  }

  // 6. Vague qualifiers or hedged items (excluding deadline words already asked)
  for (const u of unclear) {
    if (/\b(?:quickly|quick|asap)\b/i.test(`${u.text} ${u.quote ?? ""}`)) {
      continue;
    }
    const isVisual = /\b(?:modern|clean|simple|nice|good|professional)\b/i.test(
      `${u.text} ${u.quote ?? ""}`
    );
    questions.push({
      id: `q-unclear-${u.id}`,
      priority: 6,
      question: isVisual
        ? `Can you share 1–2 reference websites whose look matches "${
            u.quote ?? u.text
          }"?`
        : `Should "${u.text}"${
            u.quote ? ` ("${u.quote}")` : ""
          } be in Phase 1 or deferred?`,
      reason: `Settles "${u.quote ?? u.text}"`,
      targetLabel: "unclear",
    });
  }

  // 7. Definition of done
  if (missing.some((p) => /\bdefinition of done\b/i.test(p.text))) {
    questions.push({
      id: "q-dod",
      priority: 7,
      question: "What must work for you to sign this off as finished?",
      reason: "Defines acceptance",
      targetLabel: "missing",
    });
  }

  return questions.sort((a, b) => a.priority - b.priority);
}

/**
 * Assemble a source-traced brief from confirmed points and kept blocks ONLY.
 * Undecided or assumed blocks never enter the brief.
 */
export function buildBrief(points: Point[], blocks: Block[]): BriefResponse {
  const conflicts = detectConflicts(blocks);
  const keptBlocks = blocks.filter((b) => b.decision === "keep");

  const briefFields: BriefField[] = [];
  const checklist: ChecklistEntry[] = [];

  for (const p of points) {
    if (p.label === "confirmed") {
      briefFields.push({
        field: categoryLabel(p.category),
        value: p.text,
        status: "confirmed",
        source:
          p.source === "client_choice"
            ? "client choice"
            : p.quote
            ? `"${p.quote}"`
            : "verified",
      });
      checklist.push({
        label: p.text,
        confirmed: true,
        detail: p.quote ? `"${p.quote}"` : "confirmed",
      });
    }
  }

  // Only kept blocks enter the brief ("assumed block never reaches the brief unless changed to chosen")
  for (const b of keptBlocks) {
    briefFields.push({
      field: b.type,
      value: `${b.title}: ${b.content}`,
      status: "confirmed",
      source: b.origin === "said" && b.linkedQuote ? `"${b.linkedQuote}"` : "client choice",
    });
    checklist.push({
      label: `${b.title} (${b.type})`,
      confirmed: true,
      detail: b.origin === "said" ? "said" : "chosen",
    });
  }

  for (const p of points) {
    if (p.label === "unclear") {
      briefFields.push({
        field: categoryLabel(p.category),
        value: `To be confirmed (${p.text})`,
        status: "unclear",
        source: p.quote ? `"${p.quote}"` : "unclear",
      });
    } else if (p.label === "missing") {
      briefFields.push({
        field: p.text,
        value: "To be confirmed",
        status: "missing",
        source: "not stated",
      });
      checklist.push({
        label: p.text,
        confirmed: false,
        detail: "to be confirmed",
      });
    }
  }

  const questions = buildQuestions(points, keptBlocks);
  const blocking = points
    .filter((p) => p.label === "missing" || p.label === "unclear")
    .map((p) => p.text.toLowerCase().replace(/\s+/g, "_"));

  const hasErrorConflict = conflicts.some((c) => c.severity === "error");
  const status =
    blocking.length === 0 && !hasErrorConflict ? "READY" : "NOT_READY";

  const confirmedLines = briefFields
    .filter((f) => f.status === "confirmed")
    .map((f) => `- ${f.field}: ${f.value} [${f.source}]`);

  const openLines = briefFields
    .filter((f) => f.status !== "confirmed")
    .map((f) => `- ${f.field}: To be confirmed (${f.status.toUpperCase()})`);

  const briefText = [
    "CONFIRMED SCOPE (SAID OR CHOSEN ONLY)",
    confirmedLines.length > 0 ? confirmedLines.join("\n") : "- None confirmed yet",
    "",
    "OPEN / TO BE CONFIRMED",
    openLines.length > 0 ? openLines.join("\n") : "- All checklist items resolved",
    "",
    `STATUS: ${status}`,
  ].join("\n");

  return {
    briefText,
    briefFields,
    checklist,
    questions,
    conflicts,
    status,
    blocking,
    mode: "deterministic_fallback",
  };
}
