import { ETAG_VERSION, computeEtag, etagMatches } from "@/lib/etag";
import { getCurrentUserId } from "@/modules/auth/presentation/api/current-user";
import {
  JournalDetailedDto,
  JournalEditDto,
} from "@/modules/journals/application/dto/dtos.types";
import { getCachedJournalDetailed } from "@/modules/journals/infrastructure/cache/journal-cache";
import { provideJournalServices } from "@/modules/journals/journal.module";
import { NextRequest } from "next/server";
import {
  noContent,
  notFound,
  notModified,
  ok,
  unauthorized,
} from "../../api-responses";
import { handleError } from "../../error-handler";
import { invalidateJournalCache } from "../invalidate-journal-cache";

// GET /journals/{id} -- get journal details by ID
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const journalId = (await params).id;
  const userId = await getCurrentUserId(request.headers);
  if (!userId) {
    return unauthorized();
  }
  let journal: JournalDetailedDto | undefined;
  try {
    journal = await getCachedJournalDetailed(journalId, userId);
  } catch (err) {
    return handleError(err);
  }
  if (!journal) {
    return notFound("Journal", journalId);
  }
  const etag = computeEtag({ v: ETAG_VERSION, journal });
  if (etagMatches(request.headers.get("if-none-match"), etag)) {
    return notModified(etag);
  }
  return ok(journal, { etag });
}

// PUT /journals/{id} -- update journal settings
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const journalId = (await params).id;
  const userId = await getCurrentUserId(request.headers);
  if (!userId) {
    return unauthorized();
  }
  const journalService = provideJournalServices();
  try {
    const data = (await request.json()) as JournalEditDto;
    const journal = await journalService.editJournal(journalId, data, userId);
    invalidateJournalCache(journalId);
    return ok(journal);
  } catch (err) {
    return handleError(err);
  }
}

// DELETE /journals/{id} -- delete journal
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const journalId = (await params).id;
  const userId = await getCurrentUserId(request.headers);
  if (!userId) {
    return unauthorized();
  }
  const journalService = provideJournalServices();
  try {
    await journalService.deleteJournal(journalId, userId);
    invalidateJournalCache(journalId);
    return noContent();
  } catch (err) {
    return handleError(err);
  }
}
