import { Skeleton } from "@/components/ui/skeleton";
import { APP_LANGUAGE } from "@/config/language";
import {
  readUserGuideMarkdown,
  renderUserGuideMarkdown,
} from "@/lib/user-guide";
import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Help | SpendWise",
  description: "The SpendWise user guide",
};

async function UserGuideContent() {
  // The guide edition follows the app language (docs/user-guide.vi.md for vi,
  // docs/user-guide.md for en). The file is read per request.
  await io();
  const html = renderUserGuideMarkdown(readUserGuideMarkdown(APP_LANGUAGE));
  return (
    <article
      className="user-guide mx-auto w-full max-w-4xl px-6 py-8"
      // The guide is the repository's own docs/user-guide*.md, rendered by
      // src/lib/user-guide.ts — no user input reaches this HTML.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function UserGuideSkeleton() {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-6 py-8">
      <Skeleton className="h-10 w-72" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export default function HelpPage() {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <Suspense fallback={<UserGuideSkeleton />}>
        <UserGuideContent />
      </Suspense>
    </div>
  );
}
