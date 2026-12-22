import { provideCashbackServices } from "@/modules/accounts/account.module";
import { CashbackCategoryEditInput } from "@/modules/accounts/application/dto/dtos.types";
import { getCurrentUserId } from "@/modules/auth/presentation/api/current-user";
import { NextRequest } from "next/server";
import { noContent, unauthorized } from "../../../../api-responses";
import { handleError } from "../../../../error-handler";
import { invalidateJournalCache } from "../../../../journals/invalidate-journal-cache";

// PATCH /api/accounts/{id}/cashback-categories/{categoryId} -- update a cashback category
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; categoryId: string }> }
) {
  const { id, categoryId } = await params;
  const userId = await getCurrentUserId(request.headers);
  if (!userId) {
    return unauthorized();
  }
  const cashbackService = provideCashbackServices();
  try {
    const body = (await request.json()) as CashbackCategoryEditInput;
    await cashbackService.edit(id, categoryId, body, userId);
    invalidateJournalCache(undefined, [`account:${id}`]);
    return noContent();
  } catch (error) {
    return handleError(error);
  }
}

// DELETE /api/accounts/{id}/cashback-categories/{categoryId} -- delete a cashback category
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; categoryId: string }> }
) {
  const { id, categoryId } = await params;
  const userId = await getCurrentUserId(request.headers);
  if (!userId) {
    return unauthorized();
  }
  const cashbackService = provideCashbackServices();
  try {
    await cashbackService.remove(id, categoryId, userId);
    invalidateJournalCache(undefined, [`account:${id}`]);
    return noContent();
  } catch (error) {
    return handleError(error);
  }
}
