import React, { useEffect, useRef } from 'react';

export type RewardVfxMode = 'none' | 'coin_rain' | 'fireworks' | 'jackpot';

interface RewardVfxCanvasProps {
  mode: RewardVfxMode;
  triggerKey: number;
  onComplete?: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'coin' | 'spark';
  rot: number;
  vrot: number;
}

export const RewardVfxCanvas: React.FC<RewardVfxCanvasProps> = ({
  mode,
  triggerKey,
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (mode === 'none' || triggerKey <= 0) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      const t = window.setTimeout(() => onComplete?.(), 900);
      return () => clearTimeout(t);
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const particles: Particle[] = [];
    const palette = ['#FFD700', '#00F5FF', '#FF28C8', '#A855F7', '#34D399', '#FEF08A'];

    const spawnBurst = (cx: number, cy: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const speed = 2.6 + Math.random() * 6.5;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 1.2,
          size: 3 + Math.random() * 4,
          color: palette[Math.floor(Math.random() * palette.length)],
          alpha: 1,
          life: 0,
          maxLife: 55 + Math.random() * 35,
          kind: 'spark',
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.2,
        });
      }
    };

    const spawnCoins = (count: number) => {
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * canvas.width,
          y: -20 - Math.random() * 260,
          vx: (Math.random() - 0.5) * 2.2,
          vy: 3.4 + Math.random() * 4.8,
          size: 8 + Math.random() * 7,
          color: i % 5 === 0 ? '#FEF08A' : '#FFD700',
          alpha: 1,
          life: 0,
          maxLife: 110 + Math.random() * 60,
          kind: 'coin',
          rot: Math.random() * Math.PI * 2,
          vrot: 0.08 + Math.random() * 0.12,
        });
      }
    };

    if (mode === 'coin_rain') {
      spawnCoins(75);
    } else if (mode === 'fireworks') {
      spawnBurst(canvas.width * 0.28, canvas.height * 0.34, 42);
      spawnBurst(canvas.width * 0.72, canvas.height * 0.3, 42);
      spawnBurst(canvas.width * 0.5, canvas.height * 0.24, 52);
    } else if (mode === 'jackpot') {
      spawnCoins(90);
      spawnBurst(canvas.width * 0.25, canvas.height * 0.32, 48);
      spawnBurst(canvas.width * 0.5, canvas.height * 0.22, 60);
      spawnBurst(canvas.width * 0.75, canvas.height * 0.32, 48);
    }

    let rafId = 0;
    const startTime = performance.now();
    const maxDurationMs = mode === 'jackpot' ? 3600 : 2800;

    const frame = (now: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += 1;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.kind === 'coin' ? 0.06 : 0.09;
        p.rot += p.vrot;
        p.alpha = Math.max(0, 1 - p.life / p.maxLife);

        if (p.life >= p.maxLife || p.y > canvas.height + 40) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        if (p.kind === 'coin') {
          const scaleX = Math.max(0.25, Math.abs(Math.cos(p.rot)));
          ctx.scale(scaleX, 1);
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#B45309';
          ctx.stroke();
          ctx.fillStyle = '#78350F';
          ctx.font = `bold ${Math.round(p.size)}px monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('฿', 0, 1);
        } else {
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.shadowBlur = 10;
          ctx.shadowColor = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 1.6);
        }
        ctx.restore();
      }

      if (particles.length > 0 && now - startTime < maxDurationMs) {
        rafId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        onComplete?.();
      }
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [mode, triggerKey, onComplete]);

  if (mode === 'none') return null;

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-[120]"
      aria-hidden="true"
    />
  );
};
