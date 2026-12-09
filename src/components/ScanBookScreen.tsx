import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  Camera,
  CheckCircle2,
  FileImage,
  Info,
  Laptop,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Smartphone,
  Upload,
  Video,
  VideoOff,
  Wifi,
} from 'lucide-react';
import { ApiRequestError, fetchAndroidIpCameraSnapshot } from '../services/api';

export interface ImageQualitySummary {
  brightness: number;
  sharpness: number;
  status: 'good' | 'low_light' | 'blurry';
  label: string;
}

export interface ScanPayload {
  imageUrl: string;
  imageName: string;
  imageFile: File;
  source: 'camera' | 'android_wifi' | 'upload';
  quality?: ImageQualitySummary;
}

interface ScanBookScreenProps {
  onProcessBook: (payload: ScanPayload) => void;
  isProcessing?: boolean;
  authToken?: string | null;
}

const TARGET_SERVERLESS_UPLOAD_BYTES = 3.5 * 1024 * 1024;
const MAX_UPLOAD_INPUT_BYTES = 15 * 1024 * 1024;

function compressLargeImageForUpload(file: File): Promise<File> {
  if (file.size <= TARGET_SERVERLESS_UPLOAD_BYTES) {
    return Promise.resolve(file);
  }
  return new Promise((resolve) => {
    const img = new Image();
    const tmpUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(tmpUrl);
      const maxEdge = 1800;
      const w = img.naturalWidth || 1280;
      const h = img.naturalHeight || 720;
      const scale = Math.min(1, maxEdge / Math.max(w, h));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const baseName = file.name.replace(/\.[^.]+$/, '');
          resolve(new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' }));
        },
        'image/jpeg',
        0.88
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(tmpUrl);
      resolve(file);
    };
    img.src = tmpUrl;
  });
}

function analyzeImageQualityFromCanvas(canvas: HTMLCanvasElement): ImageQualitySummary {
  const sampleW = Math.min(320, canvas.width);
  const sampleH = Math.max(1, Math.round((canvas.height / Math.max(1, canvas.width)) * sampleW));
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = sampleW;
  sampleCanvas.height = sampleH;
  const sCtx = sampleCanvas.getContext('2d');
  if (!sCtx) {
    return { brightness: 128, sharpness: 50, status: 'good', label: 'Ready for OCR' };
  }
  sCtx.drawImage(canvas, 0, 0, sampleW, sampleH);
  const data = sCtx.getImageData(0, 0, sampleW, sampleH).data;

  const gray = new Float32Array(sampleW * sampleH);
  let sumLum = 0;
  for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    gray[p] = lum;
    sumLum += lum;
  }
  const brightness = sumLum / Math.max(1, gray.length);

  // Discrete Laplacian variance proxy for sharpness
  let sumLap = 0;
  let sumLapSq = 0;
  let count = 0;
  for (let y = 1; y < sampleH - 1; y++) {
    for (let x = 1; x < sampleW - 1; x++) {
      const idx = y * sampleW + x;
      const lap =
        gray[idx - sampleW] +
        gray[idx + sampleW] +
        gray[idx - 1] +
        gray[idx + 1] -
        4 * gray[idx];
      sumLap += lap;
      sumLapSq += lap * lap;
      count++;
    }
  }
  const meanLap = count > 0 ? sumLap / count : 0;
  const sharpness = count > 0 ? sumLapSq / count - meanLap * meanLap : 50;

  if (brightness < 45) {
    return {
      brightness: Math.round(brightness),
      sharpness: Math.round(sharpness),
      status: 'low_light',
      label: 'Low Light — Improve lighting or retake',
    };
  }
  if (sharpness < 35) {
    return {
      brightness: Math.round(brightness),
      sharpness: Math.round(sharpness),
      status: 'blurry',
      label: 'May Be Blurry — Hold steady or retake',
    };
  }
  return {
    brightness: Math.round(brightness),
    sharpness: Math.round(sharpness),
    status: 'good',
    label: 'Good Lighting & Sharpness',
  };
}

