import { FilesetResolver, HandLandmarker, HandLandmarkerResult } from '@mediapipe/tasks-vision';

export class HandTrackerService {
  private landmarker: HandLandmarker | null = null;
  private loadingPromise: Promise<HandLandmarker> | null = null;
  private lastTimestamp = -1;

  public async init(): Promise<HandLandmarker> {
    if (this.landmarker) {
      return this.landmarker;
    }
    if (this.loadingPromise) {
      return this.loadingPromise;
    }

    this.loadingPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');

      try {
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: '/mediapipe/hand_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.5,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
      } catch {
        // Fallback to CPU delegate if WebGL delegate fails on certain devices
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: '/mediapipe/hand_landmarker.task',
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.5,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
      }

      return this.landmarker;
    })();

    return this.loadingPromise;
  }

  public detectVideoFrame(
    video: HTMLVideoElement,
    nowMs: number
  ): HandLandmarkerResult | null {
    if (!this.landmarker || video.readyState < 2) {
      return null;
    }

    // MediaPipe requires strictly monotonically increasing timestamps
    const ts = nowMs <= this.lastTimestamp ? this.lastTimestamp + 1 : Math.floor(nowMs);
    this.lastTimestamp = ts;

    return this.landmarker.detectForVideo(video, ts);
  }

  public dispose(): void {
    if (this.landmarker) {
      this.landmarker.close();
      this.landmarker = null;
    }
    this.loadingPromise = null;
  }
}
