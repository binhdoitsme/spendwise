import { resolveGuideScreenshotPath } from "@/lib/user-guide";
import { NextRequest } from "next/server";
import { readFileSync } from "node:fs";

// GET /help/screenshots/[file] -- serve a user-guide screenshot from docs/
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ file: string }> }
) {
  const { file } = await params;
  const filePath = resolveGuideScreenshotPath(file);
  if (!filePath) {
    return new Response("Not found", { status: 404 });
  }
  const image = readFileSync(filePath);
  return new Response(new Uint8Array(image), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Content-Length": String(image.byteLength),
      "Cache-Control": "public, max-age=3600",
    },
  });
}
