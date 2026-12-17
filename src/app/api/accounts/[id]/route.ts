import { provideAccountServices } from "@/modules/accounts/account.module";
import { NextRequest } from "next/server";
import { noContent, ok } from "../../api-responses";
import { handleError } from "../../error-handler";
import { invalidateJournalCache } from "../../journals/invalidate-journal-cache";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const accountId = (await params).id;
  const accountService = provideAccountServices();
  try {
    const account = await accountService.getAccount(accountId);
    if (!account) {
      return handleError({ code: 404, message: "Account not found" });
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
