import { ok, unauthorized } from "@/app/api/api-responses";
import { handleError } from "@/app/api/error-handler";
import { getCurrentUserId } from "@/modules/auth/presentation/api/current-user";
import { RepaymentPayload } from "@/modules/journals/application/dto/dtos.types";
import { provideJournalServices } from "@/modules/journals/journal.module";
import { NextRequest } from "next/server";
import { invalidateJournalCache } from "../../invalidate-journal-cache";

// POST /api/journals/[id]/repayments -- create repayment for a statement
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const journalId = (await params).id;
  const userId = await getCurrentUserId(request.headers);
  if (!userId) {
    return unauthorized();
  }
  try {
    const body = { ...(await request.json()), journalId } as RepaymentPayload;
    const journalService = provideJournalServices();
    const result = await journalService.createRepayment(body, userId);
    invalidateJournalCache(journalId);
    return ok(result);
  } catch (err) {
    return handleError(err);
  }
}
