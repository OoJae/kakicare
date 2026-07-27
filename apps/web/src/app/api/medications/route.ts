import { SaveMedicationRequestSchema, type SaveMedicationResponse } from "@kakicare/shared";
import { NextResponse } from "next/server";
import { getDemoPersona } from "@/server/demo-persona";
import { saveMedicationWithSchedule } from "@/server/med-actions";

export const dynamic = "force-dynamic";

/** Flow B step 2: save the senior-confirmed regimen. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = SaveMedicationRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid body" }, { status: 400 });
  }

  const persona = await getDemoPersona();
  if (!persona) {
    const res: SaveMedicationResponse = { ok: false, medicationId: null, dosesCreated: 0 };
    return NextResponse.json(res);
  }

  try {
    const { medicationId, dosesCreated } = await saveMedicationWithSchedule(
      persona.senior.id,
      parsed.data,
      new Date(),
    );
    const res: SaveMedicationResponse = { ok: true, medicationId, dosesCreated };
    return NextResponse.json(res);
  } catch (err) {
    console.error("[medications] save failed", err);
    const res: SaveMedicationResponse = { ok: false, medicationId: null, dosesCreated: 0 };
    return NextResponse.json(res);
  }
}
