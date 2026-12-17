import { noContent, ok, unauthorized } from "@/app/api/api-responses";
import { handleError } from "@/app/api/error-handler";
import { getCurrentUserId } from "@/modules/auth/presentation/api/current-user";
import { provideSpendingCategoryServices } from "@/modules/spending-categories/spending-category.module";
import { NextRequest } from "next/server";
import { invalidateJournalCache } from "../../invalidate-journal-cache";

// POST /api/journals/[id]/categories -- create a spending category
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  console.log("POST /api/journals/[id]/categories");
  const journalId = (await params).id;
  const userId = await getCurrentUserId(request.headers);
  if (!userId) {
    return unauthorized();
  }
  const spendingCategoryServices = provideSpendingCategoryServices();
  const { name, limit, currency } = await request.json();
  try {
    const result = await spendingCategoryServices.addSpendingCategory(
      journalId,
      name,
      limit,
      currency,
      userId
    );
    invalidateJournalCache(journalId);
    return ok(result);
  } catch (err) {
    return handleError(err);
  }
}

// GET /api/journals/[id]/categories -- list a journal's spending categories
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const journalId = (await params).id;
  const userId = await getCurrentUserId(request.headers);
  if (!userId) {
    return unauthorized();
  }
  const spendingCategoryServices = provideSpendingCategoryServices();
  try {
    const result =
      await spendingCategoryServices.getSpendingCategoriesByJournal(
        journalId,
        userId
      );
    return ok(result);
  } catch (err) {
    return handleError(err);
  }
}

// DELETE /api/journals/[id]/categories?categoryId=... -- delete a spending category
export async function DELETE(request: NextRequest) {
  const categoryId = request.nextUrl.searchParams.get("categoryId") || "";
  const userId = await getCurrentUserId(request.headers);
  if (!userId) {
    return unauthorized();
  }
  const spendingCategoryServices = provideSpendingCategoryServices();
  try {
    await spendingCategoryServices.deleteSpendingCategory(categoryId, userId);
    invalidateJournalCache(undefined, [`category:${categoryId}`]);
    return noContent();
  } catch (err) {
    return handleError(err);
  }
}
