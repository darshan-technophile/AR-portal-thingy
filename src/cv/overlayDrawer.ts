import { TrackedHandInfo } from '../types/portal';

const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // Index
  [5, 9], [9, 10], [10, 11], [11, 12],  // Middle
  [9, 13], [13, 14], [14, 15], [15, 16],// Ring
  [13, 17], [17, 18], [18, 19], [19, 20],// Pinky
  [0, 17],                              // Palm base
];

export function drawHandOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  hands: TrackedHandInfo[],
  mirror: boolean,
  showLandmarks: boolean
): void {
  ctx.clearRect(0, 0, width, height);

  if (!showLandmarks || hands.length === 0) {
    return;
  }

  for (const hand of hands) {
    const color = hand.portalId === 'A' ? '#06B6D4' : '#F59E0B';
    const lm = hand.landmarks;

    if (lm.length >= 21) {
      // Draw skeletal connections
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
        const a = lm[startIdx];
        const b = lm[endIdx];
        const ax = (mirror ? 1 - a.x : a.x) * width;
        const ay = a.y * height;
        const bx = (mirror ? 1 - b.x : b.x) * width;
        const by = b.y * height;
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
      }
      ctx.stroke();

      // Draw pinch caliper line between thumb tip (4) and index tip (8)
      const thumb = lm[4];
      const index = lm[8];
      const tx = (mirror ? 1 - thumb.x : thumb.x) * width;
      const ty = thumb.y * height;
      const ix = (mirror ? 1 - index.x : index.x) * width;
      const iy = index.y * height;

      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(ix, iy);
      ctx.stroke();
      ctx.restore();

      // Draw 21 landmark nodes
      ctx.globalAlpha = 0.95;
      for (let i = 0; i < lm.length; i++) {
        const pt = lm[i];
        const px = (mirror ? 1 - pt.x : pt.x) * width;
        const py = pt.y * height;
        const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;

        ctx.beginPath();
        ctx.arc(px, py, isTip ? 4 : 2.2, 0, Math.PI * 2);
        ctx.fillStyle = isTip ? '#F8FAFC' : color;
        ctx.fill();
        if (isTip) {
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
    }

    // Draw center reticle & gesture dwell progress arc
    const cx = hand.centerX * width;
    const cy = hand.centerY * height;

    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.stroke();

    if (hand.dwellProgress > 0.05 && hand.dwellLabel) {
      ctx.beginPath();
      ctx.arc(
        cx,
        cy,
        20,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * Math.min(1, hand.dwellProgress)
      );
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'center';
      ctx.fillText(hand.dwellLabel, cx, cy - 28);
    }
  }
  ctx.globalAlpha = 1;
}
