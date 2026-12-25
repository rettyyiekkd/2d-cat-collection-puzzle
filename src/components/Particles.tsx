import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

export interface BurstOptions {
  n?: number;
  colors?: string[];
  speed?: number;
  size?: number;
  gravity?: number;
  shapes?: ("circle" | "star" | "rect" | "paw")[];
  spread?: number;
}

export interface ParticlesApi {
  burst: (x: number, y: number, opts?: BurstOptions) => void;
  confetti: () => void;
}

interface P {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  rot: number;
  vr: number;
  shape: "circle" | "star" | "rect" | "paw";
  gravity: number;
}

const DEFAULT_COLORS = ["#FFB25E", "#FF8FA3", "#7FD8BE", "#7EC4F2", "#C3A6F2", "#FFD75E"];

function drawStar(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const x = Math.cos(a) * rad;
    const y = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawPaw(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  ctx.ellipse(0, r * 0.25, r * 0.62, r * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.ellipse(i * r * 0.55, -r * 0.42, r * 0.24, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

const Particles = forwardRef<ParticlesApi>(function Particles(_props, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const parts = useRef<P[]>([]);
  const raf = useRef(0);

  useImperativeHandle(ref, () => ({
    burst(x, y, opts = {}) {
      const n = opts.n ?? 14;
      const colors = opts.colors ?? DEFAULT_COLORS;
      const speed = opts.speed ?? 260;
      const size = opts.size ?? 7;
      const shapes = opts.shapes ?? ["circle", "star", "rect"];
      const gravity = opts.gravity ?? 620;
      const spread = opts.spread ?? Math.PI * 2;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * spread - spread / 2 - Math.PI / 2;
        const v = speed * (0.4 + Math.random() * 0.8);
        parts.current.push({
          x, y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          life: 0,
          maxLife: 0.6 + Math.random() * 0.5,
          color: colors[Math.floor(Math.random() * colors.length)],
          size: size * (0.6 + Math.random() * 0.8),
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 12,
          shape: shapes[Math.floor(Math.random() * shapes.length)],
          gravity,
        });
      }
    },
    confetti() {
      const w = window.innerWidth;
      for (let i = 0; i < 90; i++) {
        const x = Math.random() * w;
        parts.current.push({
          x,
          y: -20 - Math.random() * 80,
          vx: (Math.random() - 0.5) * 80,
          vy: 120 + Math.random() * 160,
          life: 0,
          maxLife: 2.2 + Math.random() * 1.2,
          color: DEFAULT_COLORS[Math.floor(Math.random() * DEFAULT_COLORS.length)],
          size: 6 + Math.random() * 7,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 14,
          shape: Math.random() < 0.5 ? "rect" : Math.random() < 0.5 ? "circle" : "paw",
          gravity: 60,
        });
      }
    },
  }));

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let last = performance.now();
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      const arr = parts.current;
      for (let i = arr.length - 1; i >= 0; i--) {
        const p = arr[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          arr.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        const alpha = 1 - p.life / p.maxLife;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        if (p.shape === "circle") {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === "rect") {
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        } else if (p.shape === "star") {
          drawStar(ctx, p.size * 0.75);
        } else {
          drawPaw(ctx, p.size * 0.7);
        }
        ctx.restore();
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf.current);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-[95]"
      aria-hidden
    />
  );
});

export default Particles;
