import { Suspense } from "react";
import { Download } from "lucide-react";
import { requireTeacher, type CurrentTeacher } from "@/lib/auth";
import {
  getCurrentSchoolYear,
  getGradeLevels,
  getGradesQuarter,
  getQuarters,
  getSchools,
  getSectionOptions,
  getStudentListRows,
} from "@/lib/queries";
import { findCurrentQuarter, ordinalQuarter } from "@/lib/quarters";
import { Topbar } from "@/components/layout/topbar";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SectionLoader } from "@/components/ui/loader";
import { ReportCardPicker } from "@/components/reports/report-card-picker";
import { QuarterReportPicker } from "@/components/reports/quarter-report-picker";
import { ClassReportCards } from "@/components/reports/class-report-cards";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ school?: string }>;
}) {
  const teacher = await requireTeacher();
  const { school } = await searchParams;

  const canBulkExport = teacher.is_head_teacher || teacher.is_master_admin;

  return (
    <>
      <Topbar teacher={teacher} title="Reports" />
      <main className="flex-1 space-y-5 p-4 lg:p-8">
        {canBulkExport && (
          <Card data-tour="reports-export">
            <CardHeader>
              <CardTitle>Bulk export</CardTitle>
              <CardDescription>
                CSV files you can archive, hand to the office, or transfer onto official DepEd forms.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:gap-3">
              {[
                { href: "/api/export/students", label: "Students" },
                { href: "/api/export/grades", label: "Grades" },
                { href: "/api/export/attendance", label: "Attendance" },
              ].map((x) => (
                <a key={x.href} href={`${x.href}${school ? `?school=${school}` : ""}`}>
                  <Button variant="secondary" className="h-11 w-full sm:h-10 sm:w-auto">
                    <Download size={15} /> {x.label}
                  </Button>
                </a>
              ))}
            </CardContent>
          </Card>
        )}

        <Card data-tour="reports-quarter">
          <CardHeader>
            <CardTitle>Quarter grade report</CardTitle>
            <CardDescription>
              Every subject for one class: quizzes (12%), homework &amp; participation (3%) and the exam (85%),
              the quarterly grade, and pass or fail. Downloads as an Excel file laid out for printing.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Suspense fallback={<SectionLoader label="Loading classes" />}>
              <QuarterReport teacher={teacher} />
            </Suspense>
          </CardContent>
        </Card>

        <Card data-tour="reports-cards">
          <CardHeader>
            <CardTitle>Report cards</CardTitle>
            <CardDescription>
              The school&rsquo;s Learner&rsquo;s Progress Report Card, filled in with grades and attendance. Print it
              on both sides of a landscape sheet and fold it in half.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {/* Exports are usable straight away; the student list
                for report cards streams in behind them. */}
            <Suspense fallback={<SectionLoader label="Loading students" />}>
              <ReportCards teacher={teacher} />
            </Suspense>
          </CardContent>
        </Card>
      </main>
    </>
  );
}

async function QuarterReport({ teacher }: { teacher: CurrentTeacher }) {
  const schoolYear = await getCurrentSchoolYear();
  if (!schoolYear) return <p className="text-sm text-text-soft">No school year is set up yet.</p>;
  const [sections, quarters] = await Promise.all([getSectionOptions(teacher), getQuarters(schoolYear.id)]);
  if (quarters.length === 0) return <p className="text-sm text-text-soft">No school year is set up yet.</p>;
  // Start on the latest quarter that has exam scores in.
  const shown = await getGradesQuarter(schoolYear.id, findCurrentQuarter(quarters)?.id ?? null);
  return (
    <QuarterReportPicker
      sections={sections.map((s) => ({ id: s.id, label: s.label }))}
      quarters={quarters.map((q) => ({ id: q.id, label: ordinalQuarter(q.number) }))}
      defaultQuarterId={shown?.quarter.id ?? quarters[0].id}
    />
  );
}

async function ReportCards({ teacher }: { teacher: CurrentTeacher }) {
  const [{ rows: students }, gradeLevels, schools, sections] = await Promise.all([
    getStudentListRows(teacher),
    getGradeLevels(),
    teacher.is_master_admin ? getSchools() : Promise.resolve([]),
    getSectionOptions(teacher),
  ]);
  return (
    <>
      <ClassReportCards sections={sections.map((s) => ({ id: s.id, label: s.label }))} />
      <ReportCardPicker
        students={students}
        gradeLevels={gradeLevels}
        schools={schools}
        showSchool={teacher.is_master_admin}
      />
    </>
  );
}
