import { created, unauthorized } from "@/app/api/api-responses";
import { handleError } from "@/app/api/error-handler";
import { getCurrentUserId } from "@/modules/auth/presentation/api/current-user";
import { TransactionCreateDto } from "@/modules/journals/application/dto/dtos.types";
import { provideJournalServices } from "@/modules/journals/journal.module";
import { NextRequest } from "next/server";
import { invalidateJournalCache } from "../../invalidate-journal-cache";

// POST /journals/{id}/transactions -- create transaction
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const journalService = provideJournalServices();
  const journalId = (await params).id;
  const userId = await getCurrentUserId(request.headers);
  if (!userId) {
    return unauthorized();
  }
  try {
    const body = (await request.json()) as TransactionCreateDto;
    const transaction = await journalService.createTransaction(
      journalId as string,
      body,
      userId
    );
    invalidateJournalCache(journalId);
    return created({ transaction });
  } catch (err) {
    return handleError(err);
  }
}
