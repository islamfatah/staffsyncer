"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/session";
import { accessTokenFor, listSheets, resolveShareLink, usedRange } from "@/lib/microsoft";
import { Grid, analyzeLayout, colToNum, normName, readBlock, snapshot, type ExcelLayout, type NameMap } from "@/lib/excel-layout";
import { syncExcel } from "@/lib/excel-sync";
import { addDays, isISODate, todayISO, weekStartOf } from "@/lib/dates";
import { AVATAR_COLORS } from "@/lib/types";

type Result<T = object> = { error?: string } & Partial<T>;

export async function linkFile(shareUrl: string): Promise<Result<{ name: string }>> {
  const { supabase, location } = await requireAdmin();
  if (!/^https:\/\//.test(shareUrl.trim())) return { error: "Plak de volledige link (begint met https://)." };
  try {
    const token = await accessTokenFor(supabase, location.id);
    const item = await resolveShareLink(token, shareUrl);
    if (!/\.xls[xm]$/i.test(item.name)) return { error: `"${item.name}" is geen Excel-bestand (.xlsx).` };
    await supabase
      .from("excel_settings")
      .update({ drive_id: item.parentReference.driveId, item_id: item.id, file_name: item.name, web_url: item.webUrl, layout: null, confirmed: false, last_sync_status: null, updated_at: new Date().toISOString() })
      .eq("location_id", location.id);
    revalidatePath("/excel");
    return { name: item.name };
  } catch (e) {
    return { error: `Kon het bestand niet openen: ${e instanceof Error ? e.message : "onbekende fout"}. Heeft dit Microsoft-account toegang tot het bestand?` };
  }
}

export async function analyzeFile(newAnswers: { question: string; answer: string }[]): Promise<Result<{ layout: ExcelLayout }>> {
  const { supabase, location } = await requireAdmin();
  const { data: s } = await supabase.from("excel_settings").select("*").eq("location_id", location.id).maybeSingle();
  if (!s?.item_id) return { error: "Koppel eerst een bestand." };
  try {
    const token = await accessTokenFor(supabase, location.id);
    const sheets = (await listSheets(token, s.drive_id, s.item_id)).slice(0, 8);
    const grids = await Promise.all(sheets.map(async (sh) => ({ name: sh.name, grid: new Grid(await usedRange(token, s.drive_id, s.item_id, sh.id)) })));
    const [{ data: emps }, { data: shifts }] = await Promise.all([
      supabase.from("employees").select("id, full_name").eq("location_id", location.id),
      supabase.from("shift_types").select("id, name, code").eq("location_id", location.id),
    ]);
    const answers = [...((s.answers ?? []) as { question: string; answer: string }[]), ...newAnswers.filter((a) => a.answer.trim())].slice(-30);
    const layout = await analyzeLayout({
      snapshot: snapshot(grids),
      today: todayISO(location.timezone),
      employees: (emps ?? []).map((e) => ({ id: e.id, name: e.full_name })),
      shifts: (shifts ?? []) as { id: string; name: string; code: string | null }[],
      answers,
      nameMap: (s.name_map ?? {}) as NameMap,
    });
    // make sure every value in the name columns is in the list (also rows like "Totaal"), so nothing is skipped silently
    const listed = new Set(layout.names.map((n) => normName(n.excelName)));
    for (const b of layout.blocks) {
      const g = grids.find((x) => x.name === b.sheet)?.grid;
      if (!g) continue;
      for (let r = b.firstRow; r <= b.lastRow; r++) {
        const t = g.text(colToNum(b.nameCol), r);
        if (t && !listed.has(normName(t))) {
          listed.add(normName(t));
          layout.names.push({ excelName: t, employeeId: null, confidence: "onbekend" });
        }
      }
    }
    await supabase.from("excel_settings").update({ layout, answers, confirmed: false, updated_at: new Date().toISOString() }).eq("location_id", location.id);
    revalidatePath("/excel");
    return { layout };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "De AI kon het bestand niet lezen." };
  }
}

