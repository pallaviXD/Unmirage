import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as getHealth } from "@/app/api/health/route";
import {
  formatBriefToMarkdown,
  getInkloomPartnerStatus,
} from "@/lib/brief-export";
import { extractDeterministic } from "@/lib/deterministic";
import {
  buildAdaptionEvalJsonl,
  syncDatasetToAdaption,
} from "@/lib/sponsors/adaption";

describe("General deterministic engine, /api/health, Markdown export, and Adaption Labs", () => {
  afterEach(() => {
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

  it("formats portable Markdown brief and reports Inkloom partner metadata", () => {
    const md = formatBriefToMarkdown({
      title: "Bakery Brief",
      briefText: "CONFIRMED SCOPE\n- Deliverable: Bakery website",
      briefFields: [
        {
          field: "Deliverable",
          value: "Bakery website",
          status: "confirmed",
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
          targetLabel: "missing",
        },
      ],
      status: "NOT_READY",
    });

    expect(md).toContain("# Bakery Brief");
    expect(md).toContain("Bakery website");
    expect(md).toContain("What exact date do you need the site live?");

    const partner = getInkloomPartnerStatus();
    expect(partner.url).toBe("https://inkloom.art");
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

    const preview = await syncDatasetToAdaption({
      requestText: "Bakery site",
      points,
    });
    expect(preview.status).toBe("preview_ready");

    process.env.ADAPTION_API_KEY = "pt_live_test";
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            upload_url:
              "https://proteus-prod-datasets.s3.us-east-1.amazonaws.com/datasets/ds_789.jsonl?sig=1",
          }),
          { status: 201 }
        )
      )
      .mockResolvedValueOnce(new Response("", { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ dataset_id: "ds_789" }), { status: 201 })
      );
    const synced = await syncDatasetToAdaption(
      { requestText: "Bakery site", points },
      { fetchFn: fetchMock }
    );
    expect(synced.status).toBe("synced");
    expect(synced.datasetId).toBe("ds_789");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("GET /api/health returns provider and sponsor telemetry", async () => {
    const res = await getHealth(new Request("http://localhost:3000/api/health"));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.sponsors.inkloom.url).toBe("https://inkloom.art");
    expect(data.sponsors.adaption).toBeDefined();
  });
});
