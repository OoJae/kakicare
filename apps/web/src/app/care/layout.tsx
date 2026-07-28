import { CareCallDock } from "@/components/call/CareCallDock";
import { getDemoPersona } from "@/server/demo-persona";

/*
 * Caregiver shell: information-dense, professional — the deliberate visual
 * contrast with /senior is itself part of the human-centered design story.
 * The call dock lives in the header (guide §7: "Call Ah Gong" on the
 * dashboard); its modal overlays without unmounting the live AlertFeed.
 */
export default async function CareLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const persona = await getDemoPersona();
  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
        <h1 className="text-lg font-semibold">
          KakiCare <span className="text-slate-400">·</span> Care Dashboard
        </h1>
        <CareCallDock
          seniorName={persona?.senior.name ?? "Ah Gong"}
          caregiverName={persona?.caregiver.name ?? "Mei Ling"}
        />
      </header>
      <main className="mx-auto max-w-5xl px-6 py-6">{children}</main>
    </div>
  );
}
