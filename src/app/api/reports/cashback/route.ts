import { getCurrentUserId } from "@/modules/auth/presentation/api/current-user";
import { CashbackMonthQueryInput } from "@/modules/reports/application/dto/dtos.types";
import { provideReportServices } from "@/modules/reports/reports.module";
import { NextRequest } from "next/server";
import { ok, unauthorized } from "../../api-responses";
import { handleError } from "../../error-handler";

// POST /api/reports/cashback -- monthly cashback and effective cost summary
export async function POST(req: NextRequest) {
  const userId = await getCurrentUserId(req.headers);
  if (!userId) {
    return unauthorized();
  }
  const input = (await req.json()) as CashbackMonthQueryInput;
  try {
    const summary = await provideReportServices().getCashbackMonthSummary({
      ...input,
      userId,
    });
    return ok({ summary });
  } catch (err) {
    return handleError(err);
  }
}
