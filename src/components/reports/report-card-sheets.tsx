import { Fragment } from "react";
import { Arimo, Carlito } from "next/font/google";
import { CHARACTER_TRAITS, HOMEROOM_GUIDANCE, type CardAttendance, type CardGrades } from "@/lib/report-card";
import s from "./report-card-sheets.module.css";

// Calibri and Arial, as on the printed card — sent with the page so the
// card lays out the same on a phone or a laptop without them.
const calibri = Carlito({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-card" });
const arial = Arimo({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-card-arial" });
const fonts = `${calibri.variable} ${arial.variable}`;

export type ReportCardData = {
  name: string;
  lrn: string;
  sex: string;
  age: string;
  birthday: string;
  grade: string;
  schoolYear: string;
  schoolName: string;
  schoolId: string;
  adviser: string;
  grades: CardGrades;
  attendance: CardAttendance;
};

/**
 * The school's official Learner's Progress Report Card, laid out as the
 * printed form: sheet one is the outside (back cover | front cover),
 * sheet two the inside (parent & character | homeroom guidance). Print
 * both sides, flipping on the short edge, and fold down the middle.
 *
 * Only the front cover is filled in; the comment, character, homeroom
 * and transfer sections are left for the teacher, student and parent
 * to write on, as on the paper card.
 */
export function ReportCardSheets({ card }: { card: ReportCardData }) {
  return (
    <>
      <div className={`${s.sheet} ${fonts}`}>
        <BackCover />
        <FrontCover card={card} />
      </div>
      <div className={`${s.sheet} ${fonts}`}>
        <ParentAndCharacter />
        <HomeroomGuidance />
      </div>
    </>
  );
}

const ord = (n: number) => <sup>{n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}</sup>;
const show = (v: number | null) => (v === null ? "" : String(v));

function Blank({ value = "", width, className = "" }: { value?: string; width?: string; className?: string }) {
  return (
    <span className={`${s.line} ${className}`} style={width ? { width } : { flex: 1 }}>
      {value}
    </span>
  );
}

function BackCover() {
  return (
    <section className={s.panel}>
      <p className={s.intro}>
        <span className={`${s.b} ${s.u}`}>To the Student Concerned</span>:&nbsp;&nbsp;&nbsp;&nbsp; Please write your
        comments about your performance in school for the corresponding grading period. Describe how you feel about
        your grades and comments, and what you plan to do about them.
      </p>

      <div className={`${s.commentHead} ${s.b}`}>
        <span className={s.center}>Student&rsquo;s Comments</span>
        <span className={s.center}>Signature</span>
      </div>
      {["First", "Second", "Third", "Fourth"].map((g) => (
        <div key={g} className={s.commentBlock}>
          <div className={s.commentLines}>
            <div className={s.commentFirst}>
              <span>{g} Grading</span>
              <span className={`${s.rule} ${s.fill}`} />
            </div>
            <div className={s.rule} />
            <div className={s.rule} />
            <div className={s.rule} />
          </div>
          <div className={s.signLine} />
        </div>
      ))}

      <div className={s.thickRule} />
      <div className={s.cert}>
        <p className={`${s.center} ${s.b}`} style={{ fontSize: "10.5pt" }}>
          CERTIFICATE OF TRANSFER
        </p>
        <p style={{ marginTop: "3mm" }}>
          Eligible for admission to Grade <Blank width="22mm" />
        </p>
        <div className={s.sigBlock}>
          <div className={s.rule} />
          Teacher
        </div>
        <p style={{ marginTop: "3.5mm" }}>
          Approved: <Blank width="72mm" />
        </p>
        <p style={{ marginTop: "3mm" }}>Cancellation of Eligibility to Transfer</p>
        <p style={{ display: "flex", alignItems: "flex-end", gap: "1mm" }}>
          <span style={{ whiteSpace: "nowrap" }}>Admitted in</span> <Blank width="52mm" />
          <span style={{ marginLeft: "auto" }}>Date</span> <Blank width="30mm" />
        </p>
        <div className={s.sigBlock} style={{ marginTop: "4mm" }}>
          <div className={s.rule} />
          Principal
        </div>
      </div>
    </section>
  );
}

function FrontCover({ card }: { card: ReportCardData }) {
  const { grades, attendance } = card;
  return (
    <section className={s.panel}>
      <header className={s.letterhead}>
        {/* eslint-disable-next-line @next/next/no-img-element -- printed at a fixed size, no layout shift to avoid */}
        <img src="/brand/kesi-logo-print.png" alt="KESI" />
        <div>
          <p>Republic of the Philippines</p>
          <p>Department of Education</p>
          <p>REGION IV &ndash; MIMAROPA</p>
          <p>DIVISION OF OCCIDENTAL MINDORO</p>
          <p>Mamburao</p>
        </div>
        {/* The Division seal goes here once a clear image of it is in public/brand. */}
        <span className={s.sealSpace} />
      </header>

      <p className={`${s.schoolName} ${s.arial}`}>
        School Name <strong className={s.u}>{card.schoolName}</strong>
      </p>
      <p className={s.schoolId}>
        SCHOOL ID {card.schoolId ? <span className={s.u}>{card.schoolId}</span> : <Blank width="24mm" />}
      </p>
      <p className={s.title}>LEARNER&rsquo;S PROGRESS REPORT CARD</p>

      <div className={`${s.info} ${s.arial}`}>
        <div className={s.infoRow}>
          Name <Blank value={card.name} />
        </div>
        <div className={s.infoRow} style={{ paddingLeft: "4mm" }}>
          LRN: <Blank value={card.lrn} />
        </div>
        <div className={s.infoRow}>
          Sex <Blank value={card.sex} width="16mm" />
          <span style={{ marginLeft: "auto" }}>Age</span> <Blank value={card.age} width="12mm" />
        </div>
        <div className={s.infoRow} style={{ paddingLeft: "4mm" }}>
          Birthday <Blank value={card.birthday} />
        </div>
        <div className={s.infoRow}>
          Grade{" "}
          <Blank
            value={card.grade}
            width="21mm"
            // "Kindergarten A" is longer than the card's short blank.
            className={card.grade.length > 9 ? s.small : ""}
          />
          <span style={{ marginLeft: "auto", whiteSpace: "nowrap" }}>School Year</span>{" "}
          <span className={s.u} style={{ whiteSpace: "nowrap" }}>
            {card.schoolYear}
          </span>
        </div>
        <div className={s.infoRow} style={{ paddingLeft: "4mm" }}>
          Curriculum <Blank value="K-12" />
        </div>
      </div>

      <table className={`${s.grid} ${s.grades}`}>
        <colgroup>
          <col style={{ width: "44%" }} />
          <col />
          <col />
          <col />
          <col />
          <col style={{ width: "16%" }} />
        </colgroup>
        <thead>
          <tr>
            <th rowSpan={2} style={{ fontSize: "10pt" }}>
              Subjects
            </th>
            <th colSpan={4} style={{ fontSize: "10pt" }}>
              Grading Period
            </th>
            <th rowSpan={2} style={{ fontSize: "10pt", lineHeight: 1.15 }}>
              Final
              <br />
              Grade
            </th>
          </tr>
          <tr>
            {[1, 2, 3, 4].map((n) => (
              <th key={n} className={s.num}>
                {n}
                {ord(n)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grades.rows.map((r) => (
            <tr key={r.label}>
              <td className={`${s.subject} ${r.indent ? s.indent : ""} ${r.inset ? s.inset : ""}`}>{r.label}</td>
              {r.quarters.map((q, i) => (
                <td key={i} className={s.num}>
                  {show(q)}
                </td>
              ))}
              <td className={s.num}>{show(r.final)}</td>
            </tr>
          ))}
          <tr>
            <td className={`${s.subject} ${s.average}`}>General Average</td>
            {grades.generalAverage.quarters.map((q, i) => (
              <td key={i} className={`${s.num} ${s.b}`}>
                {show(q)}
              </td>
            ))}
            <td className={`${s.num} ${s.b}`}>{show(grades.generalAverage.final)}</td>
          </tr>
        </tbody>
      </table>

      <table className={`${s.grid} ${s.attendance}`}>
        <colgroup>
          <col style={{ width: "26%" }} />
          {attendance.months.map((_, i) => (
            <col key={i} />
          ))}
          <col style={{ width: "9%" }} />
        </colgroup>
        <thead>
          <tr>
            <th />
            {attendance.months.map((m, i) => (
              <th key={i} className={s.num}>
                {m}
              </th>
            ))}
            <th className={s.num}>Total</th>
          </tr>
        </thead>
        <tbody>
          {(
            [
              ["No. of School Days", attendance.schoolDays, attendance.totals.schoolDays],
              ["No. of Days Present", attendance.present, attendance.totals.present],
              ["No. of Times Tardy", attendance.tardy, attendance.totals.tardy],
            ] as const
          ).map(([label, values, total]) => (
            <tr key={label}>
              <td style={{ whiteSpace: "nowrap" }}>{label}</td>
              {values.map((v, i) => (
                <td key={i} className={s.num}>
                  {show(v)}
                </td>
              ))}
              <td className={s.num}>{show(total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className={s.footRow}>
        <div className={s.infoRow}>
          Promotable to: <Blank />
        </div>
        <div className={s.infoRow}>
          Accomplished by: <Blank value={card.adviser} />
        </div>
      </div>
      <div className={s.adviser}>Class Adviser</div>
      <div className={s.sigBlock} style={{ marginTop: "3mm" }}>
        <div className={s.rule} />
        Teacher In-Charge
      </div>
    </section>
  );
}

function ParentAndCharacter() {
  return (
    <section className={s.panel}>
      <p className={s.b} style={{ margin: "1mm 0 0", fontSize: "9.5pt" }}>
        To the Parent or Guardian:
      </p>
      <div className={s.parentIntro}>
        <span>A.</span>
        <span>
          Please read carefully the comments concerning your son/daughter. Sign on the blank if you agree to the
          comments. I will be happy to read your own comments about him/her.
        </span>
      </div>

      <div className={s.commentHead} style={{ marginTop: "2.4mm" }}>
        <span />
        <span className={s.center}>Signature</span>
      </div>
      {["First", "Second", "Third", "Fourth"].map((g) => (
        <div key={g} className={s.commentBlock} style={{ marginBottom: "3mm" }}>
          <div className={s.commentLines} style={{ gap: "2.6mm" }}>
            <div className={s.commentFirst}>
              <span style={{ width: "26mm" }}>{g} Grading</span>
              <span className={`${s.rule} ${s.fill}`} />
            </div>
            <div className={s.rule} />
            {g !== "Fourth" && <div className={s.rule} />}
          </div>
          <div className={s.signLine} />
        </div>
      ))}

      <p className={`${s.center} ${s.b}`} style={{ margin: "1.2mm 0 0", fontSize: "10pt" }}>
        Character Building Activities
      </p>
      <table className={`${s.grid} ${s.traits}`}>
        <colgroup>
          <col style={{ width: "55%" }} />
          <col />
          <col />
          <col />
          <col />
        </colgroup>
        <thead>
          <tr>
            <th className={s.b}>Traits</th>
            {[1, 2, 3, 4].map((n) => (
              <th key={n} className={s.num}>
                {n}
                {ord(n)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {CHARACTER_TRAITS.map((t, i) => (
            <tr key={t}>
              <td>
                <span className={s.traitNo}>{i + 1}.</span>
                {t}
              </td>
              <td />
              <td />
              <td />
              <td />
            </tr>
          ))}
        </tbody>
      </table>

      <p className={`${s.center} ${s.b}`} style={{ margin: "2.6mm 0 0", fontSize: "10pt" }}>
        Guidelines for Rating
      </p>
      <div className={s.ratingGuide}>
        <span className={s.b}>A</span>
        <span>Very Good</span>
        <span className={s.b}>C</span>
        <span>Fair</span>
        <span className={s.b}>B</span>
        <span>Good</span>
        <span className={s.b}>D</span>
        <span>Poor</span>
      </div>
    </section>
  );
}

function HomeroomGuidance() {
  return (
    <section className={s.panel}>
      <p className={s.toTeacher}>
        <span className={s.b}>To the Teacher:</span> Please rate the student on each of the following learner&rsquo;s
        development using the suggested scale.
      </p>
      <p className={`${s.hgTitle} ${s.arial}`}>HOMEROOM GUIDANCE LEARNER&rsquo;S DEVELOPMENT ASSESSMENT</p>
      <table className={`${s.grid} ${s.homeroom} ${s.arial}`}>
        <colgroup>
          <col style={{ width: "65%" }} />
          <col style={{ width: "9%" }} />
          <col />
          <col />
          <col />
          <col />
        </colgroup>
        <thead>
          <tr>
            <th />
            {[4, 3, 2, 1, 0].map((n) => (
              <th key={n} className={s.num} style={{ fontSize: "9pt" }}>
                {n}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className={s.blankRow}>
            <td />
            <td />
            <td />
            <td />
            <td />
            <td />
          </tr>
          {HOMEROOM_GUIDANCE.map((q, qi) => (
            <Fragment key={q.quarter}>
              <tr>
                <td className={s.quarter}>
                  {qi + 1}
                  <sup>{qi === 3 ? "TH" : q.quarter.slice(1)}</sup> Quarter
                </td>
                <td />
                <td />
                <td />
                <td />
                <td />
              </tr>
              {q.items.map((item) => (
                <tr key={item}>
                  <td>{item}</td>
                  <td />
                  <td />
                  <td />
                  <td />
                  <td />
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
      <p className={s.arial} style={{ margin: "0.4mm 0 0", fontSize: "8.8pt" }}>
        Scale:
      </p>
      <div className={`${s.scale} ${s.arial}`}>
        <span>0 - No chance to Observe</span>
        <span>3 &ndash; Sufficiently Developed</span>
        <span>1 - Needs Improvement</span>
        <span>4 &ndash; Developed and Commendable</span>
        <span>2 - Developing</span>
        <span />
      </div>
    </section>
  );
}
