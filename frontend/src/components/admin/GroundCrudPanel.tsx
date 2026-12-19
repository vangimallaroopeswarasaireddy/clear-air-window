import { useState, type FormEvent } from "react";
import { Pencil, PlusCircle, Trash2, X } from "lucide-react";
import {
  ApiClientError,
  createGround,
  deleteGround,
  updateGround,
} from "../../lib/api";
import type { GroundItem } from "../../types/api";
import { Button } from "../common/Button";

interface GroundCrudPanelProps {
  grounds: GroundItem[];
  adminKey: string;
  includeInactive: boolean;
  onToggleIncludeInactive: (next: boolean) => void;
  onMutated: () => void;
  onAuthRejected?: (message: string) => void;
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
  onAuthRejected,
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

    if (name.length < 2 || name.length > 120 || city.length < 2 || city.length > 64) {
      setFeedback({
        kind: "error",
        text: "Ground name (2-120 chars) and city (2-64 chars) are required.",
      });
      return;
    }
    if (surface.length < 2 || surface.length > 32) {
      setFeedback({
        kind: "error",
        text: "Surface must be between 2 and 32 characters.",
      });
      return;
    }
    if (
      !editingId &&
      slug &&
      (slug.length < 2 || slug.length > 64 || !SLUG_PATTERN.test(slug))
    ) {
      setFeedback({
        kind: "error",
        text: "Optional Ground ID must be 2-64 lowercase URL-safe characters (letters, digits, hyphens).",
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
        const msg = `${err.message} [${err.code}${err.requestId ? ` · req ${err.requestId}` : ""}]`;
        if ((err.status === 401 || err.status === 403) && onAuthRejected) {
          onAuthRejected(msg);
          return;
        }
        setFeedback({ kind: "error", text: msg });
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
    if (
      !window.confirm(
        `Deactivate "${ground.name}" (${ground.groundId})? It will be hidden from public views until reactivated.`,
      )
    ) {
      return;
    }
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
        const msg = `${err.message} [${err.code}${err.requestId ? ` · req ${err.requestId}` : ""}]`;
        if ((err.status === 401 || err.status === 403) && onAuthRejected) {
          onAuthRejected(msg);
          return;
        }
        setFeedback({ kind: "error", text: msg });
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
    <section className="space-y-5 rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)]">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-sm font-bold text-ink-900">
            Campus Ground Management (Admin CRUD)
          </h2>
          <p className="text-xs text-ink-600">
            Create, edit, or soft-delete cricket grounds via{" "}
            <code className="font-mono text-[11px] text-ink-900">/v1/grounds</code>.
            Coordinates are strictly validated on both client and backend.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-ink-700">
          <input
            type="checkbox"
            checked={includeInactive}
            onChange={(e) => onToggleIncludeInactive(e.target.checked)}
            className="h-4 w-4 rounded border-stone-strong accent-forest-900"
          />
          Show soft-deleted grounds
        </label>
      </div>

      {feedback && (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
            feedback.kind === "success"
              ? "border-sage-200 bg-sage-50 text-forest-900"
              : "border-rose-300 bg-rose-50 text-rose-900"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Create / Edit Form */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-3 rounded-xl border border-stone-border bg-canvas/75 p-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-ink-700">
            {editingId ? `Edit Ground: ${editingId}` : "Register New Ground"}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs font-semibold text-ink-600 hover:text-ink-900"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
          <label className="space-y-1">
            <span className="font-semibold text-ink-700">Ground Name *</span>
            <input
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Main Cricket Oval"
              className="w-full rounded-lg border border-stone-strong bg-surface px-3 py-1.5 text-ink-900 placeholder:text-ink-500 focus:border-forest-700 focus:outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-ink-700">City *</span>
            <input
              type="text"
              required
              minLength={2}
              maxLength={64}
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              placeholder="e.g., Chennai"
              className="w-full rounded-lg border border-stone-strong bg-surface px-3 py-1.5 text-ink-900 placeholder:text-ink-500 focus:border-forest-700 focus:outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-ink-700">
              Ground ID (optional slug)
            </span>
            <input
              type="text"
              disabled={Boolean(editingId)}
              minLength={2}
              maxLength={64}
              value={form.groundId}
              onChange={(e) => setForm({ ...form, groundId: e.target.value })}
              placeholder="auto-generated if blank"
              className="w-full rounded-lg border border-stone-strong bg-surface px-3 py-1.5 font-mono text-ink-900 placeholder:text-ink-500 disabled:bg-surface-muted focus:border-forest-700 focus:outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-ink-700">
              Latitude (-90 to 90) *
            </span>
            <input
              type="number"
              step="any"
              required
              value={form.lat}
              onChange={(e) => setForm({ ...form, lat: e.target.value })}
              placeholder="13.0628"
              className="w-full rounded-lg border border-stone-strong bg-surface px-3 py-1.5 font-mono tabular-nums text-ink-900 placeholder:text-ink-500 focus:border-forest-700 focus:outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-ink-700">
              Longitude (-180 to 180) *
            </span>
            <input
              type="number"
              step="any"
              required
              value={form.lon}
              onChange={(e) => setForm({ ...form, lon: e.target.value })}
              placeholder="80.2793"
              className="w-full rounded-lg border border-stone-strong bg-surface px-3 py-1.5 font-mono tabular-nums text-ink-900 placeholder:text-ink-500 focus:border-forest-700 focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="font-semibold text-ink-700">Surface</span>
              <input
                type="text"
                minLength={2}
                maxLength={32}
                value={form.surface}
                onChange={(e) => setForm({ ...form, surface: e.target.value })}
                className="w-full rounded-lg border border-stone-strong bg-surface px-2.5 py-1.5 text-ink-900 focus:border-forest-700 focus:outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="font-semibold text-ink-700">Radius (km)</span>
              <input
                type="number"
                min={0.1}
                max={50}
                step="any"
                value={form.maxRadiusKm}
                onChange={(e) =>
                  setForm({ ...form, maxRadiusKm: e.target.value })
                }
                className="w-full rounded-lg border border-stone-strong bg-surface px-2.5 py-1.5 font-mono tabular-nums text-ink-900 focus:border-forest-700 focus:outline-none"
              />
            </label>
          </div>
        </div>

        <Button type="submit" variant="primary" size="sm" disabled={submitting}>
          <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {submitting
              ? "Saving..."
              : editingId
                ? "Save Ground Changes"
                : "Create Ground"}
          </span>
        </Button>
      </form>

      {/* Grounds Table */}
      <div className="overflow-x-auto rounded-lg border border-stone-border">
        <table className="min-w-full divide-y divide-stone-border text-left text-xs">
          <thead className="bg-canvas font-semibold uppercase tracking-wide text-ink-500">
            <tr>
              <th scope="col" className="px-3.5 py-2.5">Ground</th>
              <th scope="col" className="px-3.5 py-2.5">City</th>
              <th scope="col" className="px-3.5 py-2.5">Coordinates</th>
              <th scope="col" className="px-3.5 py-2.5">Surface / Radius</th>
              <th scope="col" className="px-3.5 py-2.5">Status</th>
              <th scope="col" className="px-3.5 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-border/70 bg-surface text-ink-700">
            {grounds.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-3.5 py-6 text-center text-xs text-ink-500"
                >
                  No grounds registered yet. Use the form above to add a campus
                  ground.
                </td>
              </tr>
            ) : (
              grounds.map((g) => (
                <tr key={g.groundId} className="transition-colors hover:bg-canvas/60">
                  <td className="px-3.5 py-2.5 whitespace-nowrap">
                    <p className="font-semibold text-ink-900">{g.name}</p>
                    <p className="font-mono text-[10px] text-ink-500">
                      {g.groundId}
                    </p>
                  </td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap">{g.city}</td>
                  <td className="px-3.5 py-2.5 font-mono text-[11px] whitespace-nowrap tabular-nums">
                    {g.lat.toFixed(4)}, {g.lon.toFixed(4)}
                  </td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap capitalize">
                    {g.surface} · {g.maxRadiusKm} km
                  </td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap">
                    {g.active ? (
                      <span className="rounded-full border border-sage-200 bg-sage-50 px-2 py-0.5 text-[11px] font-semibold text-forest-900">
                        Active
                      </span>
                    ) : (
                      <span className="rounded-full border border-stone-border bg-canvas px-2 py-0.5 text-[11px] font-semibold text-ink-600">
                        Inactive
                      </span>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(g)}
                        className="inline-flex items-center gap-1 rounded-md border border-stone-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink-700 transition-colors hover:border-stone-strong hover:bg-canvas"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                        Edit
                      </button>
                      {g.active && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void handleSoftDelete(g)}
                          className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-800 transition-colors hover:bg-rose-100 disabled:opacity-50"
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
