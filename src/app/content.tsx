"use client";

import { useI18n } from "@/components/common/i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardTitle,
} from "@/components/ui/card";
import { ArrowLeftRight, ArrowRight, BookOpen, Users, Wallet } from "lucide-react";
import Link from "next/link";
import { homePageLabels } from "./labels";

const stepIcons = [Wallet, BookOpen, ArrowLeftRight, Users];

export function HomeContent() {
  const { language } = useI18n();
  const labels = homePageLabels[language];

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden px-4 py-6 sm:px-8">
      <section className="w-full max-w-5xl space-y-5">
        <header className="space-y-1 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            {labels.eyebrow}
          </p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {labels.title}
          </h1>
          <p className="mx-auto max-w-2xl text-sm text-muted-foreground">
            {labels.subtitle}
          </p>
        </header>

        <ol className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
          {labels.steps.map((step, index) => {
            const Icon = stepIcons[index];
            return (
              <li key={step.title}>
                <Card className="h-full gap-2 p-3 sm:gap-3 sm:p-5">
                  <div className="flex items-center justify-between">
                    <Badge className="h-8 w-8 rounded-full p-0 text-sm font-semibold">
                      {index + 1}
                    </Badge>
                    <Icon className="h-5 w-5 text-muted-foreground" aria-hidden />
                  </div>
                  <div className="space-y-1.5">
                    <CardTitle className="text-base">{step.title}</CardTitle>
                    <CardDescription className="text-xs leading-snug sm:text-sm">
                      {step.description}
                    </CardDescription>
                  </div>
                </Card>
              </li>
            );
          })}
        </ol>

        <div className="flex justify-center">
          <Button asChild size="sm">
            <Link href="/journals">
              {labels.start}
              <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
