import { Skeleton } from "@/components/ui/skeleton";
import { APP_LANGUAGE } from "@/config/language";
import { readUserGuideMarkdown, renderUserGuide } from "@/lib/user-guide";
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
  const { tocHtml, bodyHtml } = renderUserGuide(
    readUserGuideMarkdown(APP_LANGUAGE)
  );
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-8 lg:flex-row lg:items-start lg:gap-10">
      {tocHtml ? (
        // Sticky sidebar on desktop; a regular block above the article on
        // small screens. Both are the guide's own Markdown (no user input).
        <aside
          className="w-full shrink-0 lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:w-60 lg:overflow-y-auto"
          dangerouslySetInnerHTML={{ __html: tocHtml }}
        />
      ) : null}
      <article
        className="user-guide min-w-0 flex-1"
        // The guide is the repository's own docs/user-guide*.md, rendered by
        // src/lib/user-guide.ts — no user input reaches this HTML.
        dangerouslySetInnerHTML={{ __html: bodyHtml }}
      />
    </div>
  );
}

function UserGuideSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-8 lg:flex-row lg:gap-10">
      <Skeleton className="hidden h-56 w-60 shrink-0 lg:block" />
      <div className="min-w-0 flex-1 space-y-4">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-64 w-full" />
      </div>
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
