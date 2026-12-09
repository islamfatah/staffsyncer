import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { UsedRange } from "./microsoft";

// ---------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------
export interface ExcelBlock {
  sheet: string; // sheet name
  nameCol: string; // e.g. "A"
  firstRow: number;
  lastRow: number;
  days: { col: string; date: string }[]; // which column is which date
}

export interface ExcelLayout {
  summary: string;
  blocks: ExcelBlock[];
  names: { excelName: string; employeeId: string | null; confidence: "zeker" | "twijfel" | "onbekend" }[];
  codes: { code: string; shiftTypeId: string | null }[];
  questions: { id: string; question: string; options: string[] }[];
}

export type NameMap = Record<string, string>; // excel name → employee id | "ignore"

// ---------------------------------------------------------------------
// A1 helpers
// ---------------------------------------------------------------------
export function colToNum(col: string): number {
  let n = 0;
  for (const ch of col.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n;
}
export function numToCol(n: number): string {
  let s = "";
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}
/** "'Week 51'!B2:Q30" → { col: 2, row: 2 } (top-left) */
export function rangeStart(address: string) {
  const ref = address.includes("!") ? address.slice(address.lastIndexOf("!") + 1) : address;
  const m = /^\$?([A-Z]+)\$?(\d+)/i.exec(ref);
  return m ? { col: colToNum(m[1]), row: Number(m[2]) } : { col: 1, row: 1 };
}

export class Grid {
  constructor(public range: UsedRange) {}
  private get start() {
    return rangeStart(this.range.address);
  }
  text(col: number, row: number): string {
    const r = row - this.start.row;
    const c = col - this.start.col;
    return String(this.range.text?.[r]?.[c] ?? "").trim();
  }
  formula(col: number, row: number): string | number | boolean | null {
    const r = row - this.start.row;
    const c = col - this.start.col;
    const v = this.range.formulas?.[r]?.[c];
    return v === undefined ? "" : v;
  }
  rows() {
    return this.range.text?.length ?? 0;
  }
  cols() {
    return this.range.text?.[0]?.length ?? 0;
  }
  firstRow() {
    return this.start.row;
  }
  firstCol() {
    return this.start.col;
  }
}

export const normName = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

// ---------------------------------------------------------------------
// Snapshot for the AI: only non-empty cells, compact
// ---------------------------------------------------------------------
export function snapshot(sheets: { name: string; grid: Grid }[], maxRows = 70, maxCols = 40): string {
  const out: string[] = [];
  for (const { name, grid } of sheets) {
    out.push(`### Tabblad "${name}" (gebruikt bereik ${grid.range.address.split("!").pop()})`);
    const r0 = grid.firstRow();
    const c0 = grid.firstCol();
    for (let r = 0; r < Math.min(grid.rows(), maxRows); r++) {
      const cells: string[] = [];
      for (let c = 0; c < Math.min(grid.cols(), maxCols); c++) {
        const t = grid.text(c0 + c, r0 + r);
        if (t) cells.push(`${numToCol(c0 + c)}=${t.slice(0, 28)}`);
      }
      if (cells.length) out.push(`R${r0 + r}: ${cells.join(" | ")}`);
    }
  }
  return out.join("\n").slice(0, 24000);
}

// ---------------------------------------------------------------------
// AI analysis
// ---------------------------------------------------------------------
const TOOL: Anthropic.Tool = {
  name: "report_layout",
  description: "Beschrijf hoe het rooster in het Excel-bestand is opgebouwd en stel vragen over wat onduidelijk is.",
  input_schema: {
    type: "object",
    properties: {
      summary: { type: "string", description: "1-3 zinnen in het Nederlands: wat je ziet." },
      blocks: {
        type: "array",
        description: "Elk roosterblok: een tabel met namen in één kolom en dagen in kolommen.",
        items: {
          type: "object",
          properties: {
            sheet: { type: "string" },
            name_col: { type: "string", description: "Kolomletter met de namen, bijv. A" },
            first_row: { type: "integer", description: "Eerste rij met een naam" },
            last_row: { type: "integer", description: "Laatste rij met een naam" },
            days: {
              type: "array",
              items: { type: "object", properties: { col: { type: "string" }, date: { type: "string", description: "YYYY-MM-DD" } }, required: ["col", "date"] },
            },
          },
          required: ["sheet", "name_col", "first_row", "last_row", "days"],
        },
      },
      names: {
        type: "array",
        items: {
          type: "object",
          properties: {
            excel_name: { type: "string" },
            employee_id: { type: "string", description: "id uit de StaffSyncer-lijst, of leeg als je het niet zeker weet of de persoon er niet in staat" },
            confidence: { type: "string", enum: ["zeker", "twijfel", "onbekend"] },
          },
          required: ["excel_name", "employee_id", "confidence"],
        },
      },
      codes: {
        type: "array",
        description: "Alle dienstcodes die je in de roostercellen ziet.",
        items: { type: "object", properties: { code: { type: "string" }, shift_type_id: { type: "string", description: "id van de StaffSyncer-dienst, of leeg als onbekend" } }, required: ["code", "shift_type_id"] },
      },
      questions: {
        type: "array",
        description: "Vragen aan de beheerder over alles wat je niet zeker weet. Leeg als alles duidelijk is.",
        items: { type: "object", properties: { id: { type: "string" }, question: { type: "string" }, options: { type: "array", items: { type: "string" } } }, required: ["id", "question"] },
      },
    },
    required: ["summary", "blocks", "names", "codes", "questions"],
  },
};

export async function analyzeLayout(opts: {
  snapshot: string;
  today: string;
  employees: { id: string; name: string }[];
  shifts: { id: string; name: string; code: string | null }[];
  answers: { question: string; answer: string }[];
  nameMap: NameMap;
}): Promise<ExcelLayout> {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY ontbreekt: de AI kan het bestand niet lezen.");
  const client = new Anthropic();
  const known = Object.entries(opts.nameMap)
    .map(([k, v]) => `- "${k}" → ${v === "ignore" ? "negeren" : v}`)
    .join("\n");
  const prompt = `Je helpt StaffSyncer (roostersoftware) om een bestaand Excel-rooster van een tankstation te begrijpen, zodat StaffSyncer daar later automatisch diensten in kan zetten.

Vandaag is ${opts.today}. Datums schrijf je als YYYY-MM-DD. Staan er alleen weekdagen zonder datum, leid de datum dan af uit een weeknummer, tabbladnaam of titel. Lukt dat niet zeker, stel dan een vraag.

Medewerkers in StaffSyncer (id: naam):
${opts.employees.map((e) => `${e.id}: ${e.name}`).join("\n") || "(nog geen)"}

Diensten in StaffSyncer (id: naam, Excel-code):
${opts.shifts.map((s) => `${s.id}: ${s.name}, code ${s.code ?? "(geen)"}`).join("\n")}

Al bekende koppelingen van Excel-namen (niet opnieuw naar vragen):
${known || "(geen)"}

Eerdere antwoorden van de beheerder:
${opts.answers.map((a) => `- ${a.question} → ${a.answer}`).join("\n") || "(geen)"}

Regels:
- Koppel een Excel-naam alleen met "zeker" als het duidelijk dezelfde persoon is (bijv. "Sanne" = "Sanne de Vries"). Twijfel je, gebruik "twijfel" en stel geen aparte vraag: de beheerder ziet de lijst.
- Namen die niet in StaffSyncer staan: employee_id leeg, confidence "onbekend".
- Stel alleen vragen over dingen die je echt niet kunt afleiden (onbekende codes, welke week/jaar, welk blok het echte rooster is). Kort en concreet, in het Nederlands, met antwoordopties als dat kan.
- Neem lege rijen tussen namen mee in het bereik als het één tabel is.

Inhoud van het Excel-bestand:
${opts.snapshot}`;

  const res = await client.messages.create({
    model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
    max_tokens: 4000,
    tools: [TOOL],
    tool_choice: { type: "tool", name: "report_layout" },
    messages: [{ role: "user", content: prompt }],
  });
  const use = res.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
  if (!use) throw new Error("De AI gaf geen antwoord. Probeer het opnieuw.");
  const raw = use.input as {
    summary: string;
    blocks: { sheet: string; name_col: string; first_row: number; last_row: number; days: { col: string; date: string }[] }[];
    names: { excel_name: string; employee_id: string; confidence: "zeker" | "twijfel" | "onbekend" }[];
    codes: { code: string; shift_type_id: string }[];
    questions: { id: string; question: string; options?: string[] }[];
  };
  const empIds = new Set(opts.employees.map((e) => e.id));
  const shiftIds = new Set(opts.shifts.map((s) => s.id));
  const isDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);
  return {
    summary: raw.summary ?? "",
    blocks: (raw.blocks ?? [])
      .filter((b) => b.sheet && /^[A-Z]+$/i.test(b.name_col) && b.first_row > 0 && b.last_row >= b.first_row)
      .map((b) => ({
        sheet: b.sheet,
        nameCol: b.name_col.toUpperCase(),
        firstRow: b.first_row,
        lastRow: Math.min(b.last_row, b.first_row + 300),
        days: (b.days ?? []).filter((d) => /^[A-Z]+$/i.test(d.col) && isDate(d.date)).map((d) => ({ col: d.col.toUpperCase(), date: d.date })),
      }))
      .filter((b) => b.days.length > 0),
    names: (raw.names ?? []).map((n) => ({
      excelName: n.excel_name,
      employeeId: n.employee_id && empIds.has(n.employee_id) ? n.employee_id : null,
      confidence: n.confidence ?? "onbekend",
    })),
    codes: (raw.codes ?? []).map((c) => ({ code: c.code, shiftTypeId: c.shift_type_id && shiftIds.has(c.shift_type_id) ? c.shift_type_id : null })),
    questions: (raw.questions ?? []).map((q, i) => ({ id: q.id || `q${i}`, question: q.question, options: q.options ?? [] })),
  };
}

