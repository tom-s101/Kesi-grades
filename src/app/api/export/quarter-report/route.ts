import { requireTeacher } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getCurrentSchoolYear, getQuarters, getSectionOptions, getSubjectOptionsForSection } from "@/lib/queries";
import { buildQuarterReport, reportSubject } from "@/lib/quarter-report";

/**
 * The quarter grade report for one class, as an Excel file ready to
 * print: /api/export/quarter-report?section=…&quarter=…
 *
 * Only classes the person can already open on the Grades page, and only
 * the subjects they can see there. Grades come from the quarterly_grades
 * view, so they match the rest of the site exactly.
 */

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const teacher = await requireTeacher();
  const params = new URL(request.url).searchParams;

  const schoolYear = await getCurrentSchoolYear();
  if (!schoolYear) return new Response("No school year is set up yet.", { status: 404 });

  const [sections, quarters] = await Promise.all([getSectionOptions(teacher), getQuarters(schoolYear.id)]);
  const section = sections.find((s) => s.id === params.get("section"));
  const quarter = quarters.find((q) => q.id === params.get("quarter"));
  if (!section || !quarter) return new Response("That class or quarter isn't one you can open.", { status: 404 });

  const supabase = await createClient();
  const [visibleSubjects, { data: students }, { data: taught }] = await Promise.all([
    getSubjectOptionsForSection(teacher, section.id),
    supabase
      .from("students")
      .select("id, first_name, middle_name, last_name")
      .eq("section_id", section.id)
      .eq("status", "active")
      .order("last_name")
      .order("first_name"),
    supabase.from("class_subject_teachers").select("subject_id").eq("section_id", section.id),
  ]);

  const roster = (students ?? []).map((s) => ({
    id: s.id,
    name: `${s.last_name}, ${s.first_name}${s.middle_name ? " " + s.middle_name[0] + "." : ""}`,
  }));

  const { data: grades, error } = roster.length
    ? await supabase
        .from("quarterly_grades")
        .select(
          "student_id, subject_id, exam_percentage, quiz_average, homework_average, exam_weight, quiz_weight, homework_weight, quarterly_grade",
        )
        .eq("quarter_id", quarter.id)
        .in(
          "student_id",
          roster.map((s) => s.id),
        )
    : { data: [], error: null };
  if (error) return new Response("Couldn't load the grades. Try again in a moment.", { status: 502 });

  const rows = grades ?? [];
  // The subjects this class is taught, plus any that already have scores;
  // every subject the person can see if no teacher is assigned yet.
  const inUse = new Set([
    ...(taught ?? []).map((t) => t.subject_id),
    ...rows
      .filter((g) => g.exam_percentage !== null || g.quiz_average !== null || g.homework_average !== null)
      .map((g) => g.subject_id),
  ]);
  const subjects = visibleSubjects
    .filter((s) => inUse.size === 0 || inUse.has(s.id))
    .map(reportSubject)
    .sort((a, b) => a.order - b.order);

  const file = await buildQuarterReport({
    quarterNumber: quarter.number,
    classLabel: section.label,
    subjects,
    students: roster,
    grades: rows,
  });

  const name = `Q${quarter.number} grades - ${section.label.replace(/\s*·\s*/g, " ").replace(/[^\w\s.-]/g, "")}.xlsx`;
  return new Response(new Uint8Array(file), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="${name}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "cache-control": "no-store",
    },
  });
}
