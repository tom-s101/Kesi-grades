import { sessionsOn } from "@/lib/school-days";

/**
 * Everything the school's official Learner's Progress Report Card needs,
 * worked out from what's in the database. The card itself is
 * components/reports/report-card-sheets.tsx; this file only decides
 * what goes in each box.
 */

/** DepEd school IDs, by campus. A campus not listed gets a blank line to write it in. */
export const DEPED_SCHOOL_IDS: Record<string, string> = {
  agbalite: "429506",
};

/** "AGBALITE KATUTUBO EXCEL SCHOOL" */
export function officialSchoolName(schoolName: string) {
  return `${schoolName} Katutubo Excel School`.toUpperCase();
}

/**
 * School days per month, August to May, as printed on the school's
 * card. The site has no holiday calendar to count them from, so each
 * year's figures are written here; a year not listed prints blanks.
 */
export const SCHOOL_DAYS_BY_YEAR: Record<string, number[]> = {
  "2026-2027": [21, 22, 22, 21, 14, 20, 20, 23, 22, 21],
};

/** The rows of the grades table, in the card's order. */
export type CardRow = {
  label: string;
  /** Subject codes whose grade fills this row; empty = no such subject at KESI yet. */
  codes: string[];
  /** Music, Arts, PE and Health sit indented under MAPEH. */
  indent?: boolean;
  /** Counts toward the general average (MAPEH counts once, not its parts). */
  inAverage: boolean;
  /** Bible is set in a little, as on the printed card. */
  inset?: boolean;
};

export const CARD_ROWS: CardRow[] = [
  { label: "Filipino", codes: ["filipino"], inAverage: true },
  { label: "English", codes: ["english"], inAverage: true },
  { label: "Mathematics", codes: ["math"], inAverage: true },
  { label: "Science", codes: ["science"], inAverage: true },
  { label: "Araling Panlipunan (AP)", codes: ["social_studies"], inAverage: true },
  { label: "TLE", codes: [], inAverage: true },
  // KESI grades Music & Arts together and PE & Health together, so each
  // pair shares a grade; MAPEH is the average of the four.
  { label: "MAPEH", codes: ["music_arts", "pe_health"], inAverage: true },
  { label: "Music", codes: ["music_arts"], indent: true, inAverage: false },
  { label: "Arts", codes: ["music_arts"], indent: true, inAverage: false },
  { label: "PE", codes: ["pe_health"], indent: true, inAverage: false },
  { label: "Health", codes: ["pe_health"], indent: true, inAverage: false },
  { label: "Good Manners & Right Conduct", codes: [], inAverage: true },
  { label: "Bible", codes: ["bible"], inAverage: true, inset: true },
];

export type GradeRowIn = { subject_code: string; quarter_number: number; quarterly_grade: number | null };
export type AttendanceIn = { attendance_date: string; session: string; status: string };

export type CardGrades = {
  rows: { label: string; indent?: boolean; inset?: boolean; quarters: (number | null)[]; final: number | null }[];
  generalAverage: { quarters: (number | null)[]; final: number | null };
};

/**
 * Grades as DepEd report cards show them: whole numbers. A row's final
 * grade is the average of its four quarters, once all four are in; the
 * general average is the average of the subjects the student takes,
 * once every one of them has that quarter's grade.
 */
export function cardGrades(grades: GradeRowIn[]): CardGrades {
  const byCode = new Map<string, (number | null)[]>();
  for (const g of grades) {
    if (g.quarterly_grade === null || g.quarter_number < 1 || g.quarter_number > 4) continue;
    const list = byCode.get(g.subject_code) ?? [null, null, null, null];
    list[g.quarter_number - 1] = Math.round(Number(g.quarterly_grade));
    byCode.set(g.subject_code, list);
  }

  const rows = CARD_ROWS.map((row) => {
    const quarters = [0, 1, 2, 3].map((q) => {
      if (row.codes.length === 0) return null;
      const parts = row.codes.map((c) => byCode.get(c)?.[q] ?? null);
      return parts.every((p) => p !== null) ? Math.round(mean(parts as number[])) : null;
    });
    const final = quarters.every((q) => q !== null) ? Math.round(mean(quarters as number[])) : null;
    return { label: row.label, indent: row.indent, inset: row.inset, quarters, final, row };
  });

  // The subjects this student actually takes: any grade at all this year.
  const counted = rows.filter((r) => r.row.inAverage && r.quarters.some((q) => q !== null));
  const average = (pick: (r: (typeof rows)[number]) => number | null) => {
    if (counted.length === 0) return null;
    const values = counted.map(pick);
    return values.every((v) => v !== null) ? Math.round(mean(values as number[])) : null;
  };

  return {
    rows: rows.map((r) => ({ label: r.label, indent: r.indent, inset: r.inset, quarters: r.quarters, final: r.final })),
    generalAverage: {
      quarters: [0, 1, 2, 3].map((q) => average((r) => r.quarters[q])),
      final: average((r) => r.final),
    },
  };
}

