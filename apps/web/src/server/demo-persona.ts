import { prisma, type Caregiver, type Senior } from "@kakicare/db";

export interface DemoPersona {
  senior: Senior;
  caregiver: Caregiver;
}

/** Single-persona demo resolver. Returns null when Postgres is unreachable. */
export async function getDemoPersona(): Promise<DemoPersona | null> {
  try {
    const senior = await prisma.senior.findFirst({
      include: { caregivers: true },
    });
    const caregiver = senior?.caregivers[0];
    if (!senior || !caregiver) return null;
    return { senior, caregiver };
  } catch {
    return null;
  }
}