export const ScanBookScreen: React.FC<ScanBookScreenProps> = ({
  onProcessBook,
  isProcessing = false,
  authToken = null,
}) => {
  const [mode, setMode] = useState<'camera' | 'android_wifi' | 'upload'>('camera');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraDevices, setCameraDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [cameraError, setCameraError] = useState('');
  const [captureError, setCaptureError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [previewPayload, setPreviewPayload] = useState<ScanPayload | null>(null);

  // Android Wi-Fi IP Camera state
  const [ipSnapshotUrl, setIpSnapshotUrl] = useState('http://192.168.1.100:8080/shot.jpg');
  const [ipLiveActive, setIpLiveActive] = useState(false);
  const [ipLiveUrl, setIpLiveUrl] = useState<string | null>(null);
  const [ipFetching, setIpFetching] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const ipLiveUrlRef = useRef<string | null>(null);
  const ipTimerRef = useRef<number | null>(null);

  const revokePreviousObjectUrl = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  };

  const stopIpLivePreview = useCallback(() => {
    if (ipTimerRef.current !== null) {
      window.clearInterval(ipTimerRef.current);
      ipTimerRef.current = null;
    }
    if (ipLiveUrlRef.current) {
      URL.revokeObjectURL(ipLiveUrlRef.current);
      ipLiveUrlRef.current = null;
    }
    setIpLiveUrl(null);
    setIpLiveActive(false);
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const refreshVideoDevices = useCallback(async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const vids = all.filter((d) => d.kind === 'videoinput');
      setCameraDevices(vids);
      if (vids.length > 0 && !selectedDeviceId) {
        setSelectedDeviceId(vids[0].deviceId);
      }
    } catch {
      // ignore enumeration failures prior to permission grant
    }
  }, [selectedDeviceId]);

  useEffect(() => {
    void refreshVideoDevices();
    return () => {
      stopCamera();
      stopIpLivePreview();
      revokePreviousObjectUrl();
    };
  }, [refreshVideoDevices, stopCamera, stopIpLivePreview]);

  const startCamera = async (overrideDeviceId?: string) => {
    setCameraError('');
    setCaptureError('');
    stopIpLivePreview();
    stopCamera();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Browser MediaDevices API is unavailable in this context (requires localhost or HTTPS). Switch to Android Wi-Fi or Upload Cover.'
      );
      return;
    }

    const targetId = overrideDeviceId ?? selectedDeviceId;
    const videoConstraints: MediaTrackConstraints = targetId
      ? {
          deviceId: { exact: targetId },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        }
      : {
          facingMode: 'environment',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        };

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraints });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      await refreshVideoDevices();
    } catch (err) {
      const domName = err instanceof DOMException ? err.name : '';
      if (domName === 'NotAllowedError' || domName === 'PermissionDeniedError') {
        setCameraError(
          'Camera permission denied. Click the camera/lock icon in your browser address bar to allow webcam access, then retry.'
        );
      } else if (domName === 'NotFoundError' || domName === 'DevicesNotFoundError') {
        setCameraError(
          'No webcam hardware detected. Connect a laptop/USB webcam, use a USB webcam bridge app (DroidCam/Iriun), or switch to Android Wi-Fi Camera.'
        );
      } else if (domName === 'NotReadableError' || domName === 'TrackStartError') {
        setCameraError(
          'Camera is busy in another application (e.g., Zoom/Teams/OBS). Close the other app and click Start Live Webcam again.'
        );
      } else {
        setCameraError(
          'Unable to start camera stream. Check device permissions or use Android Wi-Fi / Upload Cover.'
        );
      }
    }
  };

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraActive]);

  const measureQualityFromImageFile = (file: File, url: string, source: ScanPayload['source']) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || 640;
      canvas.height = img.naturalHeight || 480;
      const ctx = canvas.getContext('2d');
      const quality = ctx
        ? (() => {
            ctx.drawImage(img, 0, 0);
            return analyzeImageQualityFromCanvas(canvas);
          })()
        : undefined;
      setPreviewPayload({
        imageUrl: url,
        imageName: file.name,
        imageFile: file,
        source,
        quality,
      });
    };
    img.onerror = () => {
      setPreviewPayload({
        imageUrl: url,
        imageName: file.name,
        imageFile: file,
        source,
      });
    };
    img.src = url;
  };

  const handleCaptureImage = () => {
    setCaptureError('');
    if (!cameraActive || !videoRef.current) {
      setCaptureError('Start the live webcam first before capturing a frame.');
      return;
    }

    const video = videoRef.current;
    const width = video.videoWidth;
    const height = video.videoHeight;

    if (!width || !height) {
      setCaptureError(
        'Webcam video stream is still initializing. Wait a moment and click Capture Image again.'
      );
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setCaptureError('Failed to initialize canvas capture context.');
      return;
    }

    ctx.drawImage(video, 0, 0, width, height);
    const quality = analyzeImageQualityFromCanvas(canvas);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCaptureError('Failed to encode captured webcam frame.');
          return;
        }
        const fileName = `webcam-book-cover-${Date.now()}.jpg`;
        const imageFile = new File([blob], fileName, { type: 'image/jpeg' });

        revokePreviousObjectUrl();
        const objectUrl = URL.createObjectURL(imageFile);
        objectUrlRef.current = objectUrl;

        setPreviewPayload({
          imageUrl: objectUrl,
          imageName: fileName,
          imageFile,
          source: 'camera',
          quality,
        });
        stopCamera();
      },
      'image/jpeg',
      0.92
    );
  };

  const pollOneIpFrame = useCallback(
    async (isCapture: boolean) => {
      setCameraError('');
      setCaptureError('');
      if (!ipSnapshotUrl.trim()) {
        setCameraError('Enter your Android IP Webcam snapshot URL (e.g., http://192.168.1.25:8080/shot.jpg).');
        return;
      }
      setIpFetching(true);
      try {
        const file = await fetchAndroidIpCameraSnapshot(ipSnapshotUrl.trim(), authToken);
        const url = URL.createObjectURL(file);
        if (isCapture) {
          stopIpLivePreview();
          revokePreviousObjectUrl();
          objectUrlRef.current = url;
          measureQualityFromImageFile(file, url, 'android_wifi');
        } else {
          if (ipLiveUrlRef.current) URL.revokeObjectURL(ipLiveUrlRef.current);
          ipLiveUrlRef.current = url;
          setIpLiveUrl(url);
        }
      } catch (err) {
        stopIpLivePreview();
        if (err instanceof ApiRequestError) {
          setCameraError(
            err.status === 401
              ? 'Backend admin JWT required to fetch Android Wi-Fi camera snapshots. Sign in with your admin account first.'
              : err.detail
          );
        } else {
          setCameraError('Unable to reach Android Wi-Fi camera snapshot URL.');
        }
      } finally {
        setIpFetching(false);
      }
    },
    [authToken, ipSnapshotUrl, stopIpLivePreview]
  );

  const startIpLiveStream = async () => {
    stopCamera();
    setIpLiveActive(true);
    await pollOneIpFrame(false);
    if (ipTimerRef.current !== null) window.clearInterval(ipTimerRef.current);
    ipTimerRef.current = window.setInterval(() => {
      void pollOneIpFrame(false);
    }, 1200);
  };

  const handleFile = async (file: File) => {
    setCaptureError('');
    if (!file.type.startsWith('image/')) {
      setCaptureError('Please select a valid image file (PNG, JPG, or WEBP).');
      return;
    }
    if (file.size > MAX_UPLOAD_INPUT_BYTES) {
      setCaptureError('Image exceeds 15 MB limit. Please upload a smaller book cover photo.');
      return;
    }

    const preparedFile = await compressLargeImageForUpload(file);

    stopCamera();
    stopIpLivePreview();
    revokePreviousObjectUrl();
    const objectUrl = URL.createObjectURL(preparedFile);
    objectUrlRef.current = objectUrl;
    measureQualityFromImageFile(preparedFile, objectUrl, 'upload');
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const handleRetake = () => {
    const prevSource = previewPayload?.source;
    revokePreviousObjectUrl();
    setPreviewPayload(null);
    setCaptureError('');
    if (prevSource === 'android_wifi') {
      setMode('android_wifi');
      void startIpLiveStream();
    } else if (prevSource === 'camera' || mode === 'camera') {
      setMode('camera');
      void startCamera();
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Physical Camera / Android Wi-Fi / Upload Studio */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Physical Camera &amp; Book Acquisition
              </h2>
              <p className="text-xs text-slate-500">
                Connect via laptop/USB webcam, Android Wi-Fi IP camera, or upload a cover image.
              </p>
            </div>

            <div className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1 gap-0.5">
              <button
                type="button"
                onClick={() => {
                  stopIpLivePreview();
                  setMode('camera');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  mode === 'camera'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Laptop className="w-3.5 h-3.5" />
                Webcam / USB
              </button>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setMode('android_wifi');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  mode === 'android_wifi'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                Android Wi-Fi
              </button>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  stopIpLivePreview();
                  setMode('upload');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  mode === 'upload'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                Upload Cover
              </button>
            </div>
          </div>

          {mode === 'camera' && (
            <div className="space-y-4">
              {/* Camera Device Selector (supports laptop webcam, USB webcam, or USB phone bridge) */}
              {cameraDevices.length > 0 && (
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="text-xs font-semibold text-slate-600">Camera Input:</label>
                  <select
                    value={selectedDeviceId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedDeviceId(nextId);
                      if (cameraActive) void startCamera(nextId);
                    }}
                    className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  >
                    {cameraDevices.map((dev, idx) => (
                      <option key={dev.deviceId || idx} value={dev.deviceId}>
                        {dev.label || `Camera Device #${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Live Webcam Viewfinder */}
              <div className="relative rounded-2xl overflow-hidden bg-[#091124] aspect-16/10 border border-slate-800 flex items-center justify-center">
                {cameraActive ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center px-6 py-8 flex flex-col items-center">
                    <div className="w-16 h-16 rounded-2xl bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center mb-3">
                      <Camera className="w-8 h-8 text-indigo-300" />
                    </div>
                    <p className="text-sm font-semibold text-indigo-100">
                      Laptop / USB Webcam Standby
                    </p>
                    <p className="text-xs text-slate-400 mt-1 max-w-sm">
                      Click <span className="text-indigo-200 font-semibold">Start Live Webcam</span>, hold the physical textbook inside the frame, and click <span className="text-indigo-200 font-semibold">Capture Image</span>.
                    </p>
                  </div>
                )}

                <div className="pointer-events-none absolute inset-4">
                  <div className="w-6 h-6 border-t-2 border-l-2 border-indigo-400 rounded-tl-md absolute top-0 left-0" />
                  <div className="w-6 h-6 border-t-2 border-r-2 border-indigo-400 rounded-tr-md absolute top-0 right-0" />
                  <div className="w-6 h-6 border-b-2 border-l-2 border-indigo-400 rounded-bl-md absolute bottom-0 left-0" />
                  <div className="w-6 h-6 border-b-2 border-r-2 border-indigo-400 rounded-br-md absolute bottom-0 right-0" />
                </div>

                <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-slate-900/75 border border-white/10 text-[11px] font-medium text-indigo-200 flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      cameraActive ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'
                    }`}
                  />
                  {cameraActive ? 'Live Camera Feed' : 'Camera Standby'}
                </div>
              </div>

              {(cameraError || captureError) && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{cameraError || captureError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={!cameraActive || isProcessing}
                  onClick={handleCaptureImage}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold shadow-sm transition cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  Capture Image
                </button>

                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => (cameraActive ? stopCamera() : startCamera())}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold transition cursor-pointer"
                >
                  {cameraActive ? (
                    <>
                      <VideoOff className="w-4 h-4 text-slate-500" />
                      Stop Webcam
                    </>
                  ) : (
                    <>
                      <Video className="w-4 h-4 text-indigo-600" />
                      Start Live Webcam
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-semibold transition cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-slate-600" />
                  Upload Image
                </button>
              </div>
            </div>
          )}

          {mode === 'android_wifi' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 p-4 text-xs text-indigo-950 space-y-1.5">
                <div className="font-bold flex items-center gap-1.5 text-indigo-900">
                  <Wifi className="w-4 h-4 text-indigo-600" />
                  Connect Android Phone Camera over Wi-Fi (or USB Bridge)
                </div>
                <p className="text-indigo-900/80 leading-relaxed">
                  <strong>Wi-Fi Option:</strong> Install an IP camera app (e.g., <em>IP Webcam</em>) on your Android phone connected to the same Wi-Fi network, tap <em>Start Server</em>, and enter its snapshot URL below (e.g., <code className="bg-white/80 px-1 rounded">http://192.168.1.25:8080/shot.jpg</code>).
                </p>
                <p className="text-indigo-900/80 leading-relaxed">
                  <strong>USB Option:</strong> USB alone does not expose a phone camera to desktop browsers; use Android 14+ <em>USB Webcam</em> mode or <em>DroidCam / Iriun Webcam</em> so it appears under the <strong>Webcam / USB</strong> tab.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="url"
                  value={ipSnapshotUrl}
                  onChange={(e) => setIpSnapshotUrl(e.target.value)}
                  placeholder="http://192.168.1.25:8080/shot.jpg"
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
                <button
                  type="button"
                  disabled={ipFetching}
                  onClick={() => (ipLiveActive ? stopIpLivePreview() : void startIpLiveStream())}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer shrink-0"
                >
                  {ipLiveActive ? 'Stop Wi-Fi Preview' : 'Start Wi-Fi Preview'}
                </button>
              </div>

              <div className="relative rounded-2xl overflow-hidden bg-[#091124] aspect-16/10 border border-slate-800 flex items-center justify-center">
                {ipLiveUrl ? (
                  <img src={ipLiveUrl} alt="Android Wi-Fi camera stream" className="w-full h-full object-contain" />
                ) : (
                  <div className="text-center px-6 py-8 flex flex-col items-center">
                    <Smartphone className="w-9 h-9 text-indigo-300 mb-2" />
                    <p className="text-xs font-semibold text-indigo-100">
                      Android Wi-Fi Camera Preview Standby
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Click Start Wi-Fi Preview or Capture Snapshot directly.
                    </p>
                  </div>
                )}
              </div>

              {(cameraError || captureError) && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{cameraError || captureError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={ipFetching || isProcessing}
                  onClick={() => void pollOneIpFrame(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white text-xs sm:text-sm font-semibold shadow-sm cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  {ipFetching ? 'Capturing...' : 'Capture Android Snapshot'}
                </button>
              </div>
            </div>
          )}

          {mode === 'upload' && (
            <div className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`rounded-2xl border-2 border-dashed p-10 text-center transition cursor-pointer flex flex-col items-center justify-center min-h-[290px] ${
                  isDragging
                    ? 'border-indigo-500 bg-indigo-50/70'
                    : 'border-slate-300 bg-slate-50/60 hover:border-indigo-400 hover:bg-indigo-50/30'
                }`}
              >
                <div className="w-14 h-14 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center mb-4">
                  <FileImage className="w-7 h-7" />
                </div>
                <p className="font-display text-sm sm:text-base font-bold text-slate-900">
                  Drag and drop a book cover image here
                </p>
                <p className="mt-1 text-xs text-slate-500 max-w-sm">
                  Supports PNG, JPG, or WEBP front cover photographs up to 15 MB.
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                  className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  Upload Image
                </button>
              </div>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
              e.target.value = '';
            }}
          />
        </div>

        {/* Right: Image Preview + Quality Indicator + Retake + Process CTA */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 flex-1 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Captured Image Preview
                </h3>
                {previewPayload && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                    <CheckCircle2 className="w-3 h-3" />
                    Frame Captured
                  </span>
                )}
              </div>

              {previewPayload ? (
                <div className="space-y-3">
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 flex flex-col items-center">
                    <img
                      src={previewPayload.imageUrl}
                      alt="Captured book cover preview"
                      className="h-52 w-auto rounded-lg shadow-md border border-slate-200 object-contain"
                    />
                    <div className="mt-3 w-full flex items-center justify-between text-xs text-slate-500 pt-3 border-t border-slate-200/70">
                      <span className="truncate font-medium text-slate-700">
                        {previewPayload.imageName} ({Math.round(previewPayload.imageFile.size / 1024)} KB)
                      </span>
                      <div className="flex items-center gap-2 shrink-0 ml-2">
                        <button
                          type="button"
                          onClick={handleRetake}
                          className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Retake
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            revokePreviousObjectUrl();
                            setPreviewPayload(null);
                          }}
                          className="inline-flex items-center gap-1 text-slate-500 hover:text-rose-600 font-medium cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Clear
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Client-Side Image Quality Indicator */}
                  {previewPayload.quality && (
                    <div
                      className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 ${
                        previewPayload.quality.status === 'good'
                          ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                          : 'bg-amber-50 border-amber-200 text-amber-900'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        {previewPayload.quality.status === 'good' ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                        )}
                        {previewPayload.quality.label}
                      </span>
                      <span className="text-[11px] font-mono opacity-80 shrink-0">
                        L:{previewPayload.quality.brightness} S:{previewPayload.quality.sharpness}
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl bg-slate-50 border border-dashed border-slate-300 h-64 flex flex-col items-center justify-center text-center p-6">
                  <BookOpen className="w-8 h-8 text-slate-300 mb-2" />
                  <p className="text-xs font-semibold text-slate-600">No cover image captured yet</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Capture a physical textbook frame or upload a cover image to send to EasyOCR.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-5 flex gap-2.5">
              {previewPayload && (
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={handleRetake}
                  className="px-4 py-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-4 h-4" />
                  Retake
                </button>
              )}
              <button
                type="button"
                disabled={!previewPayload || isProcessing}
                onClick={() => previewPayload && !isProcessing && onProcessBook(previewPayload)}
                className="flex-1 py-3.5 px-5 rounded-xl bg-gradient-to-r from-[#1e3a8a] to-[#4f46e5] hover:from-[#172554] hover:to-[#4338ca] disabled:opacity-45 disabled:cursor-not-allowed text-white font-semibold text-sm shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <ScanLine className="w-4 h-4" />
                {isProcessing ? 'Scanning with EasyOCR...' : 'Process Book with SmartLib AI'}
              </button>
            </div>
          </div>

          {/* Scanning Instructions Card */}
          <div className="bg-gradient-to-br from-slate-900 to-[#162654] text-white rounded-2xl p-5 shadow-sm">
            <h3 className="font-display text-sm font-bold flex items-center gap-2 mb-3">
              <Info className="w-4 h-4 text-indigo-300" />
              Physical Camera Capture Tips
            </h3>
            <ul className="space-y-2 text-xs text-slate-200/90">
              <li className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-indigo-500/30 text-indigo-200 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <span>Hold the physical textbook steady under bright, even lighting without glossy reflections.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-indigo-500/30 text-indigo-200 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <span>Keep the full front cover (Title, Author, and ISBN if visible) inside the frame corners.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-indigo-500/30 text-indigo-200 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <span>If the quality indicator warns of blur or low light, click Retake before running OCR.</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
