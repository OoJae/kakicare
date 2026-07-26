/*
 * Caregiver shell: information-dense, professional — the deliberate visual
 * contrast with /senior is itself part of the human-centered design story.
 */
export default function CareLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <h1 className="text-lg font-semibold">
          KakiCare <span className="text-slate-400">·</span> Care Dashboard
        </h1>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-6">{children}</main>
    </div>
  );
}
