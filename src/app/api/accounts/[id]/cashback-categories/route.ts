import { provideCashbackServices } from "@/modules/accounts/account.module";
import {
  CashbackCategoryCreateInput,
  CashbackCategoryDto,
  CashbackCategorySaveInput,
} from "@/modules/accounts/application/dto/dtos.types";
import { getCurrentUserId } from "@/modules/auth/presentation/api/current-user";
import { NextRequest } from "next/server";
import { created, ok, unauthorized } from "../../../api-responses";
import { handleError } from "../../../error-handler";
import { invalidateJournalCache } from "../../../journals/invalidate-journal-cache";

// GET /api/accounts/{id}/cashback-categories -- list cashback categories for a credit account
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const userId = await getCurrentUserId(request.headers);
  if (!userId) {
    return unauthorized();
  }
  const cashbackService = provideCashbackServices();
  try {
    const categories: CashbackCategoryDto[] = await cashbackService.list(
      id,
      userId
    );
    return ok({ categories });
  } catch (error) {
    return handleError(error);
  }
}

// POST /api/accounts/{id}/cashback-categories -- create a cashback category on a credit account
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const userId = await getCurrentUserId(request.headers);
  if (!userId) {
    return unauthorized();
  }
  const cashbackService = provideCashbackServices();
  try {
    const body = (await request.json()) as CashbackCategoryCreateInput;
    const result = await cashbackService.create(id, body, userId);
    invalidateJournalCache(undefined, [`account:${id}`]);
    return created(result);
  } catch (error) {
    return handleError(error);
  }
}

// PUT /api/accounts/{id}/cashback-categories -- replace all cashback categories on a credit account
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const userId = await getCurrentUserId(request.headers);
  if (!userId) {
    return unauthorized();
  }
  const cashbackService = provideCashbackServices();
  try {
    const body = (await request.json()) as CashbackCategorySaveInput;
    const categories = await cashbackService.saveAll(id, body, userId);
    invalidateJournalCache(undefined, [`account:${id}`]);
    return ok({ categories });
  } catch (error) {
    return handleError(error);
  }
}
