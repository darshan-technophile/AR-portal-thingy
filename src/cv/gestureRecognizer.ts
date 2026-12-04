import { DetectedGesture, HandLandmarkPoint } from '../types/portal';

function dist2D(a: HandLandmarkPoint, b: HandLandmarkPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export interface HandAnalysis {
  centerX: number;
  centerY: number;
  pinchDistance: number;
  normalizedPinch: number;
  suggestedRadius: number;
  gesture: DetectedGesture;
  extendedCount: number;
}

/**
 * Computes hand center, scale-normalized pinch span, and discrete finger posture.
 * Uses MediaPipe 21-landmark topology:
 * 0: wrist, 4: thumb tip, 8: index tip, 12: middle tip, 16: ring tip, 20: pinky tip.
 */
export function analyzeHandLandmarks(
  landmarks: HandLandmarkPoint[],
  mirror: boolean
): HandAnalysis {
  const wrist = landmarks[0];
  const thumbCmc = landmarks[2];
  const thumbIp = landmarks[3];
  const thumbTip = landmarks[4];
  const indexMcp = landmarks[5];
  const indexPip = landmarks[6];
  const indexTip = landmarks[8];
  const middleMcp = landmarks[9];
  const middlePip = landmarks[10];
  const middleTip = landmarks[12];
  const ringMcp = landmarks[13];
  const ringPip = landmarks[14];
  const ringTip = landmarks[16];
  const pinkyMcp = landmarks[17];
  const pinkyPip = landmarks[18];
  const pinkyTip = landmarks[20];

  const palmSize = Math.max(dist2D(wrist, middleMcp), 0.04);

  // Distance from wrist to fingertip vs wrist to PIP joint is invariant to hand rotation
  const isFingerExtended = (
    tip: HandLandmarkPoint,
    pip: HandLandmarkPoint,
    mcp: HandLandmarkPoint
  ): boolean => {
    const tipDist = dist2D(wrist, tip);
    const pipDist = dist2D(wrist, pip);
    const mcpDist = dist2D(wrist, mcp);
    return tipDist > pipDist * 1.12 && tipDist > mcpDist * 1.35;
  };

  const indexUp = isFingerExtended(indexTip, indexPip, indexMcp);
  const middleUp = isFingerExtended(middleTip, middlePip, middleMcp);
  const ringUp = isFingerExtended(ringTip, ringPip, ringMcp);
  const pinkyUp = isFingerExtended(pinkyTip, pinkyPip, pinkyMcp);

  // Thumb extension measured by distance from pinky MCP relative to thumb IP
  const thumbOut =
    dist2D(thumbTip, pinkyMcp) > dist2D(thumbIp, pinkyMcp) * 1.08 &&
    dist2D(thumbTip, indexMcp) > palmSize * 0.42;

  const pinchDist = dist2D(thumbTip, indexTip);
  const normalizedPinch = pinchDist / palmSize;

  // Center portal midway between thumb & index tips when pinching/spanning,
  // gently blended toward middle MCP for stability
  const pinchMidX = (thumbTip.x + indexTip.x) * 0.5;
  const pinchMidY = (thumbTip.y + indexTip.y) * 0.5;
  const rawX = pinchMidX * 0.65 + middleMcp.x * 0.35;
  const rawY = pinchMidY * 0.65 + middleMcp.y * 0.35;

  const centerX = Math.min(0.96, Math.max(0.04, mirror ? 1 - rawX : rawX));
  const centerY = Math.min(0.96, Math.max(0.04, rawY));

  const fourFingersCount =
    (indexUp ? 1 : 0) + (middleUp ? 1 : 0) + (ringUp ? 1 : 0) + (pinkyUp ? 1 : 0);
  const extendedCount = fourFingersCount + (thumbOut ? 1 : 0);

  let gesture: DetectedGesture = 'open_palm';

  if (normalizedPinch < 0.36 && (middleUp || ringUp || !indexUp)) {
    gesture = 'pinch';
  } else if (fourFingersCount === 0 && !thumbOut && normalizedPinch < 0.55) {
    gesture = 'fist';
  } else if (normalizedPinch < 0.44 && !middleUp && !ringUp && !pinkyUp) {
    gesture = 'pinch';
  } else if (indexUp && !middleUp && !ringUp && !pinkyUp && !thumbOut) {
    gesture = 'one_finger';
  } else if (indexUp && middleUp && !ringUp && !pinkyUp) {
    gesture = 'two_fingers';
  } else if (indexUp && middleUp && ringUp && !pinkyUp) {
    gesture = 'three_fingers';
  } else if (indexUp && middleUp && ringUp && pinkyUp && !thumbOut) {
    gesture = 'four_fingers';
  } else if (fourFingersCount === 4 && thumbOut) {
    gesture = 'open_palm';
  } else if (normalizedPinch < 0.85 && !middleUp && !ringUp) {
    gesture = 'pinch';
  }

  // Also check thumb-cmc orientation for fist resilience
  if (
    fourFingersCount === 0 &&
    dist2D(thumbTip, thumbCmc) < palmSize * 0.65 &&
    normalizedPinch < 0.5
  ) {
    gesture = 'fist';
  }

  // Map normalized pinch [0.18 .. 1.40] -> radius [0.075 .. 0.34]
  const t = Math.min(1, Math.max(0, (normalizedPinch - 0.18) / 1.22));
  const suggestedRadius = 0.075 + t * 0.265;

  return {
    centerX,
    centerY,
    pinchDistance: pinchDist,
    normalizedPinch,
    suggestedRadius,
    gesture,
    extendedCount,
  };
}

export function formatGestureName(gesture: DetectedGesture): string {
  switch (gesture) {
    case 'pinch':
      return 'Pinch Resize';
    case 'open_palm':
      return 'Open Palm';
    case 'one_finger':
      return '1 Finger · Circle';
    case 'two_fingers':
      return '2 Fingers · Hexagon';
    case 'three_fingers':
      return '3 Fingers · Star';
    case 'four_fingers':
      return '4 Fingers · Cycle Effect';
    case 'fist':
      return 'Fist · Lock';
    default:
      return 'Tracking';
  }
}
