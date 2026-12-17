export function MapLegend() {
  const freshnessItems = [
    { label: "Very Fresh (≤30m)", color: "#059669" },
    { label: "Fresh (30–60m)", color: "#0d9488" },
    { label: "Aging (1–3h)", color: "#0284c7" },
    { label: "Stale (3–6h)", color: "#d97706" },
    { label: "Expired (>6h / None)", color: "#64748b" },
  ];

  return (
    <aside className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
        Map Legend
      </h2>

      <div className="mt-3 space-y-3 text-xs text-slate-700">
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Locations &amp; Links
          </p>
          <div className="flex items-center gap-2">
            <span className="h-4 w-4 shrink-0 rounded-full border-2 border-teal-900 bg-teal-500" />
            <span>Selected Campus Ground</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-slate-600 bg-slate-300" />
            <span>Other Campus Ground</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-5 shrink-0 border-t-2 border-dashed border-sky-600" />
            <span>Ground-to-Station Distance (km)</span>
          </div>
        </div>

        <div className="space-y-1.5 border-t border-slate-100 pt-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Station Freshness Tier
          </p>
          {freshnessItems.map((item) => (
            <div key={item.label} className="flex items-center gap-2">
              <span
                className="h-3 w-3 shrink-0 rounded-full border border-slate-900/40"
                style={{ backgroundColor: item.color }}
              />
              <span>{item.label}</span>
            </div>
          ))}
        </div>

        <div className="space-y-1 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
          <p>
            <strong className="text-slate-700">Solid outline:</strong> Reference
            monitor (<code className="font-mono">isMonitor=true</code>)
          </p>
          <p>
            <strong className="text-slate-700">Dashed outline:</strong>{" "}
            Stationary non-reference sensor
          </p>
          <p className="pt-1">
            Only verified coordinates returned by the API are plotted on this
            map. Map tiles © OpenStreetMap contributors.
          </p>
        </div>
      </div>
    </aside>
  );
}
