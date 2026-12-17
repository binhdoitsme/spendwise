import { ok, unauthorized } from "@/app/api/api-responses";
import { handleError } from "@/app/api/error-handler";
import { provideJournalAndReportServices } from "@/modules/aggregations/aggregations.module";
import { AggregatedJournalQueryInput } from "@/modules/aggregations/application/journal-reports.service";
import { getCurrentUserId } from "@/modules/auth/presentation/api/current-user";
import { provideJournalServices } from "@/modules/journals/journal.module";
import { provideReportServices } from "@/modules/reports/reports.module";
import { NextRequest } from "next/server";

// POST /api/journals/[id]/aggregate -- journal details with account and month summaries
export async function POST(request: NextRequest) {
  const userId = await getCurrentUserId(request.headers);
  if (!userId) {
    return unauthorized();
  }
  const body = (await request.json()) as AggregatedJournalQueryInput;

  const aggregatedService = provideJournalAndReportServices(
    provideJournalServices(),
    provideReportServices()
  );
  try {
    const result = await aggregatedService.getAggregatedJournal(body, userId);
    return ok(result);
  } catch (err) {
    return handleError(err);
  }
}
