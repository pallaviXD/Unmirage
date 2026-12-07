import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as getHealth } from "@/app/api/health/route";
import { extractDeterministic } from "@/lib/deterministic";
import {
  buildAdaptionEvalJsonl,
  syncDatasetToAdaption,
} from "@/lib/sponsors/adaption";
import {
  formatBriefToMdx,
  publishBriefToInkloom,
} from "@/lib/sponsors/inkloom";

describe("General deterministic engine, /api/health, and sponsor integrations", () => {
  afterEach(() => {
    delete process.env.INKLOOM_API_KEY;
    delete process.env.INKLOOM_PROJECT_ID;
    delete process.env.ADAPTION_API_KEY;
    vi.restoreAllMocks();
  });

  it("extracts general non-bakery requests accurately with verbatim quotes", () => {
    const request =
      "We want an e-commerce store for handmade shoes with cart, wishlist, and UPI checkout by November 30. Budget is 40000 INR. Maybe add reviews later.";
    const points = extractDeterministic(request);

    const confirmed = points
      .filter((p) => p.label === "confirmed")
      .map((p) => p.text.toLowerCase());
    const unclear = points
      .filter((p) => p.label === "unclear")
      .map((p) => p.text.toLowerCase());

    expect(confirmed).toEqual(
      expect.arrayContaining([
        "e-commerce store for handmade shoes",
        "cart",
        "wishlist",
        "upi checkout",
      ])
    );
    expect(unclear.some((t) => t.includes("reviews"))).toBe(true);
  });

  it("formats InkLoom MDX and publishes via InkLoom REST API when configured", async () => {
    const payload = {
      title: "Bakery Brief",
      briefText: "CONFIRMED SCOPE\n- Deliverable: Bakery website",
      briefFields: [
        {
          field: "Deliverable",
          value: "Bakery website",
          status: "confirmed" as const,
          source: '"website for my bakery"',
        },
      ],
      checklist: [{ label: "Bakery website", confirmed: true, detail: "said" }],
      questions: [
        {
          id: "q-1",
          priority: 1,
          question: "What exact date do you need the site live?",
          reason: "Sets scope",
          targetLabel: "missing" as const,
        },
      ],
      status: "NOT_READY" as const,
    };

    const mdx = formatBriefToMdx(payload);
    expect(mdx).toContain("Bakery website");
    expect(mdx).toContain("What exact date do you need the site live?");

    // Preview mode without keys
    const preview = await publishBriefToInkloom(payload);
    expect(preview.status).toBe("preview_ready");

    // Live API mode with keys
    process.env.INKLOOM_API_KEY = "ink_test";
    process.env.INKLOOM_PROJECT_ID = "proj_123";
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "page_456" }), { status: 201 })
      )
      .mockResolvedValueOnce(new Response("{}", { status: 200 }))
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));

    const live = await publishBriefToInkloom(payload, { fetchFn: fetchMock });
    expect(live.status).toBe("published");
    expect(live.pageId).toBe("page_456");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("builds Adaption Labs JSONL and syncs dataset when configured", async () => {
    const points = extractDeterministic(
      "I need a modern website for my bakery, with online ordering, quickly."
    );
    const jsonl = buildAdaptionEvalJsonl({
      requestText:
        "I need a modern website for my bakery, with online ordering, quickly.",
      points,
      blindTest: null,
    });
    const parsed = JSON.parse(jsonl);
    expect(parsed.metadata.provenance_gate_verified).toBe(true);

    // Preview mode without key
    const preview = await syncDatasetToAdaption({
      requestText: "Bakery site",
      points,
    });
    expect(preview.status).toBe("preview_ready");

    // Live sync mode
    process.env.ADAPTION_API_KEY = "ptlive_test";
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: "ds_789" }), { status: 201 })
    );
    const synced = await syncDatasetToAdaption(
      { requestText: "Bakery site", points },
      { fetchFn: fetchMock }
    );
    expect(synced.status).toBe("synced");
    expect(synced.datasetId).toBe("ds_789");
  });

  it("GET /api/health returns provider and sponsor telemetry", async () => {
    const res = await getHealth(new Request("http://localhost:3000/api/health"));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.sponsors.inkloom).toBeDefined();
    expect(data.sponsors.adaption).toBeDefined();
  });
});
