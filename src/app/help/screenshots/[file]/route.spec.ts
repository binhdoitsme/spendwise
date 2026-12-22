/**
 * @jest-environment node
 */

import { NextRequest } from "next/server";
import { GET } from "./route";

function req(file: string) {
  return new NextRequest(`http://localhost/help/screenshots/${file}`);
}

function ctx(file: string) {
  return { params: Promise.resolve({ file }) };
}

describe("GET /help/screenshots/[file]", () => {
  it("serves a guide screenshot as image/png", async () => {
    const res = await GET(
      req("01-onboarding-01-sign-in-page.png"),
      ctx("01-onboarding-01-sign-in-page.png")
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    const body = new Uint8Array(await res.arrayBuffer());
    expect(body.byteLength).toBeGreaterThan(0);
    // PNG magic bytes.
    expect(Array.from(body.slice(0, 4))).toEqual([0x89, 0x50, 0x4e, 0x47]);
  });

  it("returns 404 for names that are not plain png files", async () => {
    for (const name of ["../user-guide.md", "route.ts", "nope.png", ""]) {
      const res = await GET(req(name), ctx(name));
      expect(res.status).toBe(404);
    }
  });
});
