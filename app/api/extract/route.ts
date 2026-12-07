import { handleExtract, handleOptions } from "@/lib/extract";

export async function OPTIONS(request: Request): Promise<Response> {
  return handleOptions(request);
}

export async function POST(request: Request): Promise<Response> {
  return handleExtract(request);
}
