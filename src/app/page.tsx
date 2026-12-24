
"use client";

import { useEffect, useState, type FormEvent } from "react";
import ScanLibrary from "./components/ScanLibrary";
import MeasurementComparison from "./components/MeasurementComparison";
import ProductCatalogue from "./components/ProductCatalogue";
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
  measurement_type: string;
  measurement_name: string;
  value: number | null;
  unit: string | null;
  notes: string | null;
  created_at: string;
};

type ClinicianReview = {
  id: string;
  patient_id: string;
  visit_date: string | null;
  notes?: string | null;
  review_status: string | null;
  clinician_name: string | null;
  clinician_comments: string | null;
  reviewed_at: string | null;
  created_at: string;
};

type SupabaseError = {
  message?: string;
  code?: string;
  details?: string;
  hint?: string;
};

const navigation = [
  "Overview",
  "Patient Records",
  "Visits",
  "Measurements",
  "Comparison & QA",
  "Scan Library",
  "Product Catalogue",
  "Reports",
];

function getErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null) {
    const e = error as SupabaseError;
    return [
      e.message || "Unknown database error",
      e.code ? `Code: ${e.code}` : "",
      e.details ? `Details: ${e.details}` : "",
      e.hint ? `Hint: ${e.hint}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }

  return String(error);
}

function formatDate(value: string | null): string {
  if (!value) return "Date unavailable";

  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function Home() {
  const [activePage, setActivePage] = useState("Overview");

  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState("");
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  const [isSigningIn, setIsSigningIn] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [authMessage, setAuthMessage] = useState("");

  const [patients, setPatients] = useState<Patient[]>([]);
  const [isLoadingPatients, setIsLoadingPatients] = useState(true);
  const [dashboardStats, setDashboardStats] = useState({
    totalVisits: 0,
    pendingReviews: 0,
    uploadedScans: 0,
    publishedProducts: 0,
  });
  const [isLoadingDashboardStats, setIsLoadingDashboardStats] = useState(false);
  const [dashboardStatsError, setDashboardStatsError] = useState("");
  const [isSavingPatient, setIsSavingPatient] = useState(false);
  const [patientError, setPatientError] = useState("");

  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [selectedPatient, setSelectedPatient] =
    useState<Patient | null>(null);

  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [condition, setCondition] = useState("");

  const [measurementPatientId, setMeasurementPatientId] = useState("");
  const [measurementVisitId, setMeasurementVisitId] = useState("");
  const [visitPatientId, setVisitPatientId] = useState("");
  const [visitDate, setVisitDate] = useState("");
  const [visitNotes, setVisitNotes] = useState("");
  const [visits, setVisits] = useState<ClinicianReview[]>([]);
  const [isLoadingVisits, setIsLoadingVisits] = useState(false);
  const [isSavingVisit, setIsSavingVisit] = useState(false);
  const [visitMessage, setVisitMessage] = useState("");
  const [visitError, setVisitError] = useState("");
  const [lengthValue, setLengthValue] = useState("");
  const [circumferenceValue, setCircumferenceValue] = useState("");
  const [widthValue, setWidthValue] = useState("");
  const [measurementNotes, setMeasurementNotes] = useState("");
  const [measurements, setMeasurements] = useState<Measurement[]>([]);
  const [isLoadingMeasurements, setIsLoadingMeasurements] = useState(false);
  const [isSavingMeasurements, setIsSavingMeasurements] = useState(false);
  const [measurementMessage, setMeasurementMessage] = useState("");
  const [measurementError, setMeasurementError] = useState("");

  // Clinician review workflow.
  const [reviewPatientId, setReviewPatientId] = useState("");
  const [reviewStatus, setReviewStatus] = useState("Pending");
  const [clinicianName, setClinicianName] = useState("");
  const [clinicianComments, setClinicianComments] = useState("");
  const [reviewHistory, setReviewHistory] = useState<ClinicianReview[]>([]);
  const [isLoadingReview, setIsLoadingReview] = useState(false);
  const [isSavingReview, setIsSavingReview] = useState(false);
  const [reviewMessage, setReviewMessage] = useState("");
  const [reviewError, setReviewError] = useState("");

  // Set the default visit date after the client mounts to avoid a server/client
  // render mismatch caused by evaluating new Date() during pre-rendering.
  useEffect(() => {
    setVisitDate(new Date().toISOString().slice(0, 10));
  }, []);

  // Restore Supabase session and listen for authentication changes.
  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const { data, error } = await supabase.auth.getSession();

        if (error) throw error;

        if (active) {
          setUserId(data.session?.user.id ?? null);
          setUserEmail(data.session?.user.email ?? "");
        }
      } catch (error) {
        console.error("Session check failed:", error);

        if (active) {
          setAuthMessage(getErrorMessage(error));
        }
      } finally {
        if (active) setIsCheckingAuth(false);
      }
    }

    void restoreSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;

      setUserId(session?.user.id ?? null);
      setUserEmail(session?.user.email ?? "");
      setAuthMessage("");
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // Load records belonging to the signed-in user.
  useEffect(() => {
    let active = true;

    async function loadPatients() {
      if (!userId) {
        setPatients([]);
        setIsLoadingPatients(false);
        return;
      }

      setIsLoadingPatients(true);
      setPatientError("");

      try {
        const { data, error } = await supabase
          .from("patients")
          .select(
            "id, case_code, name, age, condition, status, created_at"
          )
          .eq("user_id", userId)
          .order("created_at", { ascending: false });

        if (error) throw error;

        if (!active) return;

        const loadedPatients: Patient[] = (data ?? []).map((row) => ({
          dbId: row.id,
          id: row.case_code,
          name: row.name,
          age: row.age,
          condition: row.condition,
          date: formatDate(row.created_at),
          status: row.status ?? "In progress",
        }));

        setPatients(loadedPatients);
      } catch (error) {
        console.error("Patient loading failed:", error);

        if (active) {
          const message = getErrorMessage(error);
          setPatientError(message);
        }
      } finally {
        if (active) setIsLoadingPatients(false);
      }
    }

    void loadPatients();

    return () => {
      active = false;
    };
  }, [userId]);

  // Load live dashboard counts for the signed-in clinic account.
  useEffect(() => {
    let active = true;
    async function loadDashboardStats() {
      if (!userId) {
        setDashboardStats({ totalVisits: 0, pendingReviews: 0, uploadedScans: 0, publishedProducts: 0 });
        return;
      }
      setIsLoadingDashboardStats(true);
      setDashboardStatsError("");
      try {
        const [visitsResult, pendingResult, scansResult, productsResult] = await Promise.all([
          supabase.from("visits").select("id", { count: "exact", head: true }).eq("user_id", userId),
          supabase.from("visits").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("review_status", "Pending"),
          supabase.from("case_files").select("id", { count: "exact", head: true }).eq("user_id", userId),
          supabase.from("prosthetic_products").select("id", { count: "exact", head: true }).eq("is_published", true),
        ]);
        const firstError = visitsResult.error || pendingResult.error || scansResult.error || productsResult.error;
        if (firstError) throw firstError;
        if (active) setDashboardStats({
          totalVisits: visitsResult.count ?? 0,
          pendingReviews: pendingResult.count ?? 0,
          uploadedScans: scansResult.count ?? 0,
          publishedProducts: productsResult.count ?? 0,
        });
      } catch (error) {
        console.error("Dashboard analytics loading failed:", error);
        if (active) setDashboardStatsError(getErrorMessage(error));
      } finally {
        if (active) setIsLoadingDashboardStats(false);
      }
    }
    void loadDashboardStats();
    return () => { active = false; };
  }, [userId, activePage, visits.length, measurements.length]);

  // Email and password login.
  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthMessage("");

    if (!loginEmail.trim() || !loginPassword) {
      setAuthMessage("Enter your registered email and password.");
      return;
    }

    setIsSigningIn(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: loginEmail.trim(),
        password: loginPassword,
      });

      if (error) throw error;

      if (!data.user) {
        throw new Error("Supabase did not return a user.");
      }

      setUserId(data.user.id);
      setUserEmail(data.user.email ?? loginEmail.trim());
      setLoginPassword("");
    } catch (error) {
      console.error("Login failed:", error);
      setAuthMessage(getErrorMessage(error));
    } finally {
      setIsSigningIn(false);
    }
  }

  // Sign out.
  async function handleLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      alert(`Could not sign out: ${getErrorMessage(error)}`);
      return;
    }

    setPatients([]);
    setUserId(null);
    setUserEmail("");
    setActivePage("Overview");
  }

  // Search patient records.
  const filteredPatients = patients.filter((patient) =>
    `${patient.name} ${patient.id} ${patient.condition}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  // Create and save a patient record in Supabase.
  async function addPatient() {
    if (
      !name.trim() ||
      !age ||
      !condition.trim() ||
      Number(age) < 1 ||
      Number(age) > 120 ||
      !Number.isInteger(Number(age))
    ) {
      alert(
        "Please enter a valid name, whole-number age (1–120), and condition."
      );
      return;
    }

    if (isSavingPatient) return;

    setIsSavingPatient(true);
    setPatientError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!user) {
        throw new Error("You are not signed in. Please sign in again.");
      }

      const caseCode = `PS-${Date.now()}`;

      const { data, error } = await supabase
        .from("patients")
        .insert({
          user_id: user.id,
          case_code: caseCode,
          name: name.trim(),
          age: Number(age),
          condition: condition.trim(),
          limb_side: null,
          amputation_level: null,
          status: "In progress",
          consent_status: "Pending",
        })
        .select(
          "id, case_code, name, age, condition, status, created_at"
        )
        .single();

      if (error) {
        console.error("Supabase patient insert error:", {
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint,
        });

        throw error;
      }

      if (!data) {
        throw new Error(
          "The database did not return the newly created patient record."
        );
      }

      const newPatient: Patient = {
        dbId: data.id,
        id: data.case_code,
        name: data.name,
        age: data.age,
        condition: data.condition,
        date: formatDate(data.created_at),
        status: data.status ?? "In progress",
      };

      setPatients((previous) => [newPatient, ...previous]);

      setName("");
      setAge("");
      setCondition("");
      setShowModal(false);
      setActivePage("Patient Records");

      alert("Patient record successfully saved to Supabase.");
    } catch (error: unknown) {
      console.error("Patient creation failed:", error);

      const message = getErrorMessage(error);
      setPatientError(message);

      alert(`Could not save patient:\n\n${message}`);
    } finally {
      setIsSavingPatient(false);
    }
  }

  useEffect(() => {
    if (!visitPatientId && patients.length > 0) {
      setVisitPatientId(patients[0].dbId);
    }
  }, [patients, visitPatientId]);

  useEffect(() => {
    if (measurementPatientId) {
      setVisitPatientId(measurementPatientId);
    }
  }, [measurementPatientId]);

  // Load visit records for the selected patient.
  useEffect(() => {
    let active = true;
    async function loadVisits() {
      if (!userId || !visitPatientId) {
        setVisits([]);
        return;
      }
      setIsLoadingVisits(true);
      const { data, error } = await supabase
        .from("visits")
        .select("id, patient_id, visit_date, notes, review_status, clinician_name, clinician_comments, reviewed_at, created_at")
        .eq("user_id", userId)
        .eq("patient_id", visitPatientId)
        .order("visit_date", { ascending: false })
        .order("created_at", { ascending: false });
      if (!active) return;
      if (error) {
        setVisits([]);
        setVisitError(getErrorMessage(error));
      } else {
        setVisits((data ?? []) as ClinicianReview[]);
      }
      setIsLoadingVisits(false);
    }
    void loadVisits();
    return () => { active = false; };
  }, [userId, visitPatientId]);

  async function createVisit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setVisitMessage("");
    setVisitError("");
    if (!visitPatientId) {
      setVisitError("Select a patient case first.");
      return;
    }
    if (!visitDate) {
      setVisitError("Choose a visit date.");
      return;
    }
    if (visitNotes.trim().length > 2000) {
      setVisitError("Visit notes must be 2,000 characters or fewer.");
      return;
    }
    setIsSavingVisit(true);
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user || user.id !== userId) throw new Error("Please sign in again.");
      const { data, error } = await supabase.from("visits").insert({
        patient_id: visitPatientId,
        user_id: user.id,
        visit_date: visitDate,
        notes: visitNotes.trim() || null,
        review_status: "Pending",
      }).select("id, patient_id, visit_date, notes, review_status, clinician_name, clinician_comments, reviewed_at, created_at").single();
      if (error) throw error;
      setVisits((previous) => [data as ClinicianReview, ...previous]);
      setVisitNotes("");
      setVisitMessage("Visit created successfully.");
    } catch (error) {
      setVisitError(getErrorMessage(error));
    } finally {
      setIsSavingVisit(false);
    }
  }

  // Select the first available case when the Reports page has a patient list.
  useEffect(() => {
    if (patients.length === 0) {
      setReviewPatientId("");
      setReviewHistory([]);
      return;
    }

    if (!reviewPatientId || !patients.some((patient) => patient.dbId === reviewPatientId)) {
      setReviewPatientId(patients[0].dbId);
    }
  }, [patients, reviewPatientId]);

  // Load review history for the currently selected patient case.
  useEffect(() => {
    let active = true;

    async function loadReviewHistory() {
      if (!userId || !reviewPatientId) {
        setReviewHistory([]);
        setIsLoadingReview(false);
        return;
      }

      setIsLoadingReview(true);
      setReviewError("");

      try {
        const { data, error } = await supabase
          .from("visits")
          .select("id, patient_id, review_status, clinician_name, clinician_comments, reviewed_at, created_at")
          .eq("user_id", userId)
          .eq("patient_id", reviewPatientId)
          .order("created_at", { ascending: false });

        if (error) throw error;
        if (active) setReviewHistory((data ?? []) as ClinicianReview[]);
      } catch (error) {
        console.error("Clinician review history loading failed:", error);
        if (active) {
          setReviewHistory([]);
          setReviewError(getErrorMessage(error));
        }
      } finally {
        if (active) setIsLoadingReview(false);
      }
    }

    void loadReviewHistory();
    return () => {
      active = false;
    };
  }, [userId, reviewPatientId]);

  // Save each review as a new visit record, preserving previous review history.
  async function saveClinicianReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReviewMessage("");
    setReviewError("");

    if (!reviewPatientId) {
      setReviewError("Please select a patient case.");
      return;
    }

    const cleanClinicianName = clinicianName.trim();
    const cleanComments = clinicianComments.trim();

    if (reviewStatus !== "Pending" && !cleanClinicianName) {
      setReviewError("Enter the clinician's name before saving a completed review.");
      return;
    }

    if (cleanClinicianName.length > 120 || cleanComments.length > 2000) {
      setReviewError("Clinician name must be 120 characters or fewer and comments 2,000 characters or fewer.");
      return;
    }

    if (isSavingReview) return;
    setIsSavingReview(true);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) throw new Error("Your session has expired. Please sign in again.");

      const { error } = await supabase.from("visits").insert({
        patient_id: reviewPatientId,
        user_id: user.id,
        review_status: reviewStatus,
        clinician_name: cleanClinicianName || null,
        clinician_comments: cleanComments || null,
        reviewed_at: reviewStatus === "Pending" ? null : new Date().toISOString(),
      });

      if (error) throw error;

      const { data, error: historyError } = await supabase
        .from("visits")
        .select("id, patient_id, review_status, clinician_name, clinician_comments, reviewed_at, created_at")
        .eq("user_id", user.id)
        .eq("patient_id", reviewPatientId)
        .order("created_at", { ascending: false });

      if (historyError) throw historyError;

      setReviewHistory((data ?? []) as ClinicianReview[]);
      setReviewMessage("Clinician review saved successfully.");
      setClinicianComments("");
      setReviewStatus("Pending");
    } catch (error) {
      console.error("Clinician review save failed:", error);
      setReviewError(getErrorMessage(error));
    } finally {
      setIsSavingReview(false);
    }
  }

  // Generate a patient report using the selected patient's saved Supabase data.
  async function downloadPatientReport(patient: Patient) {
    try {
      if (!userId) {
        throw new Error("You must be signed in to generate a report.");
      }

      const [
        { jsPDF },
        { data: measurementRows, error: measurementFetchError },
        { data: scanRows, error: scanFetchError },
        { data: latestReview, error: reviewFetchError },
      ] = await Promise.all([
        import("jspdf"),
        supabase
          .from("measurements")
          .select(
            "id, measurement_type, measurement_name, value, unit, notes, created_at"
          )
          .eq("user_id", userId)
          .eq("patient_id", patient.dbId)
          .order("created_at", { ascending: true }),
        supabase
          .from("case_files")
          .select("id, file_name, file_type, created_at")
          .eq("user_id", userId)
          .eq("patient_id", patient.dbId)
          .order("created_at", { ascending: true }),
        supabase
          .from("visits")
          .select("review_status, clinician_name, clinician_comments, reviewed_at, created_at")
          .eq("user_id", userId)
          .eq("patient_id", patient.dbId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);

      if (measurementFetchError) throw measurementFetchError;
      if (scanFetchError) throw scanFetchError;
      if (reviewFetchError) throw reviewFetchError;

      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const left = 18;
      const right = pageWidth - 18;
      const contentWidth = right - left;
      let y = 22;

      function ensureSpace(requiredHeight: number) {
        if (y + requiredHeight > pageHeight - 24) {
          doc.addPage();
          y = 22;
        }
      }

      function addSectionHeading(heading: string) {
        ensureSpace(18);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(13);
        doc.setTextColor(20, 35, 63);
        doc.text(heading, left, y);
        y += 7;
        doc.setDrawColor(200, 210, 220);
        doc.line(left, y, right, y);
        y += 7;
      }

      // Keep long labels on their own line so values never collide or wrap
      // into confusing fragments (especially 3D measurement names).
      function addRecordHeading(heading: string) {
        const lines = doc.splitTextToSize(heading, contentWidth);
        ensureSpace(lines.length * 5 + 2);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.5);
        doc.setTextColor(45, 58, 76);
        doc.text(lines, left, y);
        y += lines.length * 5 + 2;
      }

      function addLine(label: string, value: string) {
        const labelWidth = 43;
        doc.setFontSize(9.5);
        const labelLines = doc.splitTextToSize(`${label}:`, labelWidth);
        const valueLines = doc.splitTextToSize(
          value || "Not recorded",
          contentWidth - labelWidth - 4
        );
        const lineCount = Math.max(labelLines.length, valueLines.length);
        ensureSpace(lineCount * 5 + 3);

        doc.setFont("helvetica", "bold");
        doc.setTextColor(65, 75, 90);
        doc.text(labelLines, left, y);

        doc.setFont("helvetica", "normal");
        doc.setTextColor(35, 45, 60);
        doc.text(valueLines, left + labelWidth + 4, y);
        y += lineCount * 5 + 3;
      }

      function addWrappedText(value: string, indent = 0) {
        const lines = doc.splitTextToSize(value, contentWidth - indent);
        ensureSpace(lines.length * 4.8 + 3);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(55, 65, 80);
        doc.text(lines, left + indent, y);
        y += lines.length * 4.8 + 3;
      }

      // Use saved measurements, scan uploads, and clinician reviews to
      // calculate latest activity. This is not a verified appointment date.
      const activityDates = [
        ...(measurementRows ?? []).map((row) => row.created_at),
        ...(scanRows ?? []).map((row) => row.created_at),
        ...(latestReview?.created_at ? [latestReview.created_at] : []),
      ]
        .filter((date): date is string => Boolean(date))
        .sort(
          (a, b) => new Date(b).getTime() - new Date(a).getTime()
        );
      const latestActivityDate = activityDates[0]
        ? formatDate(activityDates[0])
        : "No visit date recorded";

      // Header
      doc.setFont("helvetica", "bold");
      doc.setFontSize(20);
      doc.setTextColor(20, 35, 63);
      doc.text("ProsthoScan AI", left, y);
      y += 8;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(11);
      doc.setTextColor(80, 90, 105);
      doc.text("Patient Case Documentation Report", left, y);
      y += 7;

      doc.setDrawColor(20, 35, 63);
      doc.setLineWidth(0.6);
      doc.line(left, y, right, y);
      y += 10;

      addSectionHeading("1. Patient and Case Details");
      addLine("Patient name", patient.name);
      addLine("Patient ID", patient.id);
      addLine("Age", `${patient.age} years`);
      addLine("Condition", patient.condition);
      addLine("Case created", patient.date);
      addLine("Case status", patient.status);
      addLine("Latest activity", latestActivityDate);
      addLine("Report generated", new Date().toLocaleString("en-IN"));

      addSectionHeading("2. Saved Measurement Records");
      if (!measurementRows || measurementRows.length === 0) {
        addWrappedText("No measurement records are saved for this patient.");
      } else {
        measurementRows.forEach((item, index) => {
          const value =
            item.value === null || item.value === undefined
              ? "Value not recorded"
              : `${item.value} ${item.unit ?? ""}`.trim();
          addRecordHeading(
            `${index + 1}. ${item.measurement_name || "Measurement"}`
          );
          addLine("Type", item.measurement_type || "Not recorded");
          addLine("Value", value);
          addLine("Recorded", formatDate(item.created_at));
          if (
            item.measurement_type?.toLowerCase().includes("3d") ||
            item.unit?.toLowerCase().includes("model")
          ) {
            const calibrationStatus =
              item.unit?.toLowerCase().includes("model")
                ? "Not calibrated / original model units"
                : "Not recorded; verify calibration before interpreting units";
            addLine("Calibration", calibrationStatus);
          }
          if (item.notes?.trim()) {
            addWrappedText(`Notes: ${item.notes}`, 4);
          }
          y += 2;
        });
      }

      addSectionHeading("3. Uploaded Scan Files");
      if (!scanRows || scanRows.length === 0) {
        addWrappedText("No scan files are saved for this patient.");
      } else {
        scanRows.forEach((scan, index) => {
          addRecordHeading(`${index + 1}. ${scan.file_name}`);
          addLine("File type", scan.file_type || "Not recorded");
          addLine("Uploaded", formatDate(scan.created_at));
          y += 2;
        });
      }

      addSectionHeading("4. Clinician Review");
      addLine("Review status", latestReview?.review_status || "Pending");
      addLine("Clinician name", latestReview?.clinician_name || "Not recorded");
      addLine(
        "Review date",
        latestReview?.reviewed_at ? new Date(latestReview.reviewed_at).toLocaleString("en-IN") : "Not completed"
      );
      addWrappedText(
        `Clinician comments / follow-up: ${latestReview?.clinician_comments || "No comments recorded."}`
      );
      addWrappedText(
        latestReview?.review_status === "Reviewed"
          ? "A review entry was saved in this prototype by the named user. This PDF does not independently verify professional credentials, clinical correctness, or approval."
          : "This report contains the latest saved review status, if any. A pending or changes-required status is not an approval."
      );

      addSectionHeading("5. Important Scope and Limitations");
      addWrappedText(
        "This report is a documentation summary generated from information saved in the ProsthoScan AI prototype. It does not independently verify the accuracy, completeness, or clinical suitability of patient information, measurements, or scan files."
      );
      addWrappedText(
        "The latest activity date is based on the most recent saved measurement, scan upload, or clinician review. It is an activity reference, not a confirmed appointment date."
      );
      addWrappedText(
        "3D scan measurements may be expressed in original model units unless the scan has been calibrated. A value stored in model units is not automatically millimetres. Calibration status must be confirmed before interpreting the measurement."
      );
      addWrappedText(
        "This report is not a diagnosis, clinical assessment, prescription, or guarantee of prosthetic suitability or fit. All measurements and records must be reviewed by a qualified prosthetist or clinician before any clinical use."
      );
      // The prototype/data-use notice is included in the footer on every page.

      // Add a footer to every page.
      const totalPages = doc.getNumberOfPages();
      for (let page = 1; page <= totalPages; page += 1) {
        doc.setPage(page);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(125, 130, 140);
        doc.text(
          "ProsthoScan AI · Prototype documentation · Not for standalone clinical decision-making",
          left,
          pageHeight - 10,
          { maxWidth: contentWidth }
        );
        doc.text(`${page} / ${totalPages}`, right, pageHeight - 10, {
          align: "right",
        });
      }

      doc.save(`ProsthoScan-${patient.id}-report.pdf`);
    } catch (error) {
      console.error("PDF generation failed:", error);
      alert(
        `Unable to generate the PDF report.\n\n${getErrorMessage(error)}`
      );
    }
  }

  // Load measurement history for the signed-in clinic user.
  useEffect(() => {
    let active = true;

    async function loadMeasurements() {
      if (!userId) {
        setMeasurements([]);
        return;
      }

      setIsLoadingMeasurements(true);
      setMeasurementError("");

      const { data, error } = await supabase
        .from("measurements")
        .select("id, patient_id, measurement_type, measurement_name, value, unit, notes, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (!active) return;

      if (error) {
        setMeasurementError(getErrorMessage(error));
      } else {
        setMeasurements((data ?? []) as Measurement[]);
      }
      setIsLoadingMeasurements(false);
    }

    void loadMeasurements();
    return () => {
      active = false;
    };
  }, [userId]);

  async function saveMeasurements(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMeasurementMessage("");
    setMeasurementError("");

    if (!measurementPatientId) {
      setMeasurementError("Please select a patient case.");
      return;
    }

    const entries = [
      { name: "Length", raw: lengthValue },
      { name: "Circumference", raw: circumferenceValue },
      { name: "Width", raw: widthValue },
    ].filter((entry) => entry.raw.trim() !== "");

    if (entries.length === 0) {
      setMeasurementError("Enter at least one measurement value.");
      return;
    }

    if (entries.some((entry) => !Number.isFinite(Number(entry.raw)) || Number(entry.raw) <= 0)) {
      setMeasurementError("Measurement values must be positive numbers.");
      return;
    }

    setIsSavingMeasurements(true);
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) throw new Error("Your session has expired. Please sign in again.");

      const rows = entries.map((entry) => ({
        patient_id: measurementPatientId,
        visit_id: measurementVisitId || null,
        user_id: user.id,
        measurement_type: "Manual",
        measurement_name: entry.name,
        value: Number(entry.raw),
        unit: "mm",
        notes: measurementNotes.trim() || null,
      }));

      const { error } = await supabase.from("measurements").insert(rows);
      if (error) throw error;

      const { data: refreshed, error: refreshError } = await supabase
        .from("measurements")
        .select("id, patient_id, measurement_type, measurement_name, value, unit, notes, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (refreshError) throw refreshError;
      setMeasurements((refreshed ?? []) as Measurement[]);
      setLengthValue("");
      setCircumferenceValue("");
      setWidthValue("");
      setMeasurementNotes("");
      setMeasurementMessage(`${entries.length} measurement${entries.length === 1 ? "" : "s"} saved successfully.`);
    } catch (error) {
      setMeasurementError(getErrorMessage(error));
    } finally {
      setIsSavingMeasurements(false);
    }
  }

  async function deleteMeasurement(measurementId: string) {
    const confirmed = window.confirm("Delete this measurement record?");
    if (!confirmed) return;

    const { error } = await supabase
      .from("measurements")
      .delete()
      .eq("id", measurementId)
      .eq("user_id", userId);

    if (error) {
      setMeasurementError(getErrorMessage(error));
      return;
    }

    setMeasurements((current) => current.filter((item) => item.id !== measurementId));
    setMeasurementMessage("Measurement deleted.");
  }

  // Authentication loading screen.
  if (isCheckingAuth) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f5f7fb] p-5">
        <div className="rounded-2xl bg-white px-8 py-10 text-center shadow-sm">
          <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-cyan-600" />
          <p className="font-semibold text-slate-800">
            Checking your session...
          </p>
        </div>
      </main>
    );
  }

  // Login screen.
  if (!userId) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f5f7fb] p-5">
        <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
          <div className="mb-7 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-400 text-2xl font-bold text-[#14233f]">
              P
            </div>

            <div>
              <h1 className="text-xl font-bold text-[#14233f]">
                ProsthoScan AI
              </h1>
              <p className="text-xs tracking-wide text-slate-500">
                CLINIC WORKSPACE
              </p>
            </div>
          </div>

          <h2 className="text-2xl font-bold text-slate-900">
            Welcome back
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            Sign in with the email and password registered in Supabase
            Authentication.
          </p>

          <form onSubmit={handleLogin} className="mt-7 space-y-4">
            <label className="block text-sm font-medium text-slate-700">
              Email address
              <input
                type="email"
                autoComplete="email"
                required
                value={loginEmail}
                onChange={(event) => setLoginEmail(event.target.value)}
                placeholder="clinic@example.com"
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-cyan-500"
              />
            </label>

            <label className="block text-sm font-medium text-slate-700">
              Password
              <input
                type="password"
                autoComplete="current-password"
                required
                value={loginPassword}
                onChange={(event) => setLoginPassword(event.target.value)}
                placeholder="Enter your password"
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-cyan-500"
              />
            </label>

            {authMessage && (
              <p
                role="alert"
                className="whitespace-pre-wrap rounded-xl bg-red-50 p-3 text-sm text-red-700"
              >
                {authMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={isSigningIn}
              className="w-full rounded-xl bg-[#14233f] px-5 py-3 font-semibold text-white transition hover:bg-[#203b66] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSigningIn ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="mt-6 text-center text-xs leading-5 text-slate-400">
            Prototype environment. Use fictional patient data only.
          </p>
        </section>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f7fb] text-slate-800">
      <div className="flex min-h-screen">
        {/* SIDEBAR */}
        <aside className="hidden w-64 shrink-0 flex-col bg-[#14233f] text-white md:flex">
          <div className="border-b border-white/10 px-7 py-7">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-400 text-xl font-bold text-[#14233f]">
                P
              </div>

              <div>
                <h1 className="text-lg font-bold">ProsthoScan</h1>
                <p className="text-xs text-slate-400">
                  AI CLINIC PLATFORM
                </p>
              </div>
            </div>
          </div>

          <div className="px-5 py-6">
            <p className="mb-4 px-3 text-xs font-semibold uppercase tracking-widest text-slate-400">
              Workspace
            </p>

            <nav className="space-y-2">
              {navigation.map((item, index) => (
                <button
                  key={item}
                  onClick={() => setActivePage(item)}
                  className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm transition ${
                    activePage === item
                      ? "bg-cyan-400 font-semibold text-[#14233f]"
                      : "text-slate-300 hover:bg-white/10"
                  }`}
                >
                  <span className="text-lg">
                    {["⌂", "♙", "▣", "▤", "⇄", "◇", "▧", "▦"][index]}
                  </span>
                  {item}
                </button>
              ))}
            </nav>
          </div>

          <div className="mt-auto p-5">
            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <p className="text-sm font-semibold">Demo environment</p>
              <p className="mt-1 text-xs leading-5 text-slate-400">
                Fictional sample records. Not for clinical use.
              </p>
            </div>
          </div>
        </aside>

        {/* MAIN CONTENT */}
        <main className="min-w-0 flex-1">
          {/* TOP BAR */}
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-5 md:px-9">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                {activePage}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Prosthetic clinic management workspace
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="hidden max-w-[220px] truncate text-xs text-slate-500 sm:inline">
                {userEmail}
              </span>

              <span className="rounded-full bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700">
                DEMO MODE
              </span>

              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Sign out
              </button>
            </div>
          </header>

          <div className="p-5 md:p-9">
            {/* MOBILE NAVIGATION */}
            <div className="mb-6 flex gap-2 overflow-x-auto md:hidden">
              {navigation.map((item) => (
                <button
                  key={item}
                  onClick={() => setActivePage(item)}
                  className={`shrink-0 rounded-lg px-3 py-2 text-xs font-medium ${
                    activePage === item
                      ? "bg-[#14233f] text-white"
                      : "bg-white text-slate-600"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>

            {patientError && (
              <div
                role="alert"
                className="mb-6 whitespace-pre-wrap rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              >
                <p className="font-semibold">
                  Patient database message
                </p>
                <p className="mt-2">{patientError}</p>
              </div>
            )}

            {/* OVERVIEW */}
            {activePage === "Overview" && (
              <>
                <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="text-2xl font-bold text-slate-900">
                      Clinic Overview
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      Monitor cases, measurements and documentation.
                    </p>
                  </div>

                  <button
                    onClick={() => setShowModal(true)}
                    className="rounded-xl bg-[#14233f] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#203b66]"
                  >
                    + New Patient Case
                  </button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {[
                    { label: "Total Patients", value: patients.length, icon: "♙", color: "bg-blue-50 text-blue-700" },
                    { label: "Active Cases", value: patients.filter((p) => p.status !== "Completed").length, icon: "◷", color: "bg-cyan-50 text-cyan-700" },
                    { label: "Completed Cases", value: patients.filter((p) => p.status === "Completed").length, icon: "✓", color: "bg-green-50 text-green-700" },
                    { label: "Total Visits", value: dashboardStats.totalVisits, icon: "▣", color: "bg-indigo-50 text-indigo-700" },
                    { label: "Pending Reviews", value: dashboardStats.pendingReviews, icon: "!", color: "bg-amber-50 text-amber-700" },
                    { label: "Uploaded Scan Files", value: dashboardStats.uploadedScans, icon: "◇", color: "bg-violet-50 text-violet-700" },
                    { label: "Saved Measurements", value: measurements.length, icon: "▤", color: "bg-teal-50 text-teal-700" },
                    { label: "Published Products", value: dashboardStats.publishedProducts, icon: "▦", color: "bg-rose-50 text-rose-700" },
                  ].map((stat) => (
                    <div key={stat.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-slate-500">{stat.label}</p>
                        <span className={`flex h-10 w-10 items-center justify-center rounded-xl text-lg font-bold ${stat.color}`}>{stat.icon}</span>
                      </div>
                      <p className="mt-4 text-3xl font-bold text-slate-900">
                        {isLoadingDashboardStats && !["Total Patients", "Active Cases", "Completed Cases", "Saved Measurements"].includes(stat.label) ? "…" : stat.value}
                      </p>
                    </div>
                  ))}
                </div>

                {dashboardStatsError && (
                  <p role="alert" className="mt-4 whitespace-pre-wrap rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                    Some dashboard counts could not be loaded: {dashboardStatsError}
                  </p>
                )}

                <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-slate-900">Measurement Activity</h3>
                      <p className="mt-1 text-sm text-slate-500">Saved measurement records over the last six months.</p>
                    </div>
                    <button type="button" onClick={() => setActivePage("Measurements")} className="text-sm font-semibold text-cyan-700 hover:underline">
                      View measurements →
                    </button>
                  </div>
                  {(() => {
                    const months = Array.from({ length: 6 }, (_, index) => {
                      const date = new Date();
                      date.setDate(1);
                      date.setMonth(date.getMonth() - (5 - index));
                      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
                      return { key, label: date.toLocaleDateString("en-IN", { month: "short" }), count: 0 };
                    });
                    measurements.forEach((item) => {
                      const date = new Date(item.created_at);
                      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
                      const month = months.find((entry) => entry.key === key);
                      if (month) month.count += 1;
                    });
                    const maxCount = Math.max(1, ...months.map((month) => month.count));
                    return (
                      <div className="grid grid-cols-6 items-end gap-3 pt-3">
                        {months.map((month) => (
                          <div key={month.key} className="flex flex-col items-center gap-2">
                            <span className="text-xs font-semibold text-slate-600">{month.count}</span>
                            <div className="flex h-32 w-full items-end rounded-lg bg-slate-50 p-1">
                              <div className="w-full rounded-md bg-cyan-500 transition-all" style={{ height: `${Math.max(month.count > 0 ? 8 : 2, (month.count / maxCount) * 100)}%` }} />
                            </div>
                            <span className="text-xs text-slate-500">{month.label}</span>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                  <p className="mt-4 text-xs text-slate-400">Counts are based on saved records in this signed-in account; this chart is for operational tracking, not clinical interpretation.</p>
                </section>

                <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
                  <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-slate-900">
                        Recent Patient Cases
                      </h3>
                      <p className="mt-1 text-sm text-slate-500">
                        Latest activity in your clinic.
                      </p>
                    </div>

                    <button
                      onClick={() => setActivePage("Patient Records")}
                      className="text-sm font-semibold text-cyan-700 hover:underline"
                    >
                      View all →
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[650px] text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
                          <th className="pb-4">Patient</th>
                          <th className="pb-4">Case ID</th>
                          <th className="pb-4">Condition</th>
                          <th className="pb-4">Date</th>
                          <th className="pb-4">Status</th>
                        </tr>
                      </thead>

                      <tbody>
                        {isLoadingPatients && (
                          <tr>
                            <td
                              colSpan={5}
                              className="py-6 text-center text-slate-500"
                            >
                              Loading patient records...
                            </td>
                          </tr>
                        )}

                        {!isLoadingPatients && patients.length === 0 && (
                          <tr>
                            <td
                              colSpan={5}
                              className="py-6 text-center text-slate-500"
                            >
                              No patient cases yet.
                            </td>
                          </tr>
                        )}

                        {patients.slice(0, 5).map((patient) => (
                          <tr
                            key={patient.id}
                            onClick={() => setSelectedPatient(patient)}
                            className="cursor-pointer border-b border-slate-100 last:border-0 hover:bg-slate-50"
                          >
                            <td className="py-4 font-semibold">
                              {patient.name}
                            </td>
                            <td className="py-4 text-slate-500">
                              {patient.id}
                            </td>
                            <td className="py-4 text-slate-500">
                              {patient.condition}
                            </td>
                            <td className="py-4 text-slate-500">
                              {patient.date}
                            </td>
                            <td className="py-4">
                              <Status status={patient.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="mt-8">
                  <h3 className="mb-4 font-bold text-slate-900">
                    Platform Workflow
                  </h3>

                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                      [
                        "01",
                        "Patient Registration",
                        "Create and manage patient case records.",
                      ],
                      [
                        "02",
                        "Measurements",
                        "Record manual clinical measurements.",
                      ],
                      [
                        "03",
                        "Scan Import",
                        "Import and inspect 3D scan files.",
                      ],
                      [
                        "04",
                        "Quality Review",
                        "Review documentation and quality flags.",
                      ],
                    ].map(([number, title, description]) => (
                      <div
                        key={number}
                        className="rounded-2xl border border-slate-200 bg-white p-5"
                      >
                        <p className="text-sm font-bold text-cyan-700">
                          STEP {number}
                        </p>
                        <h4 className="mt-3 font-bold">{title}</h4>
                        <p className="mt-2 text-sm leading-6 text-slate-500">
                          {description}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}

            {/* PATIENT RECORDS */}
            {activePage === "Patient Records" && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 md:p-7">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-bold">
                      Patient Records
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      Search and manage demo patient cases.
                    </p>
                  </div>

                  <button
                    onClick={() => setShowModal(true)}
                    className="rounded-xl bg-[#14233f] px-4 py-3 text-sm font-semibold text-white"
                  >
                    + Add Patient
                  </button>
                </div>

                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search patient name, ID or condition..."
                  className="mb-6 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-cyan-500"
                />

                {isLoadingPatients && (
                  <p className="mb-4 text-sm text-slate-500">
                    Loading patient records from Supabase...
                  </p>
                )}

                <div className="space-y-3">
                  {filteredPatients.map((patient) => (
                    <button
                      key={patient.id}
                      onClick={() => setSelectedPatient(patient)}
                      className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-left hover:bg-slate-50"
                    >
                      <div>
                        <p className="font-semibold">{patient.name}</p>
                        <p className="mt-1 text-sm text-slate-500">
                          {patient.id} · {patient.condition}
                        </p>
                      </div>

                      <Status status={patient.status} />
                    </button>
                  ))}

                  {!isLoadingPatients &&
                    filteredPatients.length === 0 && (
                      <p className="py-8 text-center text-sm text-slate-500">
                        No patient records found. Create your first case
                        to get started.
                      </p>
                    )}
                </div>
              </section>
            )}

            {/* VISIT MANAGEMENT */}
            {activePage === "Visits" && (
              <div className="space-y-6">
                <section className="max-w-3xl rounded-2xl border border-slate-200 bg-white p-6">
                  <h3 className="text-xl font-bold">Create Patient Visit</h3>
                  <p className="mt-2 text-sm text-slate-500">Create a dated visit record. Measurements and scan uploads can then be linked to it.</p>
                  {patients.length === 0 ? (
                    <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Create a patient case first.</p>
                  ) : (
                    <form onSubmit={createVisit} className="mt-5 space-y-4">
                      <label className="block text-sm font-medium">Patient case
                        <select required value={visitPatientId} onChange={(event) => setVisitPatientId(event.target.value)}
                          className="mt-2 w-full rounded-xl border border-slate-200 p-3">
                          <option value="">Select patient</option>
                          {patients.map((patient) => <option key={patient.dbId} value={patient.dbId}>{patient.id} — {patient.name}</option>)}
                        </select>
                      </label>
                      <label className="block text-sm font-medium">Visit date
                        <input required type="date" value={visitDate} onChange={(event) => setVisitDate(event.target.value)}
                          className="mt-2 w-full rounded-xl border border-slate-200 p-3" />
                      </label>
                      <label className="block text-sm font-medium">Visit notes (optional)
                        <textarea rows={3} maxLength={2000} value={visitNotes} onChange={(event) => setVisitNotes(event.target.value)}
                          placeholder="e.g. Initial assessment documentation, follow-up, scan review..."
                          className="mt-2 w-full rounded-xl border border-slate-200 p-3" />
                      </label>
                      {visitError && <p role="alert" className="whitespace-pre-wrap rounded-xl bg-red-50 p-3 text-sm text-red-700">{visitError}</p>}
                      {visitMessage && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-700">{visitMessage}</p>}
                      <button type="submit" disabled={isSavingVisit} className="rounded-xl bg-[#14233f] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">
                        {isSavingVisit ? "Saving..." : "Create Visit"}
                      </button>
                    </form>
                  )}
                </section>
                <section className="rounded-2xl border border-slate-200 bg-white p-6">
                  <h3 className="text-xl font-bold">Visit History</h3>
                  <p className="mt-1 text-sm text-slate-500">Visits for the selected patient case.</p>
                  <label className="mt-4 block text-sm font-medium">Patient case
                    <select value={visitPatientId} onChange={(event) => setVisitPatientId(event.target.value)}
                      className="mt-2 w-full max-w-xl rounded-xl border border-slate-200 p-3">
                      <option value="">Select patient</option>
                      {patients.map((patient) => <option key={patient.dbId} value={patient.dbId}>{patient.id} — {patient.name}</option>)}
                    </select>
                  </label>
                  {isLoadingVisits ? <p className="mt-4 text-sm text-slate-500">Loading visits...</p> :
                    visits.length === 0 ? <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No visits recorded for this case yet.</p> :
                    <div className="mt-4 space-y-3">{visits.map((visit) => (
                      <div key={visit.id} className="rounded-xl border border-slate-200 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold text-slate-800">{formatDate(visit.visit_date || visit.created_at)}</p>
                          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">{visit.review_status || "Pending"}</span>
                        </div>
                        <p className="mt-2 text-sm text-slate-600">{visit.notes || "No visit notes recorded."}</p>
                        {visit.clinician_name && <p className="mt-2 text-xs text-slate-500">Clinician: {visit.clinician_name}</p>}
                      </div>
                    ))}</div>}
                </section>
              </div>
            )}

            {/* MEASUREMENTS */}
            {activePage === "Measurements" && (
              <div className="space-y-6">
                <section className="max-w-3xl rounded-2xl border border-slate-200 bg-white p-6">
                  <h3 className="text-xl font-bold">Record Manual Measurements</h3>
                  <p className="mb-6 mt-2 text-sm text-slate-500">
                    Save documentation measurements against a patient case. Values are stored in millimetres (mm).
                  </p>

                  <form onSubmit={saveMeasurements} className="space-y-4">
                    <label className="block text-sm font-medium">
                      Patient case
                      <select
                        required
                        value={measurementPatientId}
                        onChange={(event) => { setMeasurementPatientId(event.target.value); setMeasurementVisitId(""); }}
                        className="mt-2 w-full rounded-xl border border-slate-200 p-3"
                      >
                        <option value="">Select patient</option>
                        {patients.map((patient) => (
                          <option key={patient.dbId} value={patient.dbId}>
                            {patient.id} — {patient.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block text-sm font-medium">
                      Link to visit (optional)
                      <select value={measurementVisitId} onChange={(event) => setMeasurementVisitId(event.target.value)}
                        className="mt-2 w-full rounded-xl border border-slate-200 p-3">
                        <option value="">No specific visit</option>
                        {visits.filter((visit) => visit.patient_id === measurementPatientId).map((visit) => (
                          <option key={visit.id} value={visit.id}>
                            {formatDate(visit.visit_date || visit.created_at)} — {visit.notes || "Clinic visit"}
                          </option>
                        ))}
                      </select>
                      <span className="mt-1 block text-xs text-slate-400">Create or select visits in the Visits section first.</span>
                    </label>

                    <div className="grid gap-4 sm:grid-cols-3">
                      <label className="block text-sm font-medium">
                        Length (mm)
                        <input type="number" min="0.01" step="0.01" value={lengthValue}
                          onChange={(event) => setLengthValue(event.target.value)}
                          placeholder="e.g. 120" className="mt-2 w-full rounded-xl border border-slate-200 p-3" />
                      </label>
                      <label className="block text-sm font-medium">
                        Circumference (mm)
                        <input type="number" min="0.01" step="0.01" value={circumferenceValue}
                          onChange={(event) => setCircumferenceValue(event.target.value)}
                          placeholder="e.g. 280" className="mt-2 w-full rounded-xl border border-slate-200 p-3" />
                      </label>
                      <label className="block text-sm font-medium">
                        Width (mm)
                        <input type="number" min="0.01" step="0.01" value={widthValue}
                          onChange={(event) => setWidthValue(event.target.value)}
                          placeholder="e.g. 85" className="mt-2 w-full rounded-xl border border-slate-200 p-3" />
                      </label>
                    </div>

                    <label className="block text-sm font-medium">
                      Notes (optional)
                      <textarea value={measurementNotes} onChange={(event) => setMeasurementNotes(event.target.value)}
                        maxLength={1000} rows={3} placeholder="Add documentation notes..."
                        className="mt-2 w-full rounded-xl border border-slate-200 p-3" />
                    </label>

                    {measurementError && (
                      <p role="alert" className="whitespace-pre-wrap rounded-xl bg-red-50 p-3 text-sm text-red-700">{measurementError}</p>
                    )}
                    {measurementMessage && (
                      <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-700">{measurementMessage}</p>
                    )}

                    <button type="submit" disabled={isSavingMeasurements || patients.length === 0}
                      className="rounded-xl bg-[#14233f] px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
                      {isSavingMeasurements ? "Saving..." : "Save Measurements"}
                    </button>
                  </form>
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-6">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-bold">Measurement History</h3>
                      <p className="mt-1 text-sm text-slate-500">Saved records for your clinic account.</p>
                    </div>
                    <button type="button" onClick={() => setActivePage("Patient Records")}
                      className="text-sm font-semibold text-cyan-700 hover:underline">View patients</button>
                  </div>

                  {isLoadingMeasurements && <p className="py-4 text-sm text-slate-500">Loading measurements...</p>}
                  {!isLoadingMeasurements && measurements.length === 0 && (
                    <p className="py-8 text-center text-sm text-slate-500">No measurements saved yet.</p>
                  )}
                  {measurements.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[650px] text-left text-sm">
                        <thead><tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
                          <th className="pb-3">Patient</th><th className="pb-3">Measurement</th>
                          <th className="pb-3">Value</th><th className="pb-3">Date</th><th className="pb-3">Action</th>
                        </tr></thead>
                        <tbody>
                          {measurements.map((item) => {
                            const patient = patients.find((p) => p.dbId === item.patient_id);
                            return (
                              <tr key={item.id} className="border-b border-slate-100 last:border-0">
                                <td className="py-3">{patient ? `${patient.name} (${patient.id})` : "Patient record"}</td>
                                <td className="py-3">{item.measurement_name}</td>
                                <td className="py-3 font-semibold">{item.value ?? "—"} {item.unit ?? "mm"}</td>
                                <td className="py-3 text-slate-500">{formatDate(item.created_at)}</td>
                                <td className="py-3">
                                  <button type="button" onClick={() => void deleteMeasurement(item.id)}
                                    className="text-xs font-semibold text-red-600 hover:underline">Delete</button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
                <p className="text-xs leading-5 text-slate-400">
                  Prototype documentation only. Measurements are not clinically validated and must not be used by this software to diagnose, prescribe, or determine prosthetic fit.
                </p>
              </div>
            )}

            {/* MEASUREMENT COMPARISON & QUALITY CHECKS */}
            {activePage === "Comparison & QA" && (
              userId ? (
                <MeasurementComparison userId={userId} patients={patients} />
              ) : (
                <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                  Sign in to view measurement comparison and quality checks.
                </div>
              )
            )}

            {/* SCAN LIBRARY */}
            {activePage === "Scan Library" && (
              <ScanLibrary
                userId={userId}
                patients={patients}
                visits={visits}
              />
            )}

            {/* PRODUCT CATALOGUE */}
            {activePage === "Product Catalogue" && (
              <ProductCatalogue />
            )}

            {/* REPORTS AND CLINICIAN REVIEW */}
            {activePage === "Reports" && (
              <div className="space-y-6">
                <section className="rounded-2xl border border-slate-200 bg-white p-6 md:p-7">
                  <h3 className="text-xl font-bold">Clinician Review</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    Select a patient case, review its saved documentation, and record a clinician review entry.
                    Each save is stored as a dated visit record so previous review entries remain available.
                  </p>

                  {patients.length === 0 ? (
                    <p className="mt-6 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                      Create a patient case before adding a review.
                    </p>
                  ) : (
                    <>
                      <form onSubmit={saveClinicianReview} className="mt-6 space-y-4">
                        <label className="block text-sm font-medium">
                          Patient case
                          <select
                            required
                            value={reviewPatientId}
                            onChange={(event) => {
                              setReviewPatientId(event.target.value);
                              setReviewMessage("");
                              setReviewError("");
                            }}
                            className="mt-2 w-full rounded-xl border border-slate-200 p-3"
                          >
                            {patients.map((patient) => (
                              <option key={patient.dbId} value={patient.dbId}>
                                {patient.id} — {patient.name}
                              </option>
                            ))}
                          </select>
                        </label>

                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                          <p className="text-sm font-semibold text-slate-800">Selected case documentation</p>
                          {(() => {
                            const selected = patients.find((patient) => patient.dbId === reviewPatientId);
                            const patientMeasurements = measurements.filter((item) => item.patient_id === reviewPatientId);
                            return (
                              <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                                <p><span className="text-slate-500">Patient:</span> {selected?.name || "—"}</p>
                                <p><span className="text-slate-500">Case ID:</span> {selected?.id || "—"}</p>
                                <p><span className="text-slate-500">Condition:</span> {selected?.condition || "—"}</p>
                                <p><span className="text-slate-500">Saved measurements:</span> {patientMeasurements.length}</p>
                              </div>
                            );
                          })()}
                          <p className="mt-3 text-xs text-slate-500">
                            Open Scan Library to inspect the case's uploaded 3D files before recording your review.
                          </p>
                          <button type="button" onClick={() => setActivePage("Scan Library")}
                            className="mt-3 text-sm font-semibold text-cyan-700 hover:underline">
                            Open Scan Library →
                          </button>
                        </div>

                        <label className="block text-sm font-medium">
                          Review status
                          <select value={reviewStatus} onChange={(event) => setReviewStatus(event.target.value)}
                            className="mt-2 w-full rounded-xl border border-slate-200 p-3">
                            <option value="Pending">Pending</option>
                            <option value="Reviewed">Reviewed</option>
                            <option value="Requires Changes">Requires Changes</option>
                          </select>
                        </label>

                        <label className="block text-sm font-medium">
                          Clinician name {reviewStatus !== "Pending" && <span className="text-red-600">*</span>}
                          <input value={clinicianName} onChange={(event) => setClinicianName(event.target.value)}
                            maxLength={120} placeholder="Enter reviewing clinician's name"
                            className="mt-2 w-full rounded-xl border border-slate-200 p-3" />
                        </label>

                        <label className="block text-sm font-medium">
                          Clinician comments / follow-up
                          <textarea value={clinicianComments} onChange={(event) => setClinicianComments(event.target.value)}
                            maxLength={2000} rows={4} placeholder="Record observations, missing documentation, or follow-up required..."
                            className="mt-2 w-full rounded-xl border border-slate-200 p-3" />
                        </label>

                        {reviewError && <p role="alert" className="whitespace-pre-wrap rounded-xl bg-red-50 p-3 text-sm text-red-700">{reviewError}</p>}
                        {reviewMessage && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-700">{reviewMessage}</p>}

                        <button type="submit" disabled={isSavingReview || isLoadingReview}
                          className="rounded-xl bg-[#14233f] px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
                          {isSavingReview ? "Saving review..." : "Save Review"}
                        </button>
                      </form>

                      <div className="mt-8 border-t border-slate-200 pt-6">
                        <h4 className="font-bold text-slate-900">Review History</h4>
                        {isLoadingReview && <p className="mt-3 text-sm text-slate-500">Loading review history...</p>}
                        {!isLoadingReview && reviewHistory.length === 0 && (
                          <p className="mt-3 text-sm text-slate-500">No review entries saved for this case yet.</p>
                        )}
                        <div className="mt-3 space-y-3">
                          {reviewHistory.map((review) => (
                            <article key={review.id} className="rounded-xl border border-slate-200 p-4">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="font-semibold">{review.review_status || "Pending"}</p>
                                <span className="text-xs text-slate-500">{formatDate(review.created_at)}</span>
                              </div>
                              <p className="mt-2 text-sm text-slate-600">Clinician: {review.clinician_name || "Not recorded"}</p>
                              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{review.clinician_comments || "No comments recorded."}</p>
                              {review.reviewed_at && <p className="mt-2 text-xs text-slate-400">Marked on {new Date(review.reviewed_at).toLocaleString("en-IN")}</p>}
                            </article>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-6 md:p-7">
                  <h3 className="text-xl font-bold">Patient Reports</h3>
                  <p className="mt-2 text-sm text-slate-500">
                    Download a documentation report containing saved measurements, uploaded scan metadata, and the latest saved clinician review.
                  </p>
                  <div className="mt-6 space-y-3">
                    {patients.map((patient) => (
                      <div key={patient.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
                        <div>
                          <p className="font-semibold">{patient.name}</p>
                          <p className="text-sm text-slate-500">{patient.id} · {patient.condition}</p>
                        </div>
                        <button type="button" onClick={() => void downloadPatientReport(patient)}
                          className="rounded-lg bg-[#14233f] px-3 py-2 text-xs font-semibold text-white hover:bg-[#203b66]">
                          Download PDF
                        </button>
                      </div>
                    ))}
                    {patients.length === 0 && <p className="py-5 text-sm text-slate-500">No patient cases available.</p>}
                  </div>
                </section>

                <p className="text-xs leading-5 text-slate-400">
                  Review entries are user-entered prototype records. The system does not verify clinician identity or credentials, and saving a review is not a substitute for professional clinical judgement or approval.
                </p>
              </div>
            )}

            <footer className="mt-10 border-t border-slate-200 pt-5 text-center text-xs text-slate-400">
              ProsthoScan AI · Prototype Demonstration · Fictional data only
            </footer>
          </div>
        </main>
      </div>

      {/* ADD PATIENT MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-6 flex items-center justify-between">
              <h3 className="text-xl font-bold">
                New Patient Case
              </h3>

              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-xl text-slate-400 hover:text-slate-900"
              >
                ×
              </button>
            </div>

            <div className="space-y-4">
              <label className="block text-sm font-medium">
                Patient name
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Enter fictional patient name"
                  className="mt-2 w-full rounded-xl border border-slate-200 p-3 outline-none focus:border-cyan-500"
                />
              </label>

              <label className="block text-sm font-medium">
                Age
                <input
                  value={age}
                  onChange={(event) => setAge(event.target.value)}
                  type="number"
                  min="1"
                  max="120"
                  placeholder="Enter age"
                  className="mt-2 w-full rounded-xl border border-slate-200 p-3 outline-none focus:border-cyan-500"
                />
              </label>

              <label className="block text-sm font-medium">
                Prosthetic condition
                <input
                  value={condition}
                  onChange={(event) =>
                    setCondition(event.target.value)
                  }
                  placeholder="e.g. Below-knee prosthesis"
                  className="mt-2 w-full rounded-xl border border-slate-200 p-3 outline-none focus:border-cyan-500"
                />
              </label>

              <button
                type="button"
                onClick={addPatient}
                disabled={isSavingPatient}
                className="w-full rounded-xl bg-[#14233f] py-3 font-semibold text-white hover:bg-[#203b66] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSavingPatient ? "Saving..." : "Create Patient Case"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PATIENT DETAILS MODAL */}
      {selectedPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold">Patient Details</h3>

              <button
                type="button"
                onClick={() => setSelectedPatient(null)}
                className="text-xl text-slate-400"
              >
                ×
              </button>
            </div>

            <div className="mt-6 space-y-4 text-sm">
              <Detail label="Name" value={selectedPatient.name} />
              <Detail label="Patient ID" value={selectedPatient.id} />
              <Detail
                label="Age"
                value={`${selectedPatient.age} years`}
              />
              <Detail
                label="Condition"
                value={selectedPatient.condition}
              />
              <Detail label="Created" value={selectedPatient.date} />

              <div>
                <p className="text-slate-500">Status</p>
                <div className="mt-2">
                  <Status status={selectedPatient.status} />
                </div>
              </div>
            </div>

            <p className="mt-6 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">
              Prototype record only. This software does not make
              clinical decisions or guarantee prosthetic fit.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function Status({ status }: { status: string }) {
  const styles: Record<string, string> = {
    Completed: "bg-green-50 text-green-700",
    "In progress": "bg-blue-50 text-blue-700",
    "Review pending": "bg-amber-50 text-amber-700",
  };

  return (
    <span
      className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${
        styles[status] || "bg-slate-100 text-slate-600"
      }`}
    >
      {status}
    </span>
  );
}

function Detail({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex justify-between gap-4 border-b border-slate-100 pb-3">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-semibold">{value}</span>
    </div>
  );
}
