
"use client";

import { useEffect, useRef, useState } from "react";

type Point = {
  x: number;
  y: number;
};

export default function CameraMeasurement() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraError, setCameraError] = useState("");
  const [cameraOn, setCameraOn] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [knownLength, setKnownLength] = useState("50");

  const [stage, setStage] = useState<"reference" | "measure">(
    "reference"
  );

  const [points, setPoints] = useState<Point[]>([]);
  const [pixelsPerMm, setPixelsPerMm] = useState<number | null>(null);
  const [result, setResult] = useState<number | null>(null);

  function stopCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraOn(false);

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  async function startCamera() {
    setCameraError("");

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          "Camera access requires HTTPS or localhost."
        );
      }

      stopCamera();

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
        },
        audio: false,
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setCameraOn(true);
    } catch (error) {
      setCameraError(
        error instanceof Error
          ? error.message
          : "Unable to access the camera."
      );
    }
  }

  function capturePhoto() {
    const video = videoRef.current;

    if (!video || !video.videoWidth || !video.videoHeight) {
      return;
    }

    const canvas = document.createElement("canvas");

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext("2d");

    if (!context) return;

    context.drawImage(
      video,
      0,
      0,
      canvas.width,
      canvas.height
    );

    setPhoto(canvas.toDataURL("image/jpeg", 0.92));

    setPoints([]);
    setPixelsPerMm(null);
    setResult(null);
    setStage("reference");

    stopCamera();
  }

  function handlePhotoClick(
    event: React.MouseEvent<HTMLDivElement>
  ) {
    if (!photo) return;

    if (stage === "measure" && pixelsPerMm === null) {
      return;
    }

    const bounds = event.currentTarget.getBoundingClientRect();

    const x = Math.max(
      0,
      Math.min(1, (event.clientX - bounds.left) / bounds.width)
    );

    const y = Math.max(
      0,
      Math.min(1, (event.clientY - bounds.top) / bounds.height)
    );

    const next =
      points.length >= 2
        ? [{ x, y }]
        : [...points, { x, y }];

    setPoints(next);

    if (next.length === 2 && stage === "measure") {
      const image = new Image();

      image.onload = () => {
        const dx =
          (next[1].x - next[0].x) * image.naturalWidth;

        const dy =
          (next[1].y - next[0].y) * image.naturalHeight;

        const pixelDistance = Math.hypot(dx, dy);

        setResult(pixelDistance / (pixelsPerMm || 1));
      };

      image.src = photo;
    }
  }

  function calibrate() {
    const length = Number(knownLength);

    if (
      points.length !== 2 ||
      !Number.isFinite(length) ||
      length <= 0 ||
      !photo
    ) {
      return;
    }

    const image = new Image();

    image.onload = () => {
      const dx =
        (points[1].x - points[0].x) * image.naturalWidth;

      const dy =
        (points[1].y - points[0].y) * image.naturalHeight;

      const referencePixels = Math.hypot(dx, dy);

      if (referencePixels < 1) return;

      setPixelsPerMm(referencePixels / length);
      setPoints([]);
      setStage("measure");
      setResult(null);
    };

    image.src = photo;
  }

  function resetPhoto() {
    setPhoto(null);
    setPoints([]);
    setPixelsPerMm(null);
    setResult(null);
    setStage("reference");
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 md:p-6">
      <div className="mb-3">
        <h3 className="text-xl font-bold text-slate-900">
          Camera Photo Measurement
        </h3>

        <p className="mt-1 text-sm text-slate-500">
          Capture a photo and estimate a distance using a known
          ruler or reference length in the same plane.
        </p>
      </div>

      {!photo ? (
        <div className="space-y-3">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="max-h-[420px] w-full rounded-xl bg-slate-900 object-contain"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={startCamera}
              className="rounded-lg bg-[#14233f] px-4 py-2 text-sm font-semibold text-white"
            >
              Start Camera
            </button>

            <button
              type="button"
              onClick={capturePhoto}
              disabled={!cameraOn}
              className="rounded-lg bg-cyan-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
            >
              Capture Photo
            </button>

            <button
              type="button"
              onClick={stopCamera}
              disabled={!cameraOn}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm disabled:opacity-40"
            >
              Stop Camera
            </button>
          </div>

          {cameraError && (
            <p className="text-sm text-red-600">
              {cameraError}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm font-medium text-slate-700">
            {stage === "reference"
              ? "Step 1: Click the two ends of the known ruler/reference length."
              : "Step 2: Click the two points whose distance you want to estimate."}
          </p>

          <div
            onClick={handlePhotoClick}
            className="relative mx-auto w-full max-w-2xl cursor-crosshair overflow-hidden rounded-xl bg-slate-100"
          >
            <img
              src={photo}
              alt="Captured measurement reference"
              className="block h-auto w-full select-none"
              draggable={false}
            />

            {points.map((point, index) => (
              <span
                key={index}
                className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-cyan-500 shadow"
                style={{
                  left: `${point.x * 100}%`,
                  top: `${point.y * 100}%`,
                }}
              />
            ))}
          </div>

          {stage === "reference" && (
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-sm font-medium">
                Known reference length (mm)

                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={knownLength}
                  onChange={(e) => setKnownLength(e.target.value)}
                  className="mt-1 block w-40 rounded-lg border border-slate-300 p-2"
                />
              </label>

              <button
                type="button"
                onClick={calibrate}
                disabled={
                  points.length !== 2 ||
                  Number(knownLength) <= 0
                }
                className="rounded-lg bg-[#14233f] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
              >
                Calibrate Scale
              </button>
            </div>
          )}

          {stage === "measure" && (
            <p className="text-sm text-emerald-700">
              Scale calibrated. Select two points on the photo.
            </p>
          )}

          {result !== null && (
            <div className="rounded-xl bg-cyan-50 p-4">
              <p className="text-sm text-cyan-800">
                Estimated Photo Distance
              </p>

              <p className="text-2xl font-bold text-slate-900">
                {result.toFixed(2)} mm
              </p>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setPoints([]);
                setResult(null);
              }}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
            >
              Clear Points
            </button>

            <button
              type="button"
              onClick={resetPhoto}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
            >
              Retake Photo
            </button>
          </div>
        </div>
      )}

      <p className="mt-4 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-800">
        Prototype estimate only. Accuracy is affected by perspective,
        lens distortion, camera angle, and whether the ruler and
        measured area lie in the same plane. Do not use this result
        for clinical decisions or prosthetic fabrication.
      </p>
    </section>
  );
}