// ---------------------------------------------------------------------
// Writing: build the new cell values for one block
// ---------------------------------------------------------------------
export function buildBlockWrite(opts: {
  grid: Grid;
  block: ExcelBlock;
  nameMap: NameMap;
  dates: Set<string>; // only these dates are written
  codesFor: (employeeId: string, date: string) => string[];
}) {
  const { grid, block, nameMap } = opts;
  const days = block.days.filter((d) => opts.dates.has(d.date));
  if (!days.length) return null;
  const cols = days.map((d) => colToNum(d.col));
  const c1 = Math.min(...cols);
  const c2 = Math.max(...cols);
  const nameCol = colToNum(block.nameCol);
  const lookup = new Map(Object.entries(nameMap).map(([k, v]) => [normName(k), v]));
  const unknown: string[] = [];
  const values: (string | number | boolean | null)[][] = [];
  let changed = 0;
  for (let r = block.firstRow; r <= block.lastRow; r++) {
    const name = grid.text(nameCol, r);
    const target = name ? lookup.get(normName(name)) : undefined;
    if (name && target === undefined) unknown.push(name);
    const row: (string | number | boolean | null)[] = [];
    for (let c = c1; c <= c2; c++) {
      const original = grid.formula(c, r);
      const day = days.find((d) => colToNum(d.col) === c);
      if (!day || !target || target === "ignore") {
        row.push(original);
        continue;
      }
      const next = opts.codesFor(target, day.date).join("/");
      if (String(original ?? "") !== next) changed++;
      row.push(next);
    }
    values.push(row);
  }
  return { address: `${numToCol(c1)}${block.firstRow}:${numToCol(c2)}${block.lastRow}`, values, unknown, changed };
}

// ---------------------------------------------------------------------
// Reading: which codes stand where (for importing the roster)
// ---------------------------------------------------------------------
export function readBlock(grid: Grid, block: ExcelBlock, nameMap: NameMap) {
  const lookup = new Map(Object.entries(nameMap).map(([k, v]) => [normName(k), v]));
  const out: { employeeId: string; date: string; codes: string[] }[] = [];
  for (let r = block.firstRow; r <= block.lastRow; r++) {
    const target = lookup.get(normName(grid.text(colToNum(block.nameCol), r)));
    if (!target || target === "ignore") continue;
    for (const d of block.days) {
      const t = grid.text(colToNum(d.col), r);
      if (!t) continue;
      out.push({ employeeId: target, date: d.date, codes: t.split(/[\/,+\s]+/).map((x) => x.trim().toUpperCase()).filter(Boolean) });
    }
  }
  return out;
}
