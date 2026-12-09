import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DAY_SHORT, shortDate, weekdayIndex } from "./dates";
import { accessTokenFor, listSheets, usedRange, writeRange } from "./microsoft";
import { Grid, buildBlockWrite, type ExcelLayout, type NameMap } from "./excel-layout";

export interface SyncResult {
  ok: boolean;
  written: number; // cells changed
  issues: string[];
}

/** Writes the published roster for the given dates into the linked OneDrive workbook. Never throws. */
export async function syncExcel(supabase: SupabaseClient, locationId: string, dates: string[]): Promise<SyncResult> {
  const issues: string[] = [];
  try {
    const { data: s } = await supabase.from("excel_settings").select("*").eq("location_id", locationId).maybeSingle();
    if (!s?.item_id || !s.drive_id) return { ok: false, written: 0, issues: ["Er is nog geen Excel-bestand gekoppeld."] };
    const layout = s.layout as ExcelLayout | null;
    if (!layout || !s.confirmed) return { ok: false, written: 0, issues: ["Controleer eerst wat de AI van het Excel-bestand begrepen heeft (Excel-pagina)."] };
    const nameMap = (s.name_map ?? {}) as NameMap;
    const wanted = new Set(dates);

    // roster data
    const [{ data: shifts }, { data: assignments }] = await Promise.all([
      supabase.from("shift_types").select("id, name, code").eq("location_id", locationId),
      supabase.from("assignments").select("date, shift_type_id, employee_id").eq("location_id", locationId).eq("published", true).in("date", dates),
    ]);
    const shiftById = new Map((shifts ?? []).map((x) => [x.id, x as { id: string; name: string; code: string | null }]));
    const noCode = new Set<string>();
    const codesFor = (employeeId: string, date: string) =>
      (assignments ?? [])
        .filter((a) => a.employee_id === employeeId && a.date === date)
        .map((a) => {
          const sh = shiftById.get(a.shift_type_id);
          if (!sh?.code) {
            if (sh) noCode.add(sh.name);
            return null;
          }
          return sh.code;
        })
        .filter((c): c is string => !!c);

    const token = await accessTokenFor(supabase, locationId);
    const sheets = await listSheets(token, s.drive_id, s.item_id);
    const grids = new Map<string, Grid>();
    let written = 0;
    const covered = new Set<string>();

    for (const block of layout.blocks) {
      if (!block.days.some((d) => wanted.has(d.date))) continue;
      const sheet = sheets.find((x) => x.name === block.sheet);
      if (!sheet) {
        issues.push(`Tabblad "${block.sheet}" bestaat niet meer. Laat de AI het bestand opnieuw lezen.`);
        continue;
      }
      if (!grids.has(sheet.id)) grids.set(sheet.id, new Grid(await usedRange(token, s.drive_id, s.item_id, sheet.id)));
      const plan = buildBlockWrite({ grid: grids.get(sheet.id)!, block, nameMap, dates: wanted, codesFor });
      if (!plan) continue;
      if (plan.unknown.length) {
        issues.push(`Onbekende naam in "${block.sheet}": ${[...new Set(plan.unknown)].join(", ")}. Koppel ze op de Excel-pagina, dan vul ik dit blok in.`);
        continue;
      }
      block.days.forEach((d) => wanted.has(d.date) && covered.add(d.date));
      if (plan.changed > 0) {
        await writeRange(token, s.drive_id, s.item_id, sheet.id, plan.address, plan.values);
        written += plan.changed;
      }
    }

    const missing = dates.filter((d) => !covered.has(d));
    if (missing.length && missing.length === dates.length && !issues.length) {
      issues.push(`Deze dagen staan nog niet in het Excel-bestand (${DAY_SHORT[weekdayIndex(missing[0])].toLowerCase()} ${shortDate(missing[0])} t/m ${shortDate(missing[missing.length - 1])}). Zet de nieuwe week in Excel en laat de AI het bestand opnieuw lezen.`);
    } else if (missing.length && !issues.length) {
      issues.push(`Niet in het bestand gevonden: ${missing.map((d) => shortDate(d)).join(", ")}.`);
    }
    if (noCode.size) issues.push(`Deze diensten hebben nog geen Excel-code en zijn overgeslagen: ${[...noCode].join(", ")}. Vul de code in bij Diensten & bezetting.`);

    const status = issues.length ? issues.join(" ") : `Bijgewerkt: ${written} cel(len) aangepast.`;
    await supabase.from("excel_settings").update({ last_sync_at: new Date().toISOString(), last_sync_status: status }).eq("location_id", locationId);
    return { ok: issues.length === 0, written, issues };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "onbekende fout";
    await supabase.from("excel_settings").update({ last_sync_at: new Date().toISOString(), last_sync_status: `Fout: ${msg}` }).eq("location_id", locationId);
    return { ok: false, written: 0, issues: [`Excel bijwerken lukte niet: ${msg}`] };
  }
}
