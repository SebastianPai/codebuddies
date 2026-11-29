"use client";

// Medidor de registros del panel admin: cuántas cuentas nuevas y de dónde
// vienen. Sirve para comparar antes y después de un cambio del sitio (por
// ejemplo, abrir la lectura de todas las lecciones sin cuenta).

export type SignupSummary = {
  today: number;
  last7: number;
  prev7: number;
  last30: number;
  byChannel30: Array<{ source: string; count: number }>;
  bySource7: Array<{ source: string; count: number }>;
  bySource30: Array<{ source: string; count: number }>;
};

// Nombres legibles para los orígenes que arma el sitio.
const LABELS: Record<string, string> = {
  "sin-dato": "Sin dato (registros de antes del medidor)",
  "web:leccion": "Desde una lección",
  "web:ejercicio": "Desde un ejercicio",
  "web:curso": "Desde la página de un curso",
  "web:otra": "Desde otra página del sitio",
  "web:directo": "Registro directo",
  web: "Dentro del sitio",
  ref: "Llegó desde otro sitio",
  tiktok: "TikTok",
};

const label = (source: string) =>
  LABELS[source] ?? (source.startsWith("ref:") ? `Llegó desde ${source.slice(4)}` : source);

function SourceList({ title, rows }: { title: string; rows: Array<{ source: string; count: number }> }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="rounded border border-zinc-800 bg-black p-4">
      <h3 className="mb-3 text-sm font-black uppercase text-zinc-500">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-zinc-500">Todavía no hay registros en este periodo.</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.source}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate" title={r.source}>{label(r.source)}</span>
                <span className="font-black tabular-nums text-yellow-400">{r.count}</span>
              </div>
              <div className="mt-1 h-1.5 rounded bg-zinc-800">
                <div className="h-1.5 rounded bg-yellow-400" style={{ width: `${(r.count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function SignupsMeter({ data }: { data?: SignupSummary }) {
  if (!data) return null;
  const diff = data.last7 - data.prev7;
  const pct = data.prev7 > 0 ? Math.round((diff / data.prev7) * 100) : null;
  const trend =
    diff === 0
      ? "Igual que la semana anterior"
      : `${diff > 0 ? "+" : ""}${diff} frente a los 7 días anteriores${pct !== null ? ` (${pct > 0 ? "+" : ""}${pct}%)` : ""}`;

  return (
    <section className="rounded-lg border border-zinc-800 bg-[#111] p-6">
      <h2 className="text-xl font-black">Registros</h2>
      <p className="mt-1 text-sm text-zinc-400">
        Cuentas nuevas y de dónde vienen. Compara los últimos 7 días con los 7 anteriores para ver si un cambio del sitio
        ayudó o no.
      </p>
      <div className="mt-5 grid gap-4 md:grid-cols-4">
        {(
          [
            ["Hoy", data.today, null],
            ["Últimos 7 días", data.last7, trend],
            ["7 días anteriores", data.prev7, null],
            ["Últimos 30 días", data.last30, null],
          ] as const
        ).map(([title, value, note]) => (
          <div key={title} className="rounded border border-zinc-800 bg-black p-4">
            <p className="text-xs uppercase text-zinc-500">{title}</p>
            <p className="mt-2 text-2xl font-black text-yellow-400">{value.toLocaleString()}</p>
            {note && (
              <p className={`mt-1 text-xs ${diff > 0 ? "text-emerald-400" : diff < 0 ? "text-red-400" : "text-zinc-500"}`}>
                {note}
              </p>
            )}
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <SourceList title="Canal (30 días)" rows={data.byChannel30} />
        <SourceList title="Origen (7 días)" rows={data.bySource7} />
        <SourceList title="Origen (30 días)" rows={data.bySource30} />
      </div>
    </section>
  );
}
