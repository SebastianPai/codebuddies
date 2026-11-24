"use client";

// Cifra de referidos en fila (antes una cajita con ícono por cifra, con
// colores blancos fijos que no se leían en el tema claro).
export default function ReferralMetricCard({
  icon,
  label,
  value,
  helper,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  helper?: string;
}) {
  return (
    <div>
      <p className="text-3xl font-extrabold tabular-nums">{value}</p>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-[rgb(var(--secondary-text))]">
        <span className="text-[rgb(var(--primary))]">{icon}</span>
        {label}
      </p>
      {helper ? <p className="mt-1 text-xs text-[rgb(var(--secondary-text))]">{helper}</p> : null}
    </div>
  );
}
