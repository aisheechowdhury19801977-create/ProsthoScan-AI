
"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

type Patient = {
  dbId: string;
  id: string;
  name: string;
  age: number;
  condition: string;
  date: string;
  status: string;
};

type Measurement = {
  id: string;
  patient_id: string;
  visit_id: string | null;
  measurement_type: string;
  measurement_name: string;
  value: number | null;
  unit: string | null;
  notes: string | null;
  created_at: string;
};

type CaseFile = {
  id: string;
  patient_id: string;
  file_type: string | null;
  file_name: string | null;
  created_at: string;
};

type Props = {
  userId: string;
  patients: Patient[];
};

function sourceLabel(type: string): string {
  const value = (type || "").toLowerCase();

  if (value.includes("3d")) return "3D scan";

  if (
    value.includes("photo") ||
    value.includes("camera") ||
    value.includes("image")
  ) {
    return "Smartphone";
  }

  if (value.includes("manual")) return "Manual";

  return type || "Other";
}

export default function MeasurementComparison({
  userId,
  patients,
}: Props) {
  const [patientId, setPatientId] = useState("");
  const [measurements, setMeasurements] = useState<Measurement[]>([]);
  const [files, setFiles] = useState<CaseFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Select the first available patient.
  useEffect(() => {
    if (!patientId && patients.length > 0) {
      setPatientId(patients[0].dbId);
    }
  }, [patientId, patients]);

  // Load measurements and scan metadata for the selected patient.
  useEffect(() => {
    let cancelled = false;

    async function loadRecords() {
      if (!patientId || !userId) {
        setMeasurements([]);
        setFiles([]);
        return;
      }

      setLoading(true);
      setError("");

      try {
        const [measurementResult, fileResult] = await Promise.all([
          supabase
            .from("measurements")
            .select(
              "id, patient_id, visit_id, measurement_type, measurement_name, value, unit, notes, created_at"
            )
            .eq("user_id", userId)
            .eq("patient_id", patientId)
            .order("created_at", { ascending: false }),

          supabase
            .from("case_files")
            .select(
              "id, patient_id, file_type, file_name, created_at"
            )
            .eq("user_id", userId)
            .eq("patient_id", patientId)
            .order("created_at", { ascending: false }),
        ]);

        if (cancelled) return;

        if (measurementResult.error) {
          setError(measurementResult.error.message);
          setMeasurements([]);
        } else {
          setMeasurements(
            (measurementResult.data ?? []) as Measurement[]
          );
        }

        if (fileResult.error) {
          setFiles([]);
        } else {
          setFiles((fileResult.data ?? []) as CaseFile[]);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load patient records."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadRecords();

    return () => {
      cancelled = true;
    };
  }, [patientId, userId]);

  const manual = useMemo(
    () =>
      measurements.filter(
        (m) => sourceLabel(m.measurement_type) === "Manual"
      ),
    [measurements]
  );

  const scan = useMemo(
    () =>
      measurements.filter(
        (m) => sourceLabel(m.measurement_type) === "3D scan"
      ),
    [measurements]
  );

  const smartphone = useMemo(
    () =>
      measurements.filter(
        (m) => sourceLabel(m.measurement_type) === "Smartphone"
      ),
    [measurements]
  );

  // Compare only matching measurement names and matching units.
  const comparableGroups = useMemo(() => {
    const groups = new Map<string, Measurement[]>();

    for (const item of measurements) {
      if (item.value === null || !item.unit) continue;

      const key =
        `${item.measurement_name.trim().toLowerCase()}|` +
        item.unit.trim().toLowerCase();

      const list = groups.get(key) ?? [];

      list.push(item);
      groups.set(key, list);
    }

    return [...groups.values()].filter((group) => {
      const sources = new Set(
        group.map((item) =>
          sourceLabel(item.measurement_type)
        )
      );

      return sources.size > 1;
    });
  }, [measurements]);

  // Basic documentation quality checks.
  const flags = useMemo(() => {
    const result: {
      level: "Review" | "Info";
      title: string;
      detail: string;
    }[] = [];

    if (measurements.length === 0) {
      result.push({
        level: "Info",
        title: "No measurement records",
        detail:
          "No saved measurements were found for this patient.",
      });
    }

    if (measurements.length > 0 && manual.length === 0) {
      result.push({
        level: "Review",
        title: "No manual measurements",
        detail:
          "This case has no saved manual measurement records.",
      });
    }

    if (scan.length === 0) {
      result.push({
        level: "Info",
        title: "No saved 3D distance measurements",
        detail:
          "Upload a scan and save a 3D distance measurement to include it here.",
      });
    }

    if (smartphone.length === 0) {
      result.push({
        level: "Info",
        title: "No photo-derived measurements",
        detail:
          "Smartphone photographs are not numeric measurements unless a reviewed value is explicitly saved.",
      });
    }

    const missing = measurements.filter(
      (m) => m.value === null || !m.unit
    );

    if (missing.length > 0) {
      result.push({
        level: "Review",
        title: "Incomplete measurement records",
        detail:
          `${missing.length} record(s) have a missing value or unit.`,
      });
    }

    const unitSet = new Set(
      measurements
        .map((m) => (m.unit || "").trim().toLowerCase())
        .filter(Boolean)
    );

    if (unitSet.size > 1) {
      result.push({
        level: "Info",
        title: "Mixed units present",
        detail:
          `Records use ${[...unitSet].join(", ")}. ` +
          "Values with different units are not compared.",
      });
    }

    if (
      scan.some((m) =>
        (m.unit || "").toLowerCase().includes("model")
      )
    ) {
      result.push({
        level: "Review",
        title: "3D measurements are uncalibrated",
        detail:
          "Model units are not automatically millimetres. Do not compare them numerically with mm records.",
      });
    }

    if (
      files.length > 0 &&
      !files.some((f) => {
        const type = (f.file_type || "").toLowerCase();

        return (
          type.includes("stl") ||
          type.includes("obj") ||
          type.includes("ply")
        );
      })
    ) {
      result.push({
        level: "Info",
        title: "No recognised 3D scan file metadata",
        detail:
          "Check whether this case has an STL, OBJ or PLY scan file.",
      });
    }

    return result;
  }, [measurements, manual, scan, smartphone, files]);

  const selectedPatient = patients.find(
    (p) => p.dbId === patientId
  );

  return (
    <div className="space-y-6">

      {/* Header and patient selection */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-xl font-bold text-slate-900">
          Multi-Source Measurement Comparison
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          Review saved records from manual entry, smartphone-derived
          values and 3D scans in one place. This is a documentation
          and quality-check aid, not a clinical assessment.
        </p>

        <label className="mt-5 block text-sm font-medium text-slate-700">
          Patient case
        </label>

        <select
          value={patientId}
          onChange={(e) => setPatientId(e.target.value)}
          className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm"
        >
          {patients.map((p) => (
            <option key={p.dbId} value={p.dbId}>
              {p.id} — {p.name}
            </option>
          ))}
        </select>

        {selectedPatient && (
          <p className="mt-2 text-xs text-slate-500">
            Case: {selectedPatient.condition} ·{" "}
            {selectedPatient.status}
          </p>
        )}
      </section>

      {/* Error message */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Could not load measurements: {error}
        </div>
      )}

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Manual records", manual.length],
          ["3D scan measurements", scan.length],
          ["Photo-derived values", smartphone.length],
        ].map(([label, count]) => (
          <div
            key={String(label)}
            className="rounded-2xl border border-slate-200 bg-white p-5"
          >
            <p className="text-sm text-slate-500">{label}</p>

            <p className="mt-2 text-3xl font-bold text-slate-900">
              {count}
            </p>
          </div>
        ))}
      </div>

      {/* Measurement history */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 p-5">
          <h3 className="font-bold text-slate-900">
            Saved measurement records
          </h3>

          <p className="mt-1 text-xs text-slate-500">
            Only records with matching measurement names and units
            are grouped as comparable.
          </p>
        </div>

        {loading ? (
          <p className="p-5 text-sm text-slate-500">
            Loading records…
          </p>
        ) : measurements.length === 0 ? (
          <p className="p-5 text-sm text-slate-500">
            No measurement records found for this patient.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Source</th>
                  <th className="px-5 py-3">Measurement</th>
                  <th className="px-5 py-3">Value</th>
                  <th className="px-5 py-3">Visit link</th>
                  <th className="px-5 py-3">Date</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {measurements.map((m) => (
                  <tr key={m.id}>
                    <td className="px-5 py-3">
                      {sourceLabel(m.measurement_type)}
                    </td>

                    <td className="px-5 py-3">
                      {m.measurement_name}
                    </td>

                    <td className="px-5 py-3 font-medium">
                      {m.value ?? "—"} {m.unit || ""}
                    </td>

                    <td className="px-5 py-3 text-xs text-slate-500">
                      {m.visit_id
                        ? "Linked to visit"
                        : "No visit linked"}
                    </td>

                    <td className="px-5 py-3 text-xs text-slate-500">
                      {new Date(m.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Cross-source comparison */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h3 className="font-bold text-slate-900">
          Cross-source comparison
        </h3>

        {comparableGroups.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            No matching measurement names with the same units
            exist across different sources yet. Unrelated values
            and uncalibrated model units are not compared.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {comparableGroups.map((group, index) => (
              <div
                key={index}
                className="rounded-xl border border-slate-200 p-4"
              >
                <p className="font-semibold">
                  {group[0].measurement_name} ({group[0].unit})
                </p>

                {group.map((m) => (
                  <p
                    key={m.id}
                    className="mt-1 text-sm text-slate-600"
                  >
                    {sourceLabel(m.measurement_type)}:{" "}
                    {m.value} {m.unit} ·{" "}
                    {new Date(m.created_at).toLocaleDateString()}
                  </p>
                ))}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Quality assurance */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h3 className="font-bold text-slate-900">
          Quality Assurance Flags
        </h3>

        <p className="mt-1 text-xs text-slate-500">
          Flags identify missing or non-comparable documentation.
          They do not determine clinical correctness.
        </p>

        <div className="mt-4 space-y-3">
          {flags.map((flag, index) => (
            <div
              key={index}
              className={`rounded-xl border p-4 ${
                flag.level === "Review"
                  ? "border-amber-200 bg-amber-50"
                  : "border-slate-200 bg-slate-50"
              }`}
            >
              <p
                className={`text-sm font-semibold ${
                  flag.level === "Review"
                    ? "text-amber-800"
                    : "text-slate-800"
                }`}
              >
                {flag.level}: {flag.title}
              </p>

              <p className="mt-1 text-sm text-slate-600">
                {flag.detail}
              </p>
            </div>
          ))}

          {flags.length === 0 && (
            <p className="text-sm text-slate-600">
              No basic documentation flags detected. This does not
              certify measurement accuracy or clinical suitability.
            </p>
          )}
        </div>
      </section>

      {/* Limitations */}
      <p className="rounded-xl bg-slate-50 p-4 text-xs leading-5 text-slate-500">
        Prototype limitation: smartphone photographs are counted
        as photo-derived measurements only when a numeric value
        has explicitly been saved as a measurement record. Image
        quality, scale calibration and clinical validity are not
        automatically verified. A qualified prosthetist or
        orthotist must review clinically meaningful values.
      </p>

    </div>
  );
}
