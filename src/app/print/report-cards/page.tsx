import type { Metadata } from "next";
import { requireTeacher } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getSectionOptions } from "@/lib/queries";
import { loadReportCards } from "@/lib/report-card-data";
import { ReportCardSheets } from "@/components/reports/report-card-sheets";
import { PrintToolbar } from "@/components/reports/print-toolbar";

export const metadata: Metadata = { title: "Report cards" };
export const dynamic = "force-dynamic";

/**
 * The school's report card, ready to print: one student
 * (?student=…) or a whole class (?section=…). Kept outside the app's
 * menu and tour so nothing but the cards goes to the printer.
 */
export default async function PrintReportCards({
  searchParams,
}: {
  searchParams: Promise<{ student?: string; section?: string }>;
}) {
  const teacher = await requireTeacher();
  const { student, section } = await searchParams;

  let ids: string[] = [];
  if (student) {
    ids = [student];
  } else if (section && (await getSectionOptions(teacher)).some((s) => s.id === section)) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("students")
      .select("id")
      .eq("section_id", section)
      .eq("status", "active")
      .order("last_name")
      .order("first_name");
    ids = (data ?? []).map((s) => s.id);
  }

  const cards = await loadReportCards(ids);

  return (
    <div className="min-h-screen bg-[#e8e6df] print:bg-white">
      <PrintToolbar count={cards.length} />
      <div className="py-8 print:p-0">
        {cards.length === 0 ? (
          <p className="text-center text-sm text-neutral-600">No students to print.</p>
        ) : (
          cards.map((card, i) => <ReportCardSheets key={i} card={card} />)
        )}
      </div>
    </div>
  );
}
