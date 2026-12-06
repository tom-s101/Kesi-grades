import ExcelJS from "exceljs";
import { PASSING_GRADE } from "@/lib/grades";
import { ordinalQuarter } from "@/lib/quarters";

/**
 * The quarter grade report: one block per subject, every student in the
 * class, laid out like the school's own "Grade Cards" sheet.
 *
 * The three middle columns are the parts of the grade *after* weighting
 * (quiz average × 12%, homework & participation × 3%, exam × 85%), so
 * they add up to the quarterly grade beside them. When a student has no
 * quiz or no homework score that quarter, that part is left blank and
 * the others are scaled up, exactly as the quarterly grade itself is
 * worked out (migration 0016).
 */

export type QuarterReportStudent = { id: string; name: string };

export type QuarterReportGrade = {
  student_id: string;
  subject_id: string;
  exam_percentage: number | null;
  quiz_average: number | null;
  homework_average: number | null;
  exam_weight: number;
  quiz_weight: number;
  homework_weight: number;
  quarterly_grade: number | null;
};

export type QuarterReportInput = {
  quarterNumber: number;
  /** For the printed footer and the file name, e.g. "Binuangan · Grade 2". */
  classLabel: string;
  subjects: { id: string; label: string }[];
  students: QuarterReportStudent[];
  grades: QuarterReportGrade[];
};

const SCHOOL_NAME = "KATUTUBO EXCEL SCHOOLS, INC.";

const COLOR = {
  title: "FF2E4057",
  subjectBar: "FFC8D8E8",
  header: "FF4A7C59",
  stripe: "FFEAF2EA",
  passText: "FF155724",
  passFill: "FFD4EDDA",
  failText: "FF721C24",
  failFill: "FFF8D7DA",
  pendingText: "FF6C757D",
  pendingFill: "FFF1F3F5",
  white: "FFFFFFFF",
} as const;

const HEIGHT = { title: 22, subject: 20, header: 34, student: 22, gap: 6 } as const;

/**
 * Room on one A4 page between 0.5" margins, in points. Whole subjects
 * go on a page together, as many as fit — four for a class of five, the
 * same as the school's sheet.
 */
const PAGE_HEIGHT = 770;

const COLUMNS = ["Name", "Quizzes /\nVocabs", "Homework /\nParticipation", "Exam", "Quarterly\nGrade", "Pass /\nFail"];

/** The names the school's sheet uses, in its order. */
const SUBJECT_LABELS: Record<string, string> = {
  bible: "Bible",
  english: "English/Grammar",
  math: "Math",
  science: "Science",
  social_studies: "Social Studies",
  filipino: "Filipino",
  pe_health: "PE and Health",
  music_arts: "Music and Arts",
};
const SUBJECT_ORDER = Object.keys(SUBJECT_LABELS);

/** A subject's label and place on the sheet, from its code. */
export function reportSubject(subject: { id: string; code: string; name: string; sort_order: number }) {
  const known = SUBJECT_ORDER.indexOf(subject.code);
  return {
    id: subject.id,
    label: SUBJECT_LABELS[subject.code] ?? subject.name,
    order: known === -1 ? SUBJECT_ORDER.length + subject.sort_order : known,
  };
}

const oneDecimal = (n: number) => Math.round(n * 10) / 10;

/** The weighted parts of one student's grade, each to one decimal. */
export function weightedParts(g: QuarterReportGrade | undefined) {
  if (!g) return { quiz: null, homework: null, exam: null };
  const used =
    (g.exam_percentage === null ? 0 : g.exam_weight) +
    (g.quiz_average === null ? 0 : g.quiz_weight) +
    (g.homework_average === null ? 0 : g.homework_weight);
  // Before the exam is in there's no grade to add up to, so the parts
  // are shown at their usual weights.
  const scale = g.exam_percentage === null || used === 0 ? 1 : 1 / used;
  const part = (score: number | null, weight: number) =>
    score === null ? null : oneDecimal(Number(score) * Number(weight) * scale);
  return {
    quiz: part(g.quiz_average, g.quiz_weight),
    homework: part(g.homework_average, g.homework_weight),
    exam: part(g.exam_percentage, g.exam_weight),
  };
}

