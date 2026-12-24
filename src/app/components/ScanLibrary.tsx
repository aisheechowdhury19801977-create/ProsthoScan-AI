
"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import ScanViewer from "./ScanViewer";
import CameraMeasurement from "./CameraMeasurement";

type Patient = {
  dbId: string;
  id: string;
  name: string;
  age: number;
  condition: string;
  date: string;
  status: string;
};

type VisitOption = {
  id: string;
  patient_id: string;
  visit_date: string | null;
  notes?: string | null;
};

type Props = {
  userId: string;
  patients: Patient[];
  visits: VisitOption[];
};

type SavedScan = {
  id: string;
  patient_id: string;
  visit_id: string | null;
  user_id: string;
  file_name: string;
  file_type: string;
  storage_path: string;
  created_at: string;
};

const BUCKET = "prosthoscan-files";
const MAX_FILE_SIZE = 50 * 1024 * 1024;

export default function ScanLibrary({
  userId,
  patients,
  visits,
}: Props) {
  const [patientId, setPatientId] = useState("");
  const [visitId, setVisitId] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [savedScans, setSavedScans] = useState<SavedScan[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [openingScanId, setOpeningScanId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [viewerFile, setViewerFile] = useState<File | null>(null);
  const [viewerScanId, setViewerScanId] = useState<string | null>(null);
  const [viewerPatientId, setViewerPatientId] = useState<string | null>(null);
  const [viewerVisitId, setViewerVisitId] = useState<string | null>(null);

  const loadScans = useCallback(async () => {
    setIsLoading(true);
    setError("");

    const { data, error: loadError } = await supabase
      .from("case_files")
      .select(
        "id, patient_id, visit_id, user_id, file_name, file_type, storage_path, created_at"
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (loadError) {
      setError(loadError.message);
      setSavedScans([]);
    } else {
      setSavedScans((data ?? []) as SavedScan[]);
    }

    setIsLoading(false);
  }, [userId]);

  useEffect(() => {
    void loadScans();
  }, [loadScans]);

  function handleFileChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    setError("");
    setMessage("");
    setViewerFile(null);
    setViewerScanId(null);
    setViewerPatientId(null);

    const file = event.target.files?.[0];

    if (!file) {
      setSelectedFile(null);
      return;
    }

    const extension = file.name.split(".").pop()?.toLowerCase();

    if (!["stl", "obj", "ply"].includes(extension || "")) {
      setError("Please select an STL, OBJ or PLY file.");
      event.target.value = "";
      setSelectedFile(null);
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("File size must not exceed 50 MB.");
      event.target.value = "";
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
  }

  async function uploadScan() {
    if (!patientId) {
      setError("Please select a patient case.");
      return;
    }

    if (!selectedFile) {
      setError("Please choose a 3D scan file.");
      return;
    }

    setIsUploading(true);
    setError("");
    setMessage("");

    let uploadedPath = "";

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user || user.id !== userId) {
        throw new Error("Please sign in again before uploading.");
      }

      const extension =
        selectedFile.name.split(".").pop()?.toLowerCase() || "";

      const storagePath =
        `${userId}/${patientId}/${crypto.randomUUID()}.${extension}`;

      const { error: storageError } = await supabase.storage
        .from(BUCKET)
        .upload(storagePath, selectedFile, {
          contentType: selectedFile.type || "application/octet-stream",
          upsert: false,
        });

      if (storageError) {
        throw new Error(storageError.message);
      }

      uploadedPath = storagePath;

      const { data: savedScan, error: dbError } = await supabase
        .from("case_files")
        .insert({
          patient_id: patientId,
          visit_id: visitId || null,
          user_id: userId,
          file_name: selectedFile.name,
          file_type: extension.toUpperCase(),
          storage_path: storagePath,
        })
        .select("id")
        .single();

      if (dbError || !savedScan) {
        // Roll back the Storage upload if metadata saving fails.
        await supabase.storage
          .from(BUCKET)
          .remove([uploadedPath]);

        uploadedPath = "";
        throw new Error(dbError?.message || "Could not save scan details.");
      }

      setMessage("Scan uploaded and saved successfully.");
      setViewerFile(selectedFile);
      setViewerScanId(savedScan.id);
      setViewerPatientId(patientId);
      setViewerVisitId(visitId || null);
      setSelectedFile(null);

      const input = document.getElementById(
        "scan-library-upload"
      ) as HTMLInputElement | null;

      if (input) input.value = "";

      await loadScans();
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error ? err.message : "Something went wrong.";

      setError(errorMessage);
    } finally {
      setIsUploading(false);
    }
  }

  async function openSavedScan(scan: SavedScan) {
    setOpeningScanId(scan.id);
    setError("");
    setMessage("");

    try {
      const { data, error: signedUrlError } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(scan.storage_path, 60);

      if (signedUrlError || !data?.signedUrl) {
        throw new Error(
          signedUrlError?.message || "Could not open saved scan."
        );
      }

      const response = await fetch(data.signedUrl);

      if (!response.ok) {
        throw new Error("Could not download the saved scan.");
      }

      const blob = await response.blob();

      const reopenedFile = new File(
        [blob],
        scan.file_name,
        { type: blob.type || "application/octet-stream" }
      );

      setViewerFile(reopenedFile);
      setViewerScanId(scan.id);
      setViewerPatientId(scan.patient_id);
      setViewerVisitId(scan.visit_id || null);
      setMessage(`Opened ${scan.file_name}`);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to reopen this scan."
      );
    } finally {
      setOpeningScanId(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold text-slate-900">
              3D Scan Library
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              Upload, store and reopen patient-linked 3D scan files.
            </p>
          </div>

          <span className="rounded-full bg-cyan-50 px-3 py-2 text-xs font-semibold text-cyan-800">
            PRIVATE STORAGE
          </span>
        </div>

        <div className="mt-6 space-y-5">
          <div>
            <label
              htmlFor="scan-patient"
              className="block text-sm font-semibold text-slate-700"
            >
              Select patient case
            </label>

            <select
              id="scan-patient"
              value={patientId}
              onChange={(event) => { setPatientId(event.target.value); setVisitId(""); }}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm"
            >
              <option value="">Choose a patient</option>

              {patients.map((patient) => (
                <option key={patient.dbId} value={patient.dbId}>
                  {patient.id} — {patient.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="scan-visit" className="block text-sm font-semibold text-slate-700">
              Link to visit (optional)
            </label>
            <select id="scan-visit" value={visitId} onChange={(event) => setVisitId(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm">
              <option value="">No specific visit</option>
              {visits.filter((visit) => visit.patient_id === patientId).map((visit) => (
                <option key={visit.id} value={visit.id}>
                  {visit.visit_date || "Undated"} — {visit.notes || "Clinic visit"}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="scan-library-upload"
              className="block text-sm font-semibold text-slate-700"
            >
              Choose 3D scan file
            </label>

            <input
              id="scan-library-upload"
              type="file"
              accept=".stl,.obj,.ply"
              onChange={handleFileChange}
              className="mt-2 block w-full rounded-xl border border-slate-200 p-3 text-sm"
            />

            <p className="mt-2 text-xs text-slate-400">
              Supported: STL, OBJ, PLY · Maximum size: 50 MB
            </p>
          </div>

          {selectedFile && (
            <div className="rounded-xl bg-cyan-50 p-4">
              <p className="text-sm font-semibold text-slate-800">
                Selected file
              </p>

              <p className="mt-1 break-all text-sm text-slate-600">
                {selectedFile.name}
              </p>

              <p className="mt-1 text-xs text-slate-500">
                {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
              </p>

              <button
                type="button"
                onClick={() => {
                  setSelectedFile(null);

                  const input = document.getElementById(
                    "scan-library-upload"
                  ) as HTMLInputElement | null;

                  if (input) input.value = "";
                }}
                className="mt-3 text-sm font-medium text-red-600"
              >
                Remove selection
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={uploadScan}
            disabled={isUploading || !selectedFile || !patientId}
            className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isUploading ? "Uploading..." : "Upload and Save Scan"}
          </button>

          {error && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {message && (
            <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
              {message}
            </p>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold text-slate-900">
              Saved Scans
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Previously uploaded patient scan files.
            </p>
          </div>

          <button
            type="button"
            onClick={loadScans}
            disabled={isLoading}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {isLoading ? "Loading..." : "Refresh"}
          </button>
        </div>

        {isLoading ? (
          <p className="mt-5 text-sm text-slate-500">
            Loading saved scans...
          </p>
        ) : savedScans.length === 0 ? (
          <p className="mt-5 rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
            No saved scans yet. Upload your first 3D scan above.
          </p>
        ) : (
          <div className="mt-5 space-y-3">
            {savedScans.map((scan) => {
              const patient = patients.find(
                (item) => item.dbId === scan.patient_id
              );

              return (
                <div
                  key={scan.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4"
                >
                  <div className="min-w-0">
                    <p className="break-all text-sm font-semibold text-slate-800">
                      {scan.file_name}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      Patient: {patient?.name || "Patient record"}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      Format: {scan.file_type} ·{" "}
                      {new Date(scan.created_at).toLocaleString()}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openSavedScan(scan)}
                    disabled={openingScanId === scan.id}
                    className="rounded-lg bg-cyan-700 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-800 disabled:opacity-50"
                  >
                    {openingScanId === scan.id
                      ? "Opening..."
                      : "Open Scan"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {viewerFile && viewerScanId && viewerPatientId && (
        <section className="space-y-3">
          <h3 className="text-xl font-bold text-slate-900">
            3D Scan Viewer
          </h3>

          <ScanViewer
            key={viewerScanId}
            file={viewerFile}
            patientId={viewerPatientId}
            userId={userId}
            scanId={viewerScanId}
            visitId={viewerVisitId}
          />
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h3 className="mb-4 text-xl font-bold text-slate-900">
          Camera Measurement
        </h3>

        <CameraMeasurement />
      </section>

      <p className="text-xs leading-5 text-slate-400">
        Prototype documentation only. 3D scans and measurements are
        not clinically validated and must not be used alone for
        diagnosis, prescription or prosthetic fit decisions.
      </p>
    </div>
  );
}
