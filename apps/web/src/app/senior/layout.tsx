/*
 * Senior shell (guide §7): warm background, 24px base text, full-height
 * grid with no scrolling on primary screens.
 */
export default function SeniorLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="h-dvh overflow-hidden bg-warm text-ink text-senior-body">
      {children}
    </div>
  );
}
