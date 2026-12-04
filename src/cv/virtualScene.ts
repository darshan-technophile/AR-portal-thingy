/**
 * Procedural optical studio scene rendered onto an offscreen canvas.
 * Allows users without a physical webcam (or before granting permissions)
 * to inspect all 6 real-time shader effects and 3 portal shapes interactively.
 */
export class VirtualSceneGenerator {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor(width = 1280, height = 720) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to create virtual scene 2D context');
    }
    this.ctx = ctx;
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  public renderFrame(timeSec: number, includeForegroundSubject = true): HTMLCanvasElement {
    const { width, height } = this.canvas;
    const ctx = this.ctx;

    // 1. Studio backdrop gradient
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, '#0F172A');
    bgGrad.addColorStop(0.5, '#1E293B');
    bgGrad.addColorStop(1, '#0B1120');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Architectural calibration grid (excellent for Swirl & Pixelation inspection)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    const step = 48;
    ctx.beginPath();
    for (let x = 0; x <= width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // 3. Static architectural columns & warm-to-cool luminance blocks (part of background plate)
    ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
    ctx.fillRect(96, 80, 180, height - 160);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.strokeRect(96, 80, 180, height - 160);

    ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
    ctx.fillRect(width - 276, 80, 180, height - 160);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
    ctx.strokeRect(width - 276, 80, 180, height - 160);

    // Concentric optical resolution chart in background center
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.22)';
    ctx.lineWidth = 1.5;
    for (let r = 45; r <= 225; r += 45) {
      ctx.beginPath();
      ctx.arc(width * 0.5, height * 0.5, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (includeForegroundSubject) {
      // 4. Moving optical foreground subject (demonstrates Invisibility / Background Reveal!)
      const orbX = width * 0.5 + Math.sin(timeSec * 0.9) * (width * 0.24);
      const orbY = height * 0.5 + Math.cos(timeSec * 0.65) * (height * 0.14);

      const radial = ctx.createRadialGradient(
        orbX - 28,
        orbY - 28,
        16,
        orbX,
        orbY,
        118
      );
      radial.addColorStop(0, '#FEF08A');
      radial.addColorStop(0.42, '#F97316');
      radial.addColorStop(0.78, '#DC2626');
      radial.addColorStop(1, 'rgba(127, 29, 29, 0)');

      ctx.fillStyle = radial;
      ctx.beginPath();
      ctx.arc(orbX, orbY, 118, 0, Math.PI * 2);
      ctx.fill();

      // Rotating geometric wireframe prism for Neon Edge & Swirl testing
      ctx.save();
      ctx.translate(width * 0.5, height * 0.5);
      ctx.rotate(timeSec * 0.4);
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3;
      const size = 148;
      ctx.strokeRect(-size / 2, -size / 2, size, size);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = '#FBBF24';
      ctx.strokeRect(-size / 2, -size / 2, size, size);
      ctx.restore();

      // Secondary orbiting high-contrast sphere
      const s2x = width * 0.5 - Math.cos(timeSec * 1.15) * (width * 0.22);
      const s2y = height * 0.5 + Math.sin(timeSec * 1.15) * (height * 0.16);
      const cyanGrad = ctx.createRadialGradient(s2x - 16, s2y - 16, 8, s2x, s2y, 68);
      cyanGrad.addColorStop(0, '#ECFEFF');
      cyanGrad.addColorStop(0.45, '#06B6D4');
      cyanGrad.addColorStop(1, 'rgba(8, 145, 178, 0)');
      ctx.fillStyle = cyanGrad;
      ctx.beginPath();
      ctx.arc(s2x, s2y, 68, 0, Math.PI * 2);
      ctx.fill();
    }

    return this.canvas;
  }
}
