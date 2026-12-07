import { NextResponse } from "next/server";
import { getCacheStats } from "@/lib/cache";
import { buildCorsHeaders } from "@/lib/extract";
import { getProviderInfo } from "@/lib/llm";
import { getAdaptionStatus } from "@/lib/sponsors/adaption";
import { getInkloomStatus } from "@/lib/sponsors/inkloom";

export async function GET(request: Request): Promise<Response> {
  const corsHeaders = buildCorsHeaders(request.headers.get("origin"));
  const llm = getProviderInfo();

  return NextResponse.json(
    {
      ok: true,
      service: "unmirage-backend",
      llm,
      fallbackAvailable: true,
      cache: getCacheStats(),
      sponsors: {
        inkloom: getInkloomStatus(),
        adaption: getAdaptionStatus(),
        lufolio: {
          eventUrl:
            "https://lufolio.in/e/codeastra-india-2026-national-hackathon",
          teamName: "Slaygency",
        },
      },
    },
    { status: 200, headers: corsHeaders }
  );
}
