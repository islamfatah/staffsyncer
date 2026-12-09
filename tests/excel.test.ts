import assert from "node:assert";
import { Grid, buildBlockWrite, readBlock, snapshot, colToNum, numToCol, rangeStart } from "../src/lib/excel-layout";

assert.equal(colToNum("A"), 1); assert.equal(colToNum("AA"), 27); assert.equal(numToCol(28), "AB");
assert.deepEqual(rangeStart("'Week 51'!B2:Q30"), { col: 2, row: 2 });

// Sheet: B2 title, names in B5..B8, dates in C4..I4 (Mon 14 dec .. Sun 20 dec)
const text = [
  ["Rooster week 51", "", "", "", "", "", "", ""],
  ["", "", "", "", "", "", "", ""],
  ["Naam", "ma 14-12", "di 15-12", "wo 16-12", "do 17-12", "vr 18-12", "za 19-12", "zo 20-12"],
  ["Sanne", "KV", "", "KL", "", "", "", ""],
  ["Mehmet", "", "N", "", "", "", "", ""],
  ["Onbekend Persoon", "S", "", "", "", "", "", ""],
  ["Totaal", "=SUM()", "", "", "", "", "", ""],
];
const formulas = text.map((r) => r.map((c) => c));
const grid = new Grid({ address: "'Week 51'!B2:I8", text, formulas });
assert.equal(grid.text(colToNum("B"), 5), "Sanne");
assert.equal(grid.text(colToNum("C"), 5), "KV");

const block = { sheet: "Week 51", nameCol: "B", firstRow: 5, lastRow: 8, days: ["C","D","E","F","G","H","I"].map((c, i) => ({ col: c, date: `2026-12-${14 + i}` })) };
const nameMap = { Sanne: "emp-sanne", Mehmet: "emp-mehmet", Totaal: "ignore" };
const roster: Record<string, string[]> = { "emp-sanne:2026-12-14": ["KL"], "emp-sanne:2026-12-18": ["KV", "S"], "emp-mehmet:2026-12-15": ["N"] };
const plan = buildBlockWrite({ grid, block, nameMap, dates: new Set(block.days.map((d) => d.date)), codesFor: (e, d) => roster[`${e}:${d}`] ?? [] })!;
console.log(plan.address, plan.unknown, plan.changed);
assert.equal(plan.address, "C5:I8");
assert.deepEqual(plan.unknown, ["Onbekend Persoon"]);
assert.equal(plan.values[0][0], "KL");      // Sanne Mon changed
assert.equal(plan.values[0][2], "");        // Sanne Wed cleared (no shift)
assert.equal(plan.values[0][4], "KV/S");    // Sanne Fri two shifts
assert.equal(plan.values[1][1], "N");       // Mehmet unchanged
assert.equal(plan.values[2][0], "S");       // unknown row untouched
assert.equal(plan.values[3][0], "=SUM()");  // ignored row keeps formula

const read = readBlock(grid, block, nameMap);
assert.deepEqual(read.find((x) => x.employeeId === "emp-sanne" && x.date === "2026-12-16")?.codes, ["KL"]);
console.log(snapshot([{ name: "Week 51", grid }]).split("\n").slice(0, 4).join("\n"));

const url = "https://contoso-my.sharepoint.com/:x:/g/personal/a_b/EabcDEF?e=123";
const id = "u!" + Buffer.from(url).toString("base64").replace(/=+$/, "").replace(/\//g, "_").replace(/\+/g, "-");
assert.ok(!id.includes("=") && !id.includes("/"));
console.log("EXCEL OK");
