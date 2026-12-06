import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCurrentSchoolYear, getSubjects } from "@/lib/queries";
import { ageFromBirthdate } from "@/lib/format";
import { DEPED_SCHOOL_IDS, cardAttendance, cardGrades, officialSchoolName } from "@/lib/report-card";
import type { ReportCardData } from "@/components/reports/report-card-sheets";

/** Supabase hands back at most 1,000 rows per request. */
const PAGE = 1000;

/** Every row a query matches, a page at a time. */
async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data } = await page(from, from + PAGE - 1);
    out.push(...(data ?? []));
    if (!data || data.length < PAGE) return out;
  }
}

type StudentRow = {
  id: string;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  suffix: string | null;
  lrn: string | null;
  sex: "M" | "F" | null;
  birthdate: string | null;
  section_id: string | null;
  grade_levels: { name: string } | null;
  schools: { name: string; slug: string } | null;
};

const birthdayFormat = new Intl.DateTimeFormat("en-PH", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

/**
 * Report cards for the given students, in the order given. Row-level
 * security decides who can be seen: a student the person can't open is
 * simply left out.
 */
export async function loadReportCards(studentIds: string[]): Promise<ReportCardData[]> {
  if (studentIds.length === 0) return [];
  const supabase = await createClient();
  const [schoolYear, subjects] = await Promise.all([getCurrentSchoolYear(), getSubjects()]);
  if (!schoolYear) return [];

  const { data: studentData } = await supabase
    .from("students")
    .select("id, first_name, middle_name, last_name, suffix, lrn, sex, birthdate, section_id, grade_levels(name), schools(name, slug)")
    .in("id", studentIds);
  const students = (studentData ?? []) as unknown as StudentRow[];
  if (students.length === 0) return [];
  const ids = students.map((s) => s.id);
  const sectionIds = [...new Set(students.map((s) => s.section_id).filter((x): x is string => !!x))];

  const [grades, attendance, { data: assignments }] = await Promise.all([
    allRows<{ student_id: string; subject_id: string; quarter_number: number; quarterly_grade: number | null }>((from, to) =>
      supabase
        .from("quarterly_grades")
        .select("student_id, subject_id, quarter_number, quarterly_grade")
        .in("student_id", ids)
        .eq("school_year_id", schoolYear.id)
        .not("quarterly_grade", "is", null)
        .order("student_id")
        .order("subject_id")
        .order("quarter_number")
        .range(from, to),
    ),
    allRows<{ id: string; student_id: string; attendance_date: string; session: string; status: string }>((from, to) =>
      supabase
        .from("attendance_records")
        .select("id, student_id, attendance_date, session, status")
        .in("student_id", ids)
        .eq("school_year_id", schoolYear.id)
        .order("id")
        .range(from, to),
    ),
    sectionIds.length
      ? supabase.from("class_subject_teachers").select("section_id, teacher_id, teachers(full_name)").in("section_id", sectionIds)
      : Promise.resolve({ data: [] }),
  ]);

  const codeOf = new Map(subjects.map((s) => [s.id, s.code]));
  const gradesBy = groupBy(grades, (g) => g.student_id);
  const attendanceBy = groupBy(attendance, (a) => a.student_id);
  const adviserOf = classAdvisers(
    (assignments ?? []) as unknown as { section_id: string; teacher_id: string; teachers: { full_name: string } | null }[],
  );

  const byId = new Map(students.map((s) => [s.id, s]));
  return studentIds
    .map((id) => byId.get(id))
    .filter((s): s is StudentRow => !!s)
    .map((s) => ({
      name: `${s.last_name}, ${s.first_name}${s.middle_name ? ` ${s.middle_name}` : ""}${s.suffix ? ` ${s.suffix}` : ""}`,
      lrn: s.lrn ?? "",
      sex: s.sex === "M" ? "Male" : s.sex === "F" ? "Female" : "",
      age: s.birthdate ? String(ageFromBirthdate(s.birthdate) ?? "") : "",
      birthday: s.birthdate ? birthdayFormat.format(new Date(`${s.birthdate}T00:00:00Z`)) : "",
      // "Kinder A", as schools write it: the card's Grade blank is short.
      grade: (s.grade_levels?.name ?? "").replace(/^Kindergarten\b/, "Kinder"),
      schoolYear: schoolYear.label,
      schoolName: s.schools ? officialSchoolName(s.schools.name) : "",
      schoolId: (s.schools && DEPED_SCHOOL_IDS[s.schools.slug]) ?? "",
      adviser: (s.section_id && adviserOf.get(s.section_id)) ?? "",
      grades: cardGrades(
        (gradesBy.get(s.id) ?? []).map((g) => ({
          subject_code: codeOf.get(g.subject_id) ?? "",
          quarter_number: g.quarter_number,
          quarterly_grade: g.quarterly_grade,
        })),
      ),
      attendance: cardAttendance(schoolYear, attendanceBy.get(s.id) ?? []),
    }));
}

/** The class adviser: whoever teaches the class the most subjects. */
function classAdvisers(rows: { section_id: string; teacher_id: string; teachers: { full_name: string } | null }[]) {
  const counts = new Map<string, Map<string, { name: string; n: number }>>();
  for (const r of rows) {
    if (!r.teachers?.full_name) continue;
    const bySection = counts.get(r.section_id) ?? new Map();
    const entry = bySection.get(r.teacher_id) ?? { name: r.teachers.full_name, n: 0 };
    entry.n++;
    bySection.set(r.teacher_id, entry);
    counts.set(r.section_id, bySection);
  }
  return new Map(
    [...counts].map(([section, teachers]) => [section, [...teachers.values()].sort((a, b) => b.n - a.n)[0].name]),
  );
}

function groupBy<T>(rows: T[], key: (row: T) => string) {
  const out = new Map<string, T[]>();
  for (const r of rows) {
    const k = key(r);
    const list = out.get(k);
    if (list) list.push(r);
    else out.set(k, [r]);
  }
  return out;
}
