import { provideAccountServices } from "@/modules/accounts/account.module";
import { getCurrentUserId } from "@/modules/auth/presentation/api/current-user";
import { NextRequest } from "next/server";
import { noContent, notFound, ok, unauthorized } from "../../api-responses";
import { handleError } from "../../error-handler";
import { invalidateJournalCache } from "../../journals/invalidate-journal-cache";

// GET /api/accounts/{id} -- get an account the caller owns
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const accountId = (await params).id;
  const userId = await getCurrentUserId(request.headers);
  if (!userId) {
    return unauthorized();
  }
  const accountService = provideAccountServices();
  try {
    const account = await accountService.getAccount(accountId, userId);
    if (!account) {
      // Same response for a missing account and one owned by somebody
      // else, so ids cannot be probed.
      return notFound("Account", accountId);
    }
    return ok({ account });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const accountId = (await params).id;
  const accountService = provideAccountServices();
  try {
    await accountService.editAccount(accountId, await request.json());
    invalidateJournalCache(undefined, [`account:${accountId}`]);
    return noContent();
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const accountId = (await params).id;
  // const headerStore = request.headers;
  // const userId = await getCurrentUserId(headerStore);
  const accountService = provideAccountServices();
  await accountService.deleteAccount(accountId);
  invalidateJournalCache(undefined, [`account:${accountId}`]);
  return noContent();
}
