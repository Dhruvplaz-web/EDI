/**
 * Praxis AI - Dedicated Multimodal Assessment Vision WebWorker
 *
 * Extends MediaPipe FaceLandmarker (/models/wasm + /models/face_landmarker.task)
 * to extract:
 * - Oculomotor gaze blendshapes (eyeLookDown/Up/In/Out, eyeBlinkLeft/Right)
 * - FACS Action Units (AU4 browDown, AU1+2 browInner/OuterUp, AU6 cheekSquint, AU12 mouthSmile, AU15 mouthFrown)
 * - 3D Head Pose Euler Angles (pitch, yaw, roll)
 * - Lightweight OffscreenCanvas ROI pixel motion energy (upper-body/neck/chin perimeter fidgeting)
 *   and face-region occlusion detection (hand-to-face nervous scratching / temple rubbing).
 *
 * Guarantees imageBitmap.close() in finally to prevent Chrome V8 heap leaks.
 */

import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

let faceLandmarker: FaceLandmarker | null = null;

// Downsampled 96x72 grayscale frame buffer for zero-overhead optical ROI motion & occlusion analysis
const ROI_WIDTH = 96;
const ROI_HEIGHT = 72;
let offscreenCanvas: OffscreenCanvas | null = null;
let offscreenCtx: OffscreenCanvasRenderingContext2D | null = null;
let prevGrayFrame: Uint8Array | null = null;

function initOffscreenBuffer() {
  if (typeof OffscreenCanvas !== 'undefined' && !offscreenCanvas) {
    offscreenCanvas = new OffscreenCanvas(ROI_WIDTH, ROI_HEIGHT);
    offscreenCtx = offscreenCanvas.getContext('2d', { willReadFrequently: true });
  }
}

function computeKinesicMotionAndOcclusion(
  bitmap: ImageBitmap,
  landmarksPresent: boolean
): { upperBodyMotionEnergy: number; faceOcclusionRatio: number } {
  initOffscreenBuffer();
  if (!offscreenCtx) {
    return { upperBodyMotionEnergy: 0.1, faceOcclusionRatio: 0 };
  }

  offscreenCtx.drawImage(bitmap, 0, 0, ROI_WIDTH, ROI_HEIGHT);
  const rgba = offscreenCtx.getImageData(0, 0, ROI_WIDTH, ROI_HEIGHT).data;
  const currGray = new Uint8Array(ROI_WIDTH * ROI_HEIGHT);

  for (let i = 0, p = 0; i < currGray.length; i++, p += 4) {
    // Rec.601 luma
    currGray[i] = Math.round(0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2]);
  }

  if (!prevGrayFrame) {
    prevGrayFrame = currGray;
    return { upperBodyMotionEnergy: 0.08, faceOcclusionRatio: 0 };
  }

  let perimeterDiffSum = 0;
  let perimeterPixels = 0;
  let faceCenterBurstPixels = 0;
  let faceCenterPixels = 0;

  // Center face/chin/neck box: x in [28..68], y in [16..56]
  // Upper-body / neck / shoulder / perimeter ROI: outside inner face or y >= 50
  for (let y = 0; y < ROI_HEIGHT; y++) {
    for (let x = 0; x < ROI_WIDTH; x++) {
      const idx = y * ROI_WIDTH + x;
      const diff = Math.abs(currGray[idx] - prevGrayFrame[idx]);

      const inInnerFaceRoi = x >= 28 && x <= 68 && y >= 16 && y <= 54;
      const inPerimeterOrNeckRoi = y >= 48 || x < 24 || x > 72;

      if (inPerimeterOrNeckRoi) {
        perimeterDiffSum += diff;
        perimeterPixels++;
      }
      if (inInnerFaceRoi) {
        faceCenterPixels++;
        if (diff > 22) {
          faceCenterBurstPixels++;
        }
      }
    }
  }

  prevGrayFrame = currGray;

  const meanPerimeterDiff = perimeterPixels > 0 ? perimeterDiffSum / perimeterPixels : 0;
  const upperBodyMotionEnergy = Math.min(1, Math.max(0, meanPerimeterDiff / 24));

  const centerBurstRatio = faceCenterPixels > 0 ? faceCenterBurstPixels / faceCenterPixels : 0;
  // Hand-to-face / temple scratching causes rapid localized bursts inside face ROI or temporary landmark occlusion
  const occlusionPenalty = !landmarksPresent ? 0.35 : 0;
  const faceOcclusionRatio = Math.min(1, Math.max(0, centerBurstRatio * 1.8 + occlusionPenalty));

  return {
    upperBodyMotionEnergy: Math.round(upperBodyMotionEnergy * 100) / 100,
    faceOcclusionRatio: Math.round(faceOcclusionRatio * 100) / 100,
  };
}

