import { ReminderOverlay } from "@/components/senior/ReminderOverlay";
import { getDemoPersona } from "@/server/demo-persona";

/*
 * Senior shell (guide §7): warm background, 24px base text, full-height
 * grid with no scrolling on primary screens. Hosts the dose ReminderOverlay
 * (path-allowlisted inside the component — never over /senior/check).
 */
export default async function SeniorLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const persona = await getDemoPersona();
  return (
    <div className="h-dvh overflow-hidden bg-warm text-ink text-senior-body">
      {children}
      <ReminderOverlay
        lang={persona?.senior.preferredLang ?? "zh"}
        caregiverName={persona?.caregiver.name ?? "Mei Ling"}
      />
    </div>
  );
}
