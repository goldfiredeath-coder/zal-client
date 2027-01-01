import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

const CANVAS = 1254;

const LAYER_URLS = [
  '/logo/base.webp',
  '/logo/triangle-left.webp',
  '/logo/triangle-right.webp',
  '/logo/athlete.webp',
  '/logo/text-kogda.webp',
  '/logo/text-v-zal.webp',
  '/logo/calendar.webp',
];

type Box = { x: number; y: number; w: number };

const LAYERS: Record<string, Box> = {
  base: { x: 0, y: 0, w: 1254 },
  triangleLeft: { x: 95, y: 145, w: 532 },
  triangleRight: { x: 626, y: 145, w: 540 },
  athlete: { x: 45, y: 25, w: 1171 },
  textKogda: { x: 265, y: 625, w: 701 },
  textVZal: { x: 80, y: 685, w: 1076 },
  calendar: { x: 200, y: 970, w: 851 },
};

function layerStyle(box: Box): CSSProperties {
  return {
    left: `${(box.x / CANVAS) * 100}%`,
    top: `${(box.y / CANVAS) * 100}%`,
    width: `${(box.w / CANVAS) * 100}%`,
  };
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  age: number;
  puff: boolean;
  shade: number;
}

const CHALK_SOURCES = [
  { x: 0.4, y: 0.4 },
  { x: 0.6, y: 0.4 },
  { x: 0.45, y: 0.41 },
  { x: 0.55, y: 0.41 },
  { x: 0.43, y: 0.27 },
  { x: 0.57, y: 0.27 },
  { x: 0.37, y: 0.33 },
  { x: 0.63, y: 0.33 },
];

export default function IntroSplash({ onDone }: { onDone: () => void }) {
  const [ready, setReady] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const doneRef = useRef(false);
  const finishTimerRef = useRef(0);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    setLeaving(true);
    window.clearTimeout(finishTimerRef.current);
    finishTimerRef.current = window.setTimeout(() => onDone(), 520);
  }, [onDone]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      doneRef.current = true;
      onDone();
      return;
    }

    let cancelled = false;
    let loaded = 0;
    const timeout = window.setTimeout(() => {
      if (!cancelled) setReady(true);
    }, 900);

    for (const url of LAYER_URLS) {
      const img = new Image();
      const onLoad = () => {
        loaded += 1;
        if (loaded === LAYER_URLS.length) {
          window.clearTimeout(timeout);
          if (!cancelled) setReady(true);
        }
      };
      img.onload = onLoad;
      img.onerror = onLoad;
      img.src = url;
    }

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      window.clearTimeout(finishTimerRef.current);
    };
  }, [onDone]);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(finish, 4500);
    return () => window.clearTimeout(timer);
  }, [ready, finish]);

  useEffect(() => {
    if (!ready) return;
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = stage.clientWidth;
    if (!size) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    ctx.scale(dpr, dpr);

    const particles: Particle[] = [];
    const start = performance.now();
    const emitStart = 220;
    const emitEnd = 1300;
    let last = start;
    let acc = 0;
    let raf = 0;

    const spawn = () => {
      const src = CHALK_SOURCES[Math.floor(Math.random() * CHALK_SOURCES.length)];
      const puff = Math.random() < 0.26;
      const life = puff ? 1.3 + Math.random() * 0.9 : 0.8 + Math.random() * 1.1;
      particles.push({
        x: src.x + (Math.random() - 0.5) * 0.06,
        y: src.y + (Math.random() - 0.5) * 0.04,
        vx: (Math.random() - 0.5) * 0.2,
        vy: -0.06 + Math.random() * 0.24,
        r: puff ? 0.012 + Math.random() * 0.018 : 0.0012 + Math.random() * 0.0022,
        life,
        age: 0,
        puff,
        shade: 225 + Math.floor(Math.random() * 30),
      });
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const elapsed = now - start;

      if (elapsed >= emitStart && elapsed <= emitEnd) {
        acc += dt * 130;
        while (acc >= 1 && particles.length < 220) {
          acc -= 1;
          spawn();
        }
      }

      ctx.clearRect(0, 0, size, size);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.age += dt;
        if (p.age >= p.life || p.y > 1.08) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += (p.puff ? 0.1 : 0.62) * dt;
        p.vx *= 1 - 0.5 * dt;

        const fade = 1 - p.age / p.life;
        const alpha = p.puff ? fade * 0.2 : fade * 0.85;
        ctx.fillStyle = `rgba(${p.shade}, ${p.shade}, ${p.shade}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x * size, p.y * size, Math.max(0.6, p.r * size), 0, Math.PI * 2);
        ctx.fill();
      }

      if (elapsed < emitEnd + 2300) {
        raf = window.requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, size, size);
      }
    };

    raf = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(raf);
      ctx.clearRect(0, 0, size, size);
    };
  }, [ready]);

  return (
    <div
      className={`logo-intro${leaving ? ' leaving' : ''}`}
      onClick={finish}
      role="button"
      tabIndex={-1}
      aria-label="Заставка"
    >
      <div className={`logo-stage${ready ? ' playing' : ''}`} ref={stageRef}>
        <div className="logo-shake">
          <img className="logo-layer logo-base" src="/logo/base.webp" style={layerStyle(LAYERS.base)} alt="" draggable={false} />
          <img className="logo-layer logo-tri logo-tri-left" src="/logo/triangle-left.webp" style={layerStyle(LAYERS.triangleLeft)} alt="" draggable={false} />
          <img className="logo-layer logo-tri logo-tri-right" src="/logo/triangle-right.webp" style={layerStyle(LAYERS.triangleRight)} alt="" draggable={false} />
          <img className="logo-layer logo-athlete" src="/logo/athlete.webp" style={layerStyle(LAYERS.athlete)} alt="" draggable={false} />
          <canvas className="logo-chalk" ref={canvasRef} />
          <img className="logo-layer logo-text-kogda" src="/logo/text-kogda.webp" style={layerStyle(LAYERS.textKogda)} alt="" draggable={false} />
          <img className="logo-layer logo-text-v-zal" src="/logo/text-v-zal.webp" style={layerStyle(LAYERS.textVZal)} alt="" draggable={false} />
          <img className="logo-layer logo-calendar" src="/logo/calendar.webp" style={layerStyle(LAYERS.calendar)} alt="" draggable={false} />
          <span className="logo-flash" />
        </div>
      </div>
      <span className="logo-skip">нажми, чтобы пропустить</span>
    </div>
  );
}