export type CardAttendance = {
  months: string[];
  schoolDays: (number | null)[];
  present: (number | null)[];
  tardy: (number | null)[];
  totals: { schoolDays: number | null; present: number | null; tardy: number | null };
};

/**
 * Days present and times tardy for each month of the school year,
 * August to May. A day with a morning and an afternoon session counts
 * half for each one attended (late still counts as there); Fridays are
 * mornings only. A month with nothing recorded stays blank rather than
 * showing zero.
 */
export function cardAttendance(schoolYear: { label: string; start_date: string }, records: AttendanceIn[]): CardAttendance {
  const [startYear, startMonth] = schoolYear.start_date.split("-").map(Number);
  const monthKeys = Array.from({ length: 10 }, (_, i) => {
    const m = startMonth - 1 + i;
    return `${startYear + Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, "0")}`;
  });
  const months = monthKeys.map((k) => "JFMAMJJASOND"[Number(k.slice(5)) - 1]);

  const byDay = new Map<string, { held: number; attended: number; late: number }>();
  for (const r of records) {
    const held = sessionsOn(r.attendance_date);
    if (!held.includes(r.session as "am" | "pm")) continue;
    const day = byDay.get(r.attendance_date) ?? { held: 0, attended: 0, late: 0 };
    day.held++;
    if (r.status === "present" || r.status === "late") day.attended++;
    if (r.status === "late") day.late++;
    byDay.set(r.attendance_date, day);
  }

  const present: (number | null)[] = monthKeys.map(() => null);
  const tardy: (number | null)[] = monthKeys.map(() => null);
  for (const [date, day] of byDay) {
    const i = monthKeys.indexOf(date.slice(0, 7));
    if (i === -1) continue;
    present[i] = (present[i] ?? 0) + day.attended / day.held;
    tardy[i] = (tardy[i] ?? 0) + day.late;
  }

  const schoolDays = SCHOOL_DAYS_BY_YEAR[schoolYear.label] ?? monthKeys.map(() => null);
  const sum = (xs: (number | null)[]) =>
    xs.some((x) => x !== null) ? xs.reduce<number>((a, x) => a + (x ?? 0), 0) : null;

  return {
    months,
    schoolDays,
    present: present.map((p) => (p === null ? null : Math.round(p * 2) / 2)),
    tardy,
    totals: { schoolDays: sum(schoolDays), present: sum(present) === null ? null : Math.round(sum(present)! * 2) / 2, tardy: sum(tardy) },
  };
}

function mean(xs: number[]) {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

export const CHARACTER_TRAITS = [
  "Honesty",
  "Courtesy",
  "Helpfulness and Cooperation",
  "Resourcefulness and Creativity",
  "Consideration for Others",
  "Sportsmanship",
  "Obedience",
  "Self-Reliance",
  "Industry",
  "Cleanliness and Orderliness",
];

export const HOMEROOM_GUIDANCE: { quarter: string; items: string[] }[] = [
  {
    quarter: "1st",
    items: ["Value Oneself", "Value others", "Respect individual differences", "Gain understanding to oneself and others"],
  },
  {
    quarter: "2nd",
    items: [
      "Share the lessons learned from the school and community that can be used in daily living.",
      "Apply lessons from home, school and community to daily living with consideration to family and society.",
      "Examine the different factors in decision-making towards achieving common good.",
      "Provide proper steps toward responsible decision making.",
      "Evaluate experiences in decision making towards achieving common good.",
      "Gather information about life, professional and vocation.",
      "Strengthen the connection among knowledge, skills and roles of parents or guardians and significant adults in choosing a profession, vocation and future plans.",
    ],
  },
  {
    quarter: "3rd",
    items: [
      "Prepare using knowledge and skills toward academic success",
      "Apply effective ways of protecting oneself and others",
      "Live effective ways in resolving issues that involve oneself and others.",
      "Share skills helpful to solve problems.",
    ],
  },
  {
    quarter: "4th",
    items: [
      "Participate in school activities relevant to the needs of the community.",
      "Demonstrate academic excellence based in global needs.",
      "Live ways that respect and protect the environment.",
      "Engage oneself in meaningful programs and initiatives for the common good.",
      "Strengthen self-empowerment to respond to the needs of the community.",
      "Respond to personal and social needs that can contribute to the promotion of international standards.",
      "State steps to fulfill the goal in life.",
    ],
  },
];
