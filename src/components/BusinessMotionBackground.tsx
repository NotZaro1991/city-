import React, { useEffect, useRef } from 'react';

interface BusinessMotionBackgroundProps {
  intensity?: 'normal' | 'subtle';
}

interface CandleBar {
  x: number;
  width: number;
  baseY: number;
  bodyH: number;
  wickTop: number;
  wickBot: number;
  bullish: boolean;
  speed: number;
  phase: number;
}

interface DataParticle {
  x: number;
  y: number;
  vy: number;
  size: number;
  color: string;
  symbol: string;
  alpha: number;
}

export const BusinessMotionBackground: React.FC<BusinessMotionBackgroundProps> = ({
  intensity = 'normal',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // Skyline building silhouettes (deterministic financial district)
    const buildings = Array.from({ length: 34 }, (_, i) => {
      const seed = Math.sin(i * 12.9898) * 43758.5453;
      const frac = seed - Math.floor(seed);
      const frac2 = Math.abs(Math.sin(i * 78.233));
      return {
        slot: i,
        w: 38 + frac * 54,
        h: 72 + frac2 * 195,
        accent: i % 4 === 0 ? '#00F5FF' : i % 4 === 1 ? '#FFD700' : i % 4 === 2 ? '#FF28C8' : '#A020F0',
        windows: Math.floor(3 + frac * 4),
      };
    });

    // Floating financial candlesticks
    const candles: CandleBar[] = Array.from({ length: 28 }, (_, i) => ({
      x: (i / 28) * width,
      width: 7 + (i % 3) * 2,
      baseY: height * (0.34 + ((i * 19) % 35) / 100),
      bodyH: 18 + (i % 5) * 11,
      wickTop: 10 + (i % 4) * 6,
      wickBot: 8 + (i % 3) * 6,
      bullish: i % 3 !== 0,
      speed: 10 + (i % 4) * 4,
      phase: i * 0.65,
    }));

    // Subtle rising KPI / currency particles
    const symbols = ['฿', '▲', '◆', '$', '%', '★'];
    const colors = ['#00F5FF', '#FFD700', '#10B981', '#FF28C8', '#A855F7'];
    const particles: DataParticle[] = Array.from({ length: 26 }, (_, i) => ({
      x: ((i * 137.5) % 100) * 0.01 * width,
      y: ((i * 71.3) % 100) * 0.01 * height,
      vy: 14 + (i % 5) * 6,
      size: 11 + (i % 3) * 3,
      color: colors[i % colors.length],
      symbol: symbols[i % symbols.length],
      alpha: 0.12 + (i % 4) * 0.05,
    }));

    const alphaMul = intensity === 'subtle' ? 0.58 : 0.9;
    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    const drawFrame = (ts: number) => {
      if (document.hidden) {
        lastTs = ts;
        rafId = requestAnimationFrame(drawFrame);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      if (!prefersReduced) elapsed += dt;

      ctx.clearRect(0, 0, width, height);

      // 1. Deep futuristic financial gradient backdrop
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, '#050817');
      bgGrad.addColorStop(0.55, '#09102A');
      bgGrad.addColorStop(1, '#0D1336');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Subtle moving perspective financial grid
      const gridStep = 64;
      const gridOffset = (elapsed * 14) % gridStep;
      ctx.strokeStyle = `rgba(0, 245, 255, ${0.045 * alphaMul})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = -gridStep + gridOffset; x < width + gridStep; x += gridStep) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = (elapsed * 6) % gridStep; y < height; y += gridStep) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // 3. Soft drifting neon ambient orbs
      const orbs = [
        { x: width * (0.18 + Math.sin(elapsed * 0.25) * 0.05), y: height * 0.2, r: 280, c: `rgba(0, 245, 255, ${0.11 * alphaMul})` },
        { x: width * (0.82 + Math.cos(elapsed * 0.22) * 0.05), y: height * 0.25, r: 300, c: `rgba(160, 32, 240, ${0.13 * alphaMul})` },
        { x: width * (0.5 + Math.sin(elapsed * 0.18) * 0.08), y: height * 0.78, r: 340, c: `rgba(255, 40, 200, ${0.08 * alphaMul})` },
      ];
      for (const orb of orbs) {
        const g = ctx.createRadialGradient(orb.x, orb.y, 10, orb.x, orb.y, orb.r);
        g.addColorStop(0, orb.c);
        g.addColorStop(1, 'rgba(8, 11, 32, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Live moving candlestick market bars
      for (const bar of candles) {
        if (!prefersReduced) {
          bar.x -= bar.speed * dt;
          if (bar.x < -30) bar.x = width + 30;
        }
        const yWave = Math.sin(elapsed * 1.1 + bar.phase) * 14;
        const y = bar.baseY + yWave;
        const strokeColor = bar.bullish
          ? `rgba(16, 185, 129, ${0.22 * alphaMul})`
          : `rgba(255, 40, 200, ${0.18 * alphaMul})`;
        const fillColor = bar.bullish
          ? `rgba(0, 245, 255, ${0.11 * alphaMul})`
          : `rgba(255, 40, 200, ${0.1 * alphaMul})`;

        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(bar.x + bar.width / 2, y - bar.wickTop);
        ctx.lineTo(bar.x + bar.width / 2, y + bar.bodyH + bar.wickBot);
        ctx.stroke();

        ctx.fillStyle = fillColor;
        ctx.fillRect(bar.x, y, bar.width, bar.bodyH);
        ctx.strokeRect(bar.x, y, bar.width, bar.bodyH);
      }

      // 5. Dual animated glowing market trend lines (Cyan & Gold)
      const drawTrendLine = (
        baseRatio: number,
        amp: number,
        freq: number,
        speed: number,
        stroke: string,
        fillTop: string
      ) => {
        ctx.beginPath();
        const step = 32;
        for (let x = 0; x <= width + step; x += step) {
          const t = x * freq + elapsed * speed;
          const y =
            height * baseRatio -
            (x / width) * height * 0.08 +
            Math.sin(t) * amp +
            Math.cos(t * 0.55) * (amp * 0.5);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.lineTo(width + step, height);
        ctx.lineTo(0, height);
        ctx.closePath();
        const fillG = ctx.createLinearGradient(0, height * (baseRatio - 0.15), 0, height);
        fillG.addColorStop(0, fillTop);
        fillG.addColorStop(1, 'rgba(8, 11, 32, 0)');
        ctx.fillStyle = fillG;
        ctx.fill();
      };

      drawTrendLine(
        0.64,
        22,
        0.0045,
        0.85,
        `rgba(0, 245, 255, ${0.32 * alphaMul})`,
        `rgba(0, 245, 255, ${0.07 * alphaMul})`
      );
      drawTrendLine(
        0.72,
        18,
        0.0052,
        -0.62,
        `rgba(255, 215, 0, ${0.26 * alphaMul})`,
        `rgba(255, 215, 0, ${0.055 * alphaMul})`
      );

      // 6. Slowly scrolling metropolitan skyline silhouettes at the base
      const totalSkylineW = buildings.reduce((acc, b) => acc + b.w + 8, 0);
      const skylineScroll = (elapsed * 10) % totalSkylineW;
      let cursorX = -skylineScroll;
      for (let pass = 0; pass < 2; pass++) {
        for (const b of buildings) {
          if (cursorX + b.w > -10 && cursorX < width + 10) {
            const topY = height - b.h;
            ctx.fillStyle = `rgba(9, 14, 36, ${0.72 * alphaMul})`;
            ctx.fillRect(cursorX, topY, b.w, b.h);
            ctx.strokeStyle = `${b.accent}33`;
            ctx.lineWidth = 1;
            ctx.strokeRect(cursorX, topY, b.w, b.h);

            // Neon roofline strip
            ctx.fillStyle = `${b.accent}88`;
            ctx.fillRect(cursorX + 2, topY, b.w - 4, 2);

            // Subtle lit tower windows
            ctx.fillStyle = `${b.accent}28`;
            const cols = Math.max(2, Math.floor(b.w / 14));
            for (let r = 0; r < b.windows; r++) {
              for (let c = 0; c < cols; c++) {
                if ((r + c + b.slot) % 3 === 0) {
                  ctx.fillRect(cursorX + 6 + c * 11, topY + 12 + r * 18, 5, 8);
                }
              }
            }
          }
          cursorX += b.w + 8;
        }
      }

      // 7. Rising financial telemetry particles
      ctx.font = '700 12px "JetBrains Mono", "Kanit", sans-serif';
      for (const p of particles) {
        if (!prefersReduced) {
          p.y -= p.vy * dt;
          if (p.y < -20) {
            p.y = height + 20;
            p.x = ((p.x + 173) % Math.max(100, width));
          }
        }
        ctx.save();
        ctx.globalAlpha = p.alpha * alphaMul;
        ctx.fillStyle = p.color;
        ctx.fillText(p.symbol, p.x, p.y);
        ctx.restore();
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [intensity]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none select-none"
    />
  );
};
