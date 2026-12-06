"use client";

import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Above the cards on screen; never printed. */
export function PrintToolbar({ count }: { count: number }) {
  return (
    <div className="no-print sticky top-0 z-10 border-b border-border bg-surface-raised/95 backdrop-blur">
      <div className="mx-auto flex max-w-[263mm] flex-wrap items-center gap-3 px-4 py-3">
        <Link href="/reports" className="inline-flex items-center gap-1.5 text-sm font-medium text-text-soft hover:text-text">
          <ArrowLeft size={16} /> Reports
        </Link>
        <p className="min-w-0 flex-1 text-sm text-text-soft">
          {count === 1 ? "1 report card" : `${count} report cards`} &middot; print landscape, on both sides, flipping on
          the short edge, then fold in half.
        </p>
        <Button onClick={() => window.print()} disabled={count === 0}>
          <Printer size={16} /> Print
        </Button>
      </div>
    </div>
  );
}
