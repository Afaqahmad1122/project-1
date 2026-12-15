"use client";

import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/workspace/primitives";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-workspace p-5">
      <div className="workspace-panel w-full max-w-md">
        <EmptyState icon={<CircleAlert aria-hidden="true" />} title="We couldn’t load Daybook"
          description="Try again in a moment. If you’re running locally, check that the backend is available."
          action={<Button onClick={reset} className="workspace-button">Try again</Button>} />
      </div>
    </main>
  );
}
