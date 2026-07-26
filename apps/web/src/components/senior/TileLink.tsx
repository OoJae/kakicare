import Link from "next/link";

export function TileLink({
  href,
  emoji,
  labelZh,
  labelEn,
}: {
  href: string;
  emoji: string;
  labelZh: string;
  labelEn: string;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-touch flex-col items-center justify-center gap-1 rounded-2xl border-2 border-ink/10 bg-white py-5 shadow-sm active:scale-95"
    >
      <span aria-hidden className="text-4xl">
        {emoji}
      </span>
      <span className="text-senior-body font-semibold leading-tight">{labelZh}</span>
      <span className="text-lg text-ink/70">{labelEn}</span>
    </Link>
  );
}