self.onmessage = async (e: MessageEvent) => {
  const { type, payload } = e.data;

  if (type === 'INIT') {
    try {
      const vision = await FilesetResolver.forVisionTasks('/models/wasm');
      try {
        faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: '/models/face_landmarker.task',
            delegate: 'GPU',
          },
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: true,
          runningMode: 'VIDEO',
          numFaces: 1,
        });
      } catch {
        // Fallback to CPU delegate when WebGL/GPU delegate is unavailable
        faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: '/models/face_landmarker.task',
            delegate: 'CPU',
          },
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: true,
          runningMode: 'VIDEO',
          numFaces: 1,
        });
      }
      self.postMessage({ type: 'INIT_COMPLETE', success: true });
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Assessment vision worker init failed';
      self.postMessage({ type: 'INIT_ERROR', error: errorMsg });
    }
  } else if (type === 'RESET_ROI') {
    prevGrayFrame = null;
  } else if (type === 'PROCESS_FRAME') {
    const { imageBitmap, timestamp } = payload || {};
    if (!imageBitmap) return;

    try {
      let blendshapes: Record<string, number> = {};
      let pitchDeg = 0;
      let yawDeg = 0;
      let rollDeg = 0;
      let isPoseCentered = true;
      let landmarksDetected = false;

      if (faceLandmarker) {
        const results = faceLandmarker.detectForVideo(imageBitmap, timestamp);
        landmarksDetected = Boolean(results.faceLandmarks && results.faceLandmarks.length > 0);

        if (results.faceBlendshapes && results.faceBlendshapes.length > 0) {
          const categories = results.faceBlendshapes[0].categories;
          const nextShapes: Record<string, number> = {};
          for (const cat of categories) {
            nextShapes[cat.categoryName] = Math.round(cat.score * 1000) / 1000;
          }
          blendshapes = nextShapes;
        }

        if (results.facialTransformationMatrixes && results.facialTransformationMatrixes.length > 0) {
          const m = results.facialTransformationMatrixes[0].data;
          if (m && m.length >= 16) {
            pitchDeg = Math.asin(Math.max(-1, Math.min(1, -m[9]))) * (180 / Math.PI);
            yawDeg = Math.atan2(m[8], m[10]) * (180 / Math.PI);
            rollDeg = Math.atan2(m[1], m[5]) * (180 / Math.PI);
            isPoseCentered = Math.abs(pitchDeg) < 22 && Math.abs(yawDeg) < 22;
          }
        }
      }

      const { upperBodyMotionEnergy, faceOcclusionRatio } = computeKinesicMotionAndOcclusion(
        imageBitmap,
        landmarksDetected
      );

      self.postMessage({
        type: 'FRAME_PROCESSED',
        payload: {
          timestamp,
          blendshapes,
          headPose: {
            pitchDeg: Math.round(pitchDeg),
            yawDeg: Math.round(yawDeg),
            rollDeg: Math.round(rollDeg),
            isPoseCentered,
          },
          upperBodyMotionEnergy,
          faceOcclusionRatio,
          landmarksDetected,
        },
      });
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Frame processing error';
      self.postMessage({ type: 'FRAME_ERROR', error: errorMsg });
    } finally {
      if (imageBitmap && typeof imageBitmap.close === 'function') {
        imageBitmap.close();
      }
    }
  }
};
