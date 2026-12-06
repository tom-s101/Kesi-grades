"use client";

import { useState } from "react";
import { Printer } from "lucide-react";
import { Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type Option = { id: string; label: string };

/** Pick a class and quarter; the report downloads as an Excel file ready to print. */
export function QuarterReportPicker({
  sections,
  quarters,
  defaultQuarterId,
}: {
  sections: Option[];
  quarters: Option[];
  defaultQuarterId: string;
}) {
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? "");
  const [quarterId, setQuarterId] = useState(defaultQuarterId);

  if (sections.length === 0) {
    return <p className="text-sm text-text-soft">You don&rsquo;t have any classes yet.</p>;
  }

  const href = `/api/export/quarter-report?section=${sectionId}&quarter=${quarterId}`;

  return (
    <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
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
      <Select
        value={quarterId}
        onChange={(e) => setQuarterId(e.target.value)}
        aria-label="Quarter"
        className="h-11 text-base sm:h-10 sm:w-44 sm:text-sm"
      >
        {quarters.map((q) => (
          <option key={q.id} value={q.id}>
            {q.label}
          </option>
        ))}
      </Select>
      <a href={href} download>
        <Button className="h-11 w-full sm:h-10 sm:w-auto">
          <Printer size={15} /> Print quarter grade report
        </Button>
      </a>
    </div>
  );
}
