// The Organisation's year runs 1 April to 31 March ("FY 2026-27" = 1 Apr 2026 to 31 Mar 2027).
// Quarters: Q1 Apr-Jun, Q2 Jul-Sep, Q3 Oct-Dec, Q4 Jan-Mar. Halves: H1 Apr-Sep, H2 Oct-Mar.
// Everything works on "YYYY-MM-DD" strings, so no time zone can shift a date.

export const FY_START_MONTH = 4; // April

export type FyPeriod = "FY" | "H1" | "H2" | "Q1" | "Q2" | "Q3" | "Q4" | "YTD";

// The year in which the financial year containing `ymd` starts (e.g. 2026-11-20 -> 2026, 2027-02-10 -> 2026).
export function fyStartYear(ymd: string): number {
  const [y, m] = ymd.split("-").map(Number);
  return m >= FY_START_MONTH ? y : y - 1;
}

export function fyLabel(startYear: number): string {
  return `FY ${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
}

const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m: 1-12
const ymd = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

// Months (1-12) and years covered by each period of FY `startYear`.
const SPANS: Record<Exclude<FyPeriod, "YTD">, [number, number, number, number]> = {
  // [first month, year offset, last month, year offset]
  FY: [4, 0, 3, 1],
  H1: [4, 0, 9, 0],
  H2: [10, 0, 3, 1],
  Q1: [4, 0, 6, 0],
  Q2: [7, 0, 9, 0],
  Q3: [10, 0, 12, 0],
  Q4: [1, 1, 3, 1],
};

// Start and end dates (inclusive) of a period. "YTD" = 1 April of that year up to `today`
// (or the whole year if `today` is after it).
export function fyRange(startYear: number, period: FyPeriod, today: string): { start: string; end: string } {
  if (period === "YTD") {
    const full = fyRange(startYear, "FY", today);
    return { start: full.start, end: today < full.end ? today : full.end };
  }
  const [m1, o1, m2, o2] = SPANS[period];
  return { start: ymd(startYear + o1, m1, 1), end: ymd(startYear + o2, m2, lastDay(startYear + o2, m2)) };
}

export const PERIOD_LABELS: Record<FyPeriod, string> = {
  FY: "Full Year (Apr–Mar)",
  H1: "H1 (Apr–Sep)",
  H2: "H2 (Oct–Mar)",
  Q1: "Q1 (Apr–Jun)",
  Q2: "Q2 (Jul–Sep)",
  Q3: "Q3 (Oct–Dec)",
  Q4: "Q4 (Jan–Mar)",
  YTD: "Year to date",
};