export async function buildQuarterReport(input: QuarterReportInput): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "KESI";
  const ws = wb.addWorksheet(`Grade Cards Q${input.quarterNumber}`, {
    views: [{ showGridLines: false }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: "portrait",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.5, right: 0.5, top: 0.5, bottom: 0.5, header: 0.3, footer: 0.3 },
    },
    headerFooter: { oddFooter: `&L&8${input.classLabel}&R&8Page &P of &N` },
  });
  ws.columns = [1, 28, 14, 17, 11, 14, 11].map((width) => ({ width }));

  const gradeOf = new Map(input.grades.map((g) => [`${g.student_id}:${g.subject_id}`, g]));
  const thin = { style: "thin" } as const;
  const border = { top: thin, left: thin, bottom: thin, right: thin };
  const fill = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
  const font = (size: number, bold: boolean, argb?: string): Partial<ExcelJS.Font> => ({
    name: "Arial",
    size,
    bold,
    ...(argb ? { color: { argb } } : {}),
  });

  const blockHeight = HEIGHT.title + HEIGHT.subject + HEIGHT.header + HEIGHT.gap + HEIGHT.student * input.students.length;
  const blocksPerPage = Math.max(1, Math.floor(PAGE_HEIGHT / blockHeight));

  let r = 1;
  input.subjects.forEach((subject, index) => {
    if (index > 0 && index % blocksPerPage === 0) ws.getRow(r - 1).addPageBreak();

    // School name
    ws.mergeCells(r, 2, r, 7);
    const title = ws.getCell(r, 2);
    title.value = SCHOOL_NAME;
    title.font = font(12, true, COLOR.white);
    title.fill = fill(COLOR.title);
    title.alignment = { horizontal: "center", vertical: "middle" };
    title.border = border;
    ws.getRow(r).height = HEIGHT.title;
    r++;

    // Subject | quarter
    ws.mergeCells(r, 2, r, 4);
    ws.mergeCells(r, 5, r, 7);
    const subj = ws.getCell(r, 2);
    subj.value = `Subject: ${subject.label}`;
    subj.alignment = { horizontal: "left", vertical: "middle" };
    const quarter = ws.getCell(r, 5);
    quarter.value = ordinalQuarter(input.quarterNumber);
    quarter.alignment = { horizontal: "center", vertical: "middle" };
    for (const cell of [subj, quarter]) {
      cell.font = font(11, true);
      cell.fill = fill(COLOR.subjectBar);
      cell.border = border;
    }
    ws.getRow(r).height = HEIGHT.subject;
    r++;

    // Column headings
    COLUMNS.forEach((text, i) => {
      const cell = ws.getCell(r, i + 2);
      cell.value = text;
      cell.font = font(10, true, COLOR.white);
      cell.fill = fill(COLOR.header);
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      cell.border = border;
    });
    ws.getRow(r).height = HEIGHT.header;
    r++;

    // Students
    input.students.forEach((student, i) => {
      const g = gradeOf.get(`${student.id}:${subject.id}`);
      const parts = weightedParts(g);
      const grade = g?.quarterly_grade ?? null;
      const stripe = i % 2 === 0;

      const values = [student.name, parts.quiz, parts.homework, parts.exam, grade === null ? null : oneDecimal(Number(grade))];
      values.forEach((value, c) => {
        const cell = ws.getCell(r, c + 2);
        cell.value = value;
        cell.font = font(10, c === 0);
        cell.alignment = { horizontal: c === 0 ? "left" : "center", vertical: "middle" };
        cell.border = border;
        if (stripe) cell.fill = fill(COLOR.stripe);
      });

      const verdict = ws.getCell(r, 7);
      const [label, text, bg] =
        grade === null
          ? ["Incomplete", COLOR.pendingText, COLOR.pendingFill]
          : Number(grade) >= PASSING_GRADE
            ? ["Pass", COLOR.passText, COLOR.passFill]
            : ["Fail", COLOR.failText, COLOR.failFill];
      verdict.value = label;
      verdict.font = font(10, true, text);
      verdict.fill = fill(bg);
      verdict.alignment = { horizontal: "center", vertical: "middle" };
      verdict.border = border;

      ws.getRow(r).height = HEIGHT.student;
      r++;
    });

    ws.getRow(r).height = HEIGHT.gap;
    r++;
  });

  return Buffer.from(await wb.xlsx.writeBuffer());
}
