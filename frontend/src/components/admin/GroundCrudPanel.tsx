import { useState, type FormEvent } from "react";
import { Pencil, PlusCircle, Trash2, X } from "lucide-react";
import {
  ApiClientError,
  createGround,
  deleteGround,
  updateGround,
} from "../../lib/api";
import type { GroundItem } from "../../types/api";

interface GroundCrudPanelProps {
  grounds: GroundItem[];
  adminKey: string;
  includeInactive: boolean;
  onToggleIncludeInactive: (next: boolean) => void;
  onMutated: () => void;
}

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

interface FormState {
  groundId: string;
  name: string;
  city: string;
  lat: string;
  lon: string;
  surface: string;
  maxRadiusKm: string;
}

const EMPTY_FORM: FormState = {
  groundId: "",
  name: "",
  city: "",
  lat: "",
  lon: "",
  surface: "turf",
  maxRadiusKm: "25",
};

export function GroundCrudPanel({
  grounds,
  adminKey,
  includeInactive,
  onToggleIncludeInactive,
  onMutated,
}: GroundCrudPanelProps) {
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
  };

  const startEdit = (ground: GroundItem) => {
    setEditingId(ground.groundId);
    setForm({
      groundId: ground.groundId,
      name: ground.name,
      city: ground.city,
      lat: String(ground.lat),
      lon: String(ground.lon),
      surface: ground.surface,
      maxRadiusKm: String(ground.maxRadiusKm),
    });
    setFeedback(null);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);

    const name = form.name.trim();
    const city = form.city.trim();
    const surface = form.surface.trim() || "turf";
    const slug = form.groundId.trim();
    const lat = Number(form.lat);
    const lon = Number(form.lon);
    const maxRadiusKm = Number(form.maxRadiusKm);

    if (name.length < 2 || city.length < 2) {
      setFeedback({
        kind: "error",
        text: "Ground name and city must each be at least 2 characters.",
      });
      return;
    }
    if (!editingId && slug && !SLUG_PATTERN.test(slug)) {
      setFeedback({
        kind: "error",
        text: "Optional Ground ID must be lowercase URL-safe (letters, digits, hyphens).",
      });
      return;
    }
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      setFeedback({
        kind: "error",
        text: "Latitude must be a finite number between -90 and 90.",
      });
      return;
    }
    if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
      setFeedback({
        kind: "error",
        text: "Longitude must be a finite number between -180 and 180.",
      });
      return;
    }
    if (!Number.isFinite(maxRadiusKm) || maxRadiusKm <= 0 || maxRadiusKm > 50) {
      setFeedback({
        kind: "error",
        text: "Max radius must be greater than 0 and at most 50 km.",
      });
      return;
    }

    setSubmitting(true);
    try {
      if (editingId) {
        const res = await updateGround(
          editingId,
          { name, city, lat, lon, surface, maxRadiusKm },
          adminKey,
        );
        setFeedback({ kind: "success", text: res.message });
      } else {
        const res = await createGround(
          {
            groundId: slug || undefined,
            name,
            city,
            lat,
            lon,
            surface,
            maxRadiusKm,
            active: true,
          },
          adminKey,
        );
        setFeedback({
          kind: "success",
          text: `${res.message} (${res.nearbyStationsBound} nearby stations bound).`,
        });
      }
      resetForm();
      onMutated();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFeedback({
          kind: "error",
          text: `${err.message} [${err.code}${err.requestId ? ` · req ${err.requestId}` : ""}]`,
        });
      } else {
        setFeedback({
          kind: "error",
          text: "Unexpected error while saving ground.",
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSoftDelete = async (ground: GroundItem) => {
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await deleteGround(ground.groundId, adminKey);
      setFeedback({ kind: "success", text: res.message });
      if (editingId === ground.groundId) {
        resetForm();
      }
      onMutated();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFeedback({
          kind: "error",
          text: `${err.message} [${err.code}]`,
        });
      } else {
        setFeedback({
          kind: "error",
          text: "Unexpected error while soft-deleting ground.",
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Campus Ground Management (Admin CRUD)
          </h2>
          <p className="text-xs text-slate-600">
            Create, edit, or soft-delete cricket grounds via{" "}
            <code className="font-mono text-[11px]">/v1/grounds</code>.
            Coordinates are strictly validated on both client and backend.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={includeInactive}
            onChange={(e) => onToggleIncludeInactive(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-teal-700"
          />
          Show soft-deleted grounds
        </label>
      </div>

      {feedback && (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
            feedback.kind === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Create / Edit Form */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800">
            {editingId ? `Edit Ground: ${editingId}` : "Register New Ground"}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Ground Name *</span>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Main Cricket Oval"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-slate-700">City *</span>
            <input
              type="text"
              required
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              placeholder="e.g., Chennai"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-slate-700">
              Ground ID (optional slug)
            </span>
            <input
              type="text"
              disabled={Boolean(editingId)}
              value={form.groundId}
              onChange={(e) => setForm({ ...form, groundId: e.target.value })}
              placeholder="auto-generated if blank"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-slate-900 disabled:bg-slate-100 focus:border-teal-600 focus:outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-slate-700">
              Latitude (-90 to 90) *
            </span>
            <input
              type="number"
              step="any"
              required
              value={form.lat}
              onChange={(e) => setForm({ ...form, lat: e.target.value })}
              placeholder="13.0628"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-slate-700">
              Longitude (-180 to 180) *
            </span>
            <input
              type="number"
              step="any"
              required
              value={form.lon}
              onChange={(e) => setForm({ ...form, lon: e.target.value })}
              placeholder="80.2793"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Surface</span>
              <input
                type="text"
                value={form.surface}
                onChange={(e) => setForm({ ...form, surface: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Radius (km)</span>
              <input
                type="number"
                min={1}
                max={50}
                step="any"
                value={form.maxRadiusKm}
                onChange={(e) =>
                  setForm({ ...form, maxRadiusKm: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </label>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
        >
          <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
          {submitting
            ? "Saving..."
            : editingId
              ? "Save Ground Changes"
              : "Create Ground"}
        </button>
      </form>

      {/* Grounds Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
          <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
            <tr>
              <th className="px-3 py-2.5">Ground</th>
              <th className="px-3 py-2.5">City</th>
              <th className="px-3 py-2.5">Coordinates</th>
              <th className="px-3 py-2.5">Surface / Radius</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {grounds.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-3 py-6 text-center text-xs text-slate-500"
                >
                  No grounds registered yet. Use the form above to add a campus
                  ground.
                </td>
              </tr>
            ) : (
              grounds.map((g) => (
                <tr key={g.groundId}>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <p className="font-semibold text-slate-900">{g.name}</p>
                    <p className="font-mono text-[10px] text-slate-500">
                      {g.groundId}
                    </p>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">{g.city}</td>
                  <td className="px-3 py-2 font-mono text-[11px] whitespace-nowrap tabular-nums">
                    {g.lat.toFixed(4)}, {g.lon.toFixed(4)}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap capitalize">
                    {g.surface} · {g.maxRadiusKm} km
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {g.active ? (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                        Active
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                        Inactive
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(g)}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                        Edit
                      </button>
                      {g.active && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void handleSoftDelete(g)}
                          className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          Deactivate
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