/** Saves the checked mapping: names (existing / new / ignore) and codes. */
export async function confirmMapping(input: { names: Record<string, string>; codes: Record<string, string> }): Promise<Result<{ added: number }>> {
  const { supabase, location } = await requireAdmin();
  const { data: s } = await supabase.from("excel_settings").select("name_map, layout").eq("location_id", location.id).maybeSingle();
  if (!s?.layout) return { error: "Laat de AI het bestand eerst lezen." };
  const nameMap: NameMap = { ...((s.name_map ?? {}) as NameMap) };
  let added = 0;
  const { count } = await supabase.from("employees").select("id", { count: "exact", head: true }).eq("location_id", location.id);
  for (const [excelName, choice] of Object.entries(input.names)) {
    if (!choice) continue;
    if (choice === "new") {
      const { data, error } = await supabase
        .from("employees")
        .insert({ location_id: location.id, full_name: excelName.trim(), level: "junior", contract: "flex", color: AVATAR_COLORS[((count ?? 0) + added) % AVATAR_COLORS.length] })
        .select("id")
        .single();
      if (error) return { error: error.message };
      nameMap[excelName] = data.id;
      added++;
    } else nameMap[excelName] = choice;
  }
  // codes: set the Excel code on the chosen shift
  for (const [code, shiftId] of Object.entries(input.codes)) {
    if (!shiftId) continue;
    await supabase.from("shift_types").update({ code: code.toUpperCase().slice(0, 6) }).eq("id", shiftId).eq("location_id", location.id);
  }
  await supabase.from("excel_settings").update({ name_map: nameMap, confirmed: true, updated_at: new Date().toISOString() }).eq("location_id", location.id);
  revalidatePath("/excel");
  revalidatePath("/medewerkers");
  revalidatePath("/bezetting");
  return { added };
}

export async function syncNow(week: string) {
  const { supabase, location } = await requireAdmin();
  const start = weekStartOf(isISODate(week) ? week : todayISO(location.timezone));
  const r = await syncExcel(supabase, location.id, Array.from({ length: 7 }, (_, i) => addDays(start, i)));
  revalidatePath("/excel");
  return r;
}

/** Takes the roster that is already in Excel over into StaffSyncer (not published yet). */
export async function importFromExcel(): Promise<Result<{ added: number; skipped: number }>> {
  const { supabase, location } = await requireAdmin();
  const { data: s } = await supabase.from("excel_settings").select("*").eq("location_id", location.id).maybeSingle();
  const layout = s?.layout as ExcelLayout | null;
  if (!s?.item_id || !layout || !s.confirmed) return { error: "Koppel en controleer het bestand eerst." };
  try {
    const token = await accessTokenFor(supabase, location.id);
    const sheets = await listSheets(token, s.drive_id, s.item_id);
    const { data: shifts } = await supabase.from("shift_types").select("id, code").eq("location_id", location.id);
    const byCode = new Map((shifts ?? []).filter((x) => x.code).map((x) => [String(x.code).toUpperCase(), x.id]));
    const rows: { location_id: string; date: string; shift_type_id: string; employee_id: string; source: string; published: boolean }[] = [];
    let skipped = 0;
    for (const block of layout.blocks) {
      const sheet = sheets.find((x) => x.name === block.sheet);
      if (!sheet) continue;
      const grid = new Grid(await usedRange(token, s.drive_id, s.item_id, sheet.id));
      for (const cell of readBlock(grid, block, (s.name_map ?? {}) as NameMap)) {
        for (const code of cell.codes) {
          const shiftId = byCode.get(code);
          if (!shiftId) {
            skipped++;
            continue;
          }
          rows.push({ location_id: location.id, date: cell.date, shift_type_id: shiftId, employee_id: cell.employeeId, source: "manual", published: false });
        }
      }
    }
    if (rows.length) {
      const { error } = await supabase.from("assignments").upsert(rows, { onConflict: "date,shift_type_id,employee_id", ignoreDuplicates: true });
      if (error) return { error: error.message };
    }
    revalidatePath("/rooster");
    return { added: rows.length, skipped };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Overnemen mislukt" };
  }
}

export async function setAutoSync(on: boolean) {
  const { supabase, location } = await requireAdmin();
  await supabase.from("excel_settings").update({ auto_sync: on }).eq("location_id", location.id);
  revalidatePath("/excel");
}

export async function disconnect() {
  const { supabase, location } = await requireAdmin();
  await supabase.from("excel_settings").delete().eq("location_id", location.id);
  revalidatePath("/excel");
}
