import { AddMedicineFlow } from "@/components/senior/AddMedicineFlow";
import { getDemoPersona } from "@/server/demo-persona";

export const dynamic = "force-dynamic";

export default async function AddMedicinePage() {
  const persona = await getDemoPersona();
  return <AddMedicineFlow lang={persona?.senior.preferredLang ?? "zh"} />;
}
