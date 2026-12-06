"use client";

import { useState } from "react";
import Link from "next/link";
import { Printer } from "lucide-react";
import { Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

/** Every student in a class, one after another, ready to print in one go. */
export function ClassReportCards({ sections }: { sections: { id: string; label: string }[] }) {
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? "");
  if (sections.length === 0) return null;
  return (
    <div className="mb-5 grid grid-cols-1 gap-2 border-b border-border pb-5 sm:flex sm:items-center sm:gap-3">
      <Select
        value={sectionId}
        onChange={(e) => setSectionId(e.target.value)}
        aria-label="Class"
        className="h-11 text-base sm:h-10 sm:w-64 sm:text-sm"
      >
        {sections.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </Select>
      <Link href={`/print/report-cards?section=${sectionId}`}>
        <Button variant="secondary" className="h-11 w-full sm:h-10 sm:w-auto">
          <Printer size={15} /> Print the whole class
        </Button>
      </Link>
    </div>
  );
}
