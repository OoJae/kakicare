import { CallOverlaySenior } from "@/components/call/CallOverlaySenior";
import { AssetWarm } from "@/components/senior/AssetWarm";
import { CheckinOverlay } from "@/components/senior/CheckinOverlay";
import { ReminderOverlay } from "@/components/senior/ReminderOverlay";
import { getDemoPersona } from "@/server/demo-persona";

/*
 * Senior shell (guide §7): warm background, 24px base text, full-height
 * grid with no scrolling on primary screens. Overlay stack: call (z-50,
 * everywhere — human outranks machine) > dose reminder (z-40, allowlisted)
 * > check-in (z-30, allowlisted).
 */
export default async function SeniorLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const persona = await getDemoPersona();
  const lang = persona?.senior.preferredLang ?? "zh";
  const caregiverName = persona?.caregiver.name ?? "Mei Ling";
  return (
    <div className="h-dvh overflow-hidden bg-warm text-ink text-senior-body">
      {children}
      <AssetWarm />
      <ReminderOverlay lang={lang} caregiverName={caregiverName} />
      <CheckinOverlay lang={lang} />
      <CallOverlaySenior lang={lang} caregiverName={caregiverName} />
    </div>
  );
}
