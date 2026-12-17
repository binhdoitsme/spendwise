import { ok, unauthorized } from "@/app/api/api-responses";
import { handleError } from "@/app/api/error-handler";
import { getCurrentUserId } from "@/modules/auth/presentation/api/current-user";
import { provideJournalServices } from "@/modules/journals/journal.module";
import { NextRequest } from "next/server";
import { invalidateJournalCache } from "../../invalidate-journal-cache";

// POST /api/journals/[id]/archive -- archive the journal
export async function POST(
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
    await journalService.archiveJournal(journalId, userId);
    invalidateJournalCache(journalId);
    return ok({ id: journalId });
  } catch (err) {
    return handleError(err);
  }
}

// DELETE /api/journals/[id]/archive -- unarchive the journal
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
    await journalService.unarchiveJournal(journalId, userId);
    invalidateJournalCache(journalId);
    return ok({ id: journalId });
  } catch (err) {
    return handleError(err);
  }
}
