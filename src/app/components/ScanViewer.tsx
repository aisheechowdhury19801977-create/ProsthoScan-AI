
"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { PLYLoader } from "three/examples/jsm/loaders/PLYLoader.js";
import { supabase } from "@/lib/supabase";

type ScanViewerProps = {
  file: File;
  patientId: string;
  userId: string;
  scanId: string;
  visitId: string | null;
};

type ModelInfo = {
  vertices: number;
  triangles: number;
  width: number;
  height: number;
  depth: number;
  fileSize: string;
  format: string;
};

type MeasurementRecord = {
  id: string;
  label: string;
  distance: number;
};

export default function ScanViewer({
  file,
  patientId,
  userId,
  scanId,
  visitId,
}: ScanViewerProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const modelRef = useRef<THREE.Object3D | null>(null);
  const resetViewRef = useRef<(() => void) | null>(null);
  const clearMeasurementsRef = useRef<(() => void) | null>(null);
  const measureModeRef = useRef(false);
  const measurementCounterRef = useRef(0);

  const [wireframe, setWireframe] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modelInfo, setModelInfo] = useState<ModelInfo | null>(null);

  const [measureMode, setMeasureMode] = useState(false);
  const [measurementDistance, setMeasurementDistance] =
    useState<number | null>(null);

  const [measurementHistory, setMeasurementHistory] =
    useState<MeasurementRecord[]>([]);

  const [measurementHint, setMeasurementHint] = useState(
    "Enable Measure Distance and select two points on the model."
  );

  const [isSavingMeasurement, setIsSavingMeasurement] = useState(false);
  const [measurementSaveMessage, setMeasurementSaveMessage] = useState("");
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);

  // Load saved measurements belonging to this exact scan.
  useEffect(() => {
    let cancelled = false;

    async function loadSavedMeasurements() {
      setIsLoadingHistory(true);
      setMeasurementSaveMessage("");

      const { data, error } = await supabase
        .from("measurements")
        .select("id, measurement_name, value, unit, created_at")
        .eq("user_id", userId)
        .eq("patient_id", patientId)
        .eq("measurement_type", "3D Scan")
        .ilike("notes", `%scan ID: ${scanId}%`)
        .order("created_at", { ascending: true });

      if (cancelled) return;

      if (error) {
        console.error("Could not load saved 3D measurements:", error);
        setMeasurementSaveMessage(
          "Could not load saved measurements: " + error.message
        );
        setMeasurementHistory([]);
        measurementCounterRef.current = 0;
      } else {
        const records: MeasurementRecord[] = (data ?? []).map((item) => ({
          id: item.id,
          label: item.measurement_name,
          distance: Number(item.value ?? 0),
        }));

        setMeasurementHistory(records);
        measurementCounterRef.current = records.length;

        if (records.length > 0) {
          setMeasurementDistance(records[records.length - 1].distance);
        } else {
          setMeasurementDistance(null);
        }
      }

      setIsLoadingHistory(false);
    }

    loadSavedMeasurements();

    return () => {
      cancelled = true;
    };
  }, [userId, patientId, scanId]);

  // Save one completed measurement to Supabase.
  async function save3DMeasurement(distance: number) {
    if (isSavingMeasurement) return;

    const nextNumber = measurementCounterRef.current + 1;
    const label = `Distance Measurement ${nextNumber}`;

    setIsSavingMeasurement(true);
    setMeasurementSaveMessage("Saving measurement...");

    const { data, error } = await supabase
      .from("measurements")
      .insert({
        patient_id: patientId,
        visit_id: visitId,
        user_id: userId,
        measurement_type: "3D Scan",
        measurement_name: label,
        value: Number(distance.toFixed(3)),
        unit: "model units",
        notes: `Scan: ${file.name}; scan ID: ${scanId}; point-to-point distance measured on the 3D model.`,
      })
      .select("id")
      .single();

    if (error) {
      console.error("3D measurement save failed:", error);
      setMeasurementSaveMessage("Save failed: " + error.message);
      setIsSavingMeasurement(false);
      return;
    }

    measurementCounterRef.current = nextNumber;

    setMeasurementHistory((previous) => [
      ...previous,
      {
        id: data.id,
        label,
        distance: Number(distance.toFixed(3)),
      },
    ]);

    setMeasurementDistance(Number(distance.toFixed(3)));
    setMeasurementSaveMessage("Measurement saved to Supabase.");
    setIsSavingMeasurement(false);
  }

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !file) return;

    let animationFrame = 0;
    let loadedObject: THREE.Object3D | null = null;
    let controls: OrbitControls | null = null;
    let renderer: THREE.WebGLRenderer | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let disposed = false;

    let handlePointerDown: ((event: PointerEvent) => void) | null = null;
    let handlePointerUp: ((event: PointerEvent) => void) | null = null;
    let handlePointerCancel: (() => void) | null = null;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#07152d");

    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.01,
      100000
    );

    camera.position.set(100, 100, 150);

    const measurementGroup = new THREE.Group();
    scene.add(measurementGroup);

    const measurementPoints: THREE.Vector3[] = [];
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    let pointerStart: { x: number; y: number } | null = null;

    const removeMeasurementObjects = () => {
      while (measurementGroup.children.length > 0) {
        const child = measurementGroup.children[0];
        measurementGroup.remove(child);

        if (
          child instanceof THREE.Mesh ||
          child instanceof THREE.Line
        ) {
          child.geometry.dispose();

          const materials = Array.isArray(child.material)
            ? child.material
            : [child.material];

          materials.forEach((material) => material.dispose());
        }
      }

      measurementPoints.length = 0;
    };

    const clearMeasurements = () => {
      removeMeasurementObjects();
      setMeasurementDistance(null);
      setMeasurementHint(
        "Enable Measure Distance and select two points on the model."
      );

      // This clears only the current viewer's visual markers.
      // It does not delete saved Supabase records.
    };

    clearMeasurementsRef.current = clearMeasurements;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
      });

      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.outputColorSpace = THREE.SRGBColorSpace;

      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.enablePan = true;
      controls.enableZoom = true;

      scene.add(new THREE.AmbientLight(0xffffff, 1.5));

      const mainLight = new THREE.DirectionalLight(0xffffff, 2.2);
      mainLight.position.set(100, 150, 100);
      scene.add(mainLight);

      const fillLight = new THREE.DirectionalLight(0x8bbcff, 1);
      fillLight.position.set(-100, 50, -100);
      scene.add(fillLight);

      const grid = new THREE.GridHelper(
        200,
        20,
        0x52769e,
        0x294765
      );
      scene.add(grid);

      const axes = new THREE.AxesHelper(60);
      scene.add(axes);

      const fitCamera = (object: THREE.Object3D) => {
        const box = new THREE.Box3().setFromObject(object);
        if (box.isEmpty()) return;

        const center = box.getCenter(new THREE.Vector3());

        object.position.sub(center);
        object.updateMatrixWorld(true);

        const centeredBox = new THREE.Box3().setFromObject(object);
        const size = centeredBox.getSize(new THREE.Vector3());

        const maxDimension = Math.max(
          size.x,
          size.y,
          size.z,
          1
        );

        const sphere = new THREE.Sphere();
        centeredBox.getBoundingSphere(sphere);

        const distance =
          (sphere.radius /
            Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) *
          1.4;

        camera.position.set(
          distance * 0.9,
          distance * 0.65,
          distance * 1.1
        );

        camera.near = Math.max(maxDimension / 1000, 0.001);
        camera.far = Math.max(maxDimension * 100, 1000);
        camera.updateProjectionMatrix();

        controls?.target.set(0, 0, 0);
        controls?.update();
        controls?.saveState();

        grid.scale.setScalar(Math.max(maxDimension / 200, 0.1));
        axes.scale.setScalar(Math.max(maxDimension / 100, 0.1));
      };

      const addMarker = (position: THREE.Vector3) => {
        if (!loadedObject) return;

        const box = new THREE.Box3().setFromObject(loadedObject);
        const size = box.getSize(new THREE.Vector3());

        const markerSize =
          Math.max(size.x, size.y, size.z, 1) * 0.012;

        const marker = new THREE.Mesh(
          new THREE.SphereGeometry(markerSize, 16, 16),
          new THREE.MeshBasicMaterial({
            color: 0xffc857,
          })
        );

        marker.position.copy(position);
        measurementGroup.add(marker);
      };

      const addMeasurementLine = (
        first: THREE.Vector3,
        second: THREE.Vector3
      ) => {
        const geometry = new THREE.BufferGeometry().setFromPoints([
          first,
          second,
        ]);

        const line = new THREE.Line(
          geometry,
          new THREE.LineBasicMaterial({
            color: 0x22d3ee,
          })
        );

        measurementGroup.add(line);
      };

      handlePointerDown = (event: PointerEvent) => {
        if (event.button !== 0) return;

        pointerStart = {
          x: event.clientX,
          y: event.clientY,
        };
      };

      handlePointerUp = (event: PointerEvent) => {
        if (
          !measureModeRef.current ||
          !loadedObject ||
          !renderer ||
          isSavingMeasurement
        ) {
          pointerStart = null;
          return;
        }

        if (!pointerStart || event.button !== 0) return;

        const movement = Math.hypot(
          event.clientX - pointerStart.x,
          event.clientY - pointerStart.y
        );

        pointerStart = null;

        if (movement > 5) return;

        const rect = renderer.domElement.getBoundingClientRect();

        if (rect.width === 0 || rect.height === 0) return;

        pointer.x =
          ((event.clientX - rect.left) / rect.width) * 2 - 1;

        pointer.y =
          -((event.clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(pointer, camera);

        const intersections = raycaster.intersectObject(
          loadedObject,
          true
        );

        if (intersections.length === 0) {
          setMeasurementHint(
            "No model surface selected. Try clicking directly on the model."
          );
          return;
        }

        const selectedPoint = intersections[0].point.clone();

        measurementPoints.push(selectedPoint);
        addMarker(selectedPoint);

        if (measurementPoints.length === 1) {
          setMeasurementHint(
            "First point selected. Now select your second point."
          );
          return;
        }

        const first = measurementPoints[0];
        const second = measurementPoints[1];

        const distance = first.distanceTo(second);

        addMeasurementLine(first, second);

        setMeasurementDistance(distance);
        measurementPoints.length = 0;

        setMeasurementHint(
          "Measurement calculated. Saving it to the patient record..."
        );

        void save3DMeasurement(distance);
      };

      const loadModel = async () => {
        setLoading(true);
        setError("");
        setModelInfo(null);
        setWireframe(false);
        setMeasurementDistance(null);
        setMeasureMode(false);
        measureModeRef.current = false;
        removeMeasurementObjects();

        try {
          const extension = file.name.split(".").pop()?.toLowerCase();

          let object: THREE.Object3D;
          let vertices = 0;
          let triangles = 0;

          if (extension === "stl") {
            const loader = new STLLoader();
            const buffer = await file.arrayBuffer();

            if (disposed) return;

            const geometry = loader.parse(buffer);
            geometry.computeVertexNormals();

            const material = new THREE.MeshStandardMaterial({
              color: "#9bbbd4",
              metalness: 0.15,
              roughness: 0.55,
              side: THREE.DoubleSide,
            });

            object = new THREE.Mesh(geometry, material);

            vertices = geometry.attributes.position.count;
            triangles = geometry.index
              ? geometry.index.count / 3
              : vertices / 3;
          } else if (extension === "ply") {
            const loader = new PLYLoader();
            const buffer = await file.arrayBuffer();

            if (disposed) return;

            const geometry = loader.parse(buffer);

            if (!geometry.attributes.normal) {
              geometry.computeVertexNormals();
            }

            const material = new THREE.MeshStandardMaterial({
              color: "#9bbbd4",
              metalness: 0.15,
              roughness: 0.55,
              side: THREE.DoubleSide,
            });

            object = new THREE.Mesh(geometry, material);

            vertices = geometry.attributes.position.count;
            triangles = geometry.index
              ? geometry.index.count / 3
              : vertices / 3;
          } else if (extension === "obj") {
            const loader = new OBJLoader();
            const text = await file.text();

            if (disposed) return;

            object = loader.parse(text);

            object.traverse((child) => {
              if (child instanceof THREE.Mesh) {
                const geometry = child.geometry;

                if (!geometry.attributes.normal) {
                  geometry.computeVertexNormals();
                }

                child.material = new THREE.MeshStandardMaterial({
                  color: "#9bbbd4",
                  metalness: 0.15,
                  roughness: 0.55,
                  side: THREE.DoubleSide,
                });

                vertices += geometry.attributes.position.count;

                triangles += geometry.index
                  ? geometry.index.count / 3
                  : geometry.attributes.position.count / 3;
              }
            });
          } else {
            throw new Error(
              "Unsupported file format. Please upload STL, OBJ or PLY."
            );
          }

          const originalBox = new THREE.Box3().setFromObject(object);
          const originalSize = originalBox.getSize(new THREE.Vector3());

          if (originalBox.isEmpty()) {
            throw new Error(
              "The uploaded file does not contain valid 3D geometry."
            );
          }

          scene.add(object);
          loadedObject = object;
          modelRef.current = object;

          fitCamera(object);

          setModelInfo({
            vertices: Math.round(vertices),
            triangles: Math.round(triangles),
            width: Number(originalSize.x.toFixed(2)),
            height: Number(originalSize.y.toFixed(2)),
            depth: Number(originalSize.z.toFixed(2)),
            fileSize: (file.size / 1024).toFixed(2) + " KB",
            format: extension?.toUpperCase() || "UNKNOWN",
          });
        } catch (err) {
          if (disposed) return;

          console.error("3D model loading error:", err);

          setError(
            err instanceof Error
              ? err.message
              : "Unable to load this 3D model."
          );
        } finally {
          if (!disposed) setLoading(false);
        }
      };

      resetViewRef.current = () => {
        if (loadedObject) fitCamera(loadedObject);
      };

      handlePointerCancel = () => {
        pointerStart = null;
      };

      renderer.domElement.addEventListener(
        "pointerdown",
        handlePointerDown
      );
      renderer.domElement.addEventListener(
        "pointerup",
        handlePointerUp
      );
      renderer.domElement.addEventListener(
        "pointercancel",
        handlePointerCancel
      );

      resizeObserver = new ResizeObserver(() => {
        if (!renderer) return;

        const width = container.clientWidth;
        const height = container.clientHeight;

        if (width === 0 || height === 0) return;

        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height);
      });

      resizeObserver.observe(container);

      const animate = () => {
        if (disposed) return;

        animationFrame = requestAnimationFrame(animate);
        controls?.update();
        renderer?.render(scene, camera);
      };

      animate();
      loadModel();
    } catch (err) {
      console.error(err);
      setError("Unable to initialize the 3D viewer.");
      setLoading(false);
    }

    return () => {
      disposed = true;

      cancelAnimationFrame(animationFrame);
      resizeObserver?.disconnect();
      controls?.dispose();

      if (renderer) {
        if (handlePointerDown) {
          renderer.domElement.removeEventListener(
            "pointerdown",
            handlePointerDown
          );
        }

        if (handlePointerUp) {
          renderer.domElement.removeEventListener(
            "pointerup",
            handlePointerUp
          );
        }

        if (handlePointerCancel) {
          renderer.domElement.removeEventListener(
            "pointercancel",
            handlePointerCancel
          );
        }
      }

      if (loadedObject) {
        scene.remove(loadedObject);

        loadedObject.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.geometry.dispose();

            const materials = Array.isArray(child.material)
              ? child.material
              : [child.material];

            materials.forEach((material) => material.dispose());
          }
        });
      }

      removeMeasurementObjects();

      renderer?.dispose();

      if (renderer?.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }

      modelRef.current = null;
      resetViewRef.current = null;
      clearMeasurementsRef.current = null;
    };
  }, [file, isSavingMeasurement]);

  // Update wireframe without reloading the model.
  useEffect(() => {
    const model = modelRef.current;
    if (!model) return;

    model.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const materials = Array.isArray(child.material)
          ? child.material
          : [child.material];

        materials.forEach((material) => {
          if (
            material instanceof THREE.MeshStandardMaterial ||
            material instanceof THREE.MeshBasicMaterial
          ) {
            material.wireframe = wireframe;
            material.needsUpdate = true;
          }
        });
      }
    });
  }, [wireframe, modelInfo]);

  const handleMeasureToggle = () => {
    const nextMode = !measureMode;

    measureModeRef.current = nextMode;
    setMeasureMode(nextMode);

    setMeasurementHint(
      nextMode
        ? "Click the first point on the 3D model."
        : "Measurement mode is off."
    );
  };

  const handleClearMeasurements = () => {
    clearMeasurementsRef.current?.();
  };

  const handleReset = () => {
    resetViewRef.current?.();
  };

  return (
    <div className="w-full overflow-hidden rounded-2xl border border-slate-700 bg-[#07152d]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 px-5 py-4">
        <div>
          <h2 className="text-lg font-bold text-white">
            3D Scan Viewer
          </h2>

          <p className="max-w-[260px] truncate text-sm text-blue-300">
            {file.name}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setWireframe((previous) => !previous)}
            disabled={loading || !!error}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50"
          >
            {wireframe ? "Solid View" : "Wireframe"}
          </button>

          <button
            type="button"
            onClick={handleReset}
            disabled={loading || !!error}
            className="rounded-lg bg-slate-700 px-4 py-2 text-sm font-medium text-white hover:bg-slate-600 disabled:opacity-50"
          >
            Reset View
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-b border-slate-700 bg-[#0b1d38] px-5 py-4">
        <button
          type="button"
          onClick={handleMeasureToggle}
          disabled={loading || !!error || isSavingMeasurement}
          className={`rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 ${
            measureMode
              ? "bg-emerald-600 hover:bg-emerald-500"
              : "bg-indigo-600 hover:bg-indigo-500"
          }`}
        >
          {measureMode ? "Stop Measuring" : "Measure Distance"}
        </button>

        <button
          type="button"
          onClick={handleClearMeasurements}
          disabled={
            measurementHistory.length === 0 || isSavingMeasurement
          }
          className="rounded-lg bg-slate-700 px-4 py-2 text-sm font-medium text-white hover:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Clear Current View
        </button>

        <span className="text-xs text-slate-400">
          {measurementHint}
        </span>

        {measurementSaveMessage && (
          <span className="text-xs text-cyan-300">
            {measurementSaveMessage}
          </span>
        )}

        {isLoadingHistory && (
          <span className="text-xs text-slate-400">
            Loading saved measurements...
          </span>
        )}

        {isSavingMeasurement && (
          <span className="text-xs text-amber-300">
            Saving...
          </span>
        )}
      </div>

      <div className="relative">
        <div
          ref={mountRef}
          className={`h-[480px] w-full ${
            measureMode ? "cursor-crosshair" : ""
          }`}
          style={{ touchAction: "none" }}
        />

        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#07152d]/80">
            <div className="text-center">
              <div className="mx-auto mb-3 h-9 w-9 animate-spin rounded-full border-4 border-blue-400 border-t-transparent" />
              <p className="text-sm text-white">
                Loading 3D model...
              </p>
            </div>
          </div>
        )}

        {error && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#07152d]/90 p-6">
            <div className="max-w-md text-center">
              <p className="mb-2 font-semibold text-red-400">
                Model loading failed
              </p>
              <p className="text-sm text-slate-300">
                {error}
              </p>
            </div>
          </div>
        )}
      </div>

      {measurementDistance !== null && (
        <div className="border-t border-slate-700 bg-[#102b4b] px-5 py-4">
          <p className="text-sm text-cyan-300">
            Latest Distance Measurement
          </p>

          <p className="mt-1 text-2xl font-bold text-white">
            {measurementDistance.toFixed(3)} model units
          </p>
        </div>
      )}

      {measurementHistory.length > 0 && (
        <div className="border-t border-slate-200 bg-white p-5 text-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-bold">
              Measurement History
            </h3>

            <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700">
              {measurementHistory.length} records
            </span>
          </div>

          <div className="space-y-3">
            {measurementHistory.map((measurement) => (
              <div
                key={measurement.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                <div>
                  <p className="font-semibold">
                    {measurement.label}
                  </p>

                  <p className="text-xs text-slate-500">
                    Point-to-point distance
                  </p>
                </div>

                <p className="text-lg font-bold text-blue-700">
                  {measurement.distance.toFixed(3)} units
                </p>
              </div>
            ))}
          </div>

          <p className="mt-4 text-xs text-slate-500">
            Measurements are saved in Supabase and linked to this
            patient and scan. Clearing the current view does not
            delete saved database records.
          </p>
        </div>
      )}

      <div className="border-t border-slate-700 px-5 py-3">
        <p className="text-xs text-slate-400">
          Drag to rotate · Scroll to zoom · Right-click and drag to pan
          {measureMode ? " · Select two points to measure" : ""}
        </p>
      </div>

      {modelInfo && !loading && !error && (
        <div className="border-t border-slate-700 bg-white p-5 text-slate-900">
          <div className="mb-5 flex items-center justify-between">
            <h3 className="text-lg font-bold">
              Model Information
            </h3>

            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
              {modelInfo.format}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-5 md:grid-cols-3">
            <InfoItem
              label="Vertices"
              value={modelInfo.vertices.toLocaleString()}
            />

            <InfoItem
              label="Triangles"
              value={modelInfo.triangles.toLocaleString()}
            />

            <InfoItem
              label="Width"
              value={`${modelInfo.width} units`}
            />

            <InfoItem
              label="Height"
              value={`${modelInfo.height} units`}
            />

            <InfoItem
              label="Depth"
              value={`${modelInfo.depth} units`}
            />

            <InfoItem
              label="File Size"
              value={modelInfo.fileSize}
            />
          </div>

          <p className="mt-5 text-xs text-slate-500">
            Measurements use the original model units. They are not
            automatically converted to millimetres or clinically validated.
          </p>
        </div>
      )}
    </div>
  );
}

function InfoItem({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div>
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-semibold text-slate-900">
        {value}
      </p>
    </div>
  );
}
