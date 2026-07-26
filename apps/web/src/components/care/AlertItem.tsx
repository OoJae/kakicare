import type { Alert } from "@kakicare/db";

const SEVERITY_STYLES: Record<Alert["severity"], string> = {
  urgent: "bg-red-100 text-red-800",
  warning: "bg-amber-100 text-amber-800",
  info: "bg-slate-100 text-slate-700",
};

const TYPE_ICONS: Record<Alert["type"], string> = {
  scam: "🛡️",
  missed_dose: "💊",
  mood: "💛",
  checkin: "👋",
};

export function AlertItem({ alert }: { alert: Alert }) {
  return (
    <li
      className={`rounded-lg border border-slate-200 bg-white p-3 ${alert.read ? "opacity-70" : "ring-2 ring-red-300"}`}
    >
      <div className="flex items-center gap-2">
        <span aria-hidden>{TYPE_ICONS[alert.type]}</span>
        <span className="font-medium">{alert.title}</span>
        <span
          className={`ml-auto rounded-full px-2 py-0.5 text-xs font-semibold ${SEVERITY_STYLES[alert.severity]}`}
        >
          {alert.severity}
        </span>
      </div>
      <p className="mt-1 text-sm text-slate-600">{alert.body}</p>
      <p className="mt-1 text-xs text-slate-400">
        {alert.createdAt.toLocaleString("en-SG", {
          weekday: "short",
          hour: "numeric",
          minute: "2-digit",
        })}
        {alert.read ? " · read" : " · NEW"}
      </p>
    </li>
  );
}
