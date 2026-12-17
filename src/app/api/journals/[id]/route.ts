import { ETAG_VERSION, computeEtag, etagMatches } from "@/lib/etag";
import { provideJournalServices } from "@/modules/journals/journal.module";
import { NextRequest } from "next/server";
import { notModified, ok } from "../../api-responses";

// GET /journals/{id} -- get journal details by ID
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const journalId = (await params).id;
  const journalService = provideJournalServices();
  const journal = await journalService.getJournalById(journalId);
  const etag = computeEtag({ v: ETAG_VERSION, journal });
  if (etagMatches(request.headers.get("if-none-match"), etag)) {
    return notModified(etag);
  }
  return ok(journal, { etag });
}

// PUT /journals/{id} -- update journal settings
export function PUT() {}

// DELETE /journals/{id} -- delete journal
export function DELETE() {}
