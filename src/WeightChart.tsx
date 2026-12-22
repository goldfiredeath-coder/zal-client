export interface WeightPoint {
  date: string;
  roma: number | null;
  zhenya: number | null;
}

const VIEW_H = 240;
const PAD_X = 40;
const PAD_TOP = 18;
const PAD_BOTTOM = 34;
const STEP = 36;
const PLOT_TOP = PAD_TOP;
const PLOT_BOTTOM = VIEW_H - PAD_BOTTOM;

function shortDate(date: string): string {
  const [, m, d] = date.split('-');
  return `${d}.${m}`;
}

export default function WeightChart({
  points,
  emptyText,
  kgStep = 1,
}: {
  points: WeightPoint[];
  emptyText?: string;
  kgStep?: number;
}) {
  const values = points
    .flatMap(p => [p.roma, p.zhenya])
    .filter((v): v is number => v !== null);

  if (points.length === 0 || values.length === 0) {
    return (
      <div className="weight-chart">
        <p className="chart-empty">
          {emptyText ?? 'Нет данных о весе. Впиши вес в «Истории тренировки» за сегодня — и точка появится тут.'}
        </p>
      </div>
    );
  }

  const width = Math.max(320, PAD_X * 2 + Math.max(points.length - 1, 0) * STEP);
  const step = kgStep > 0 ? kgStep : 1;
  const minKg = Math.floor(Math.min(...values) / step) * step;
  let maxKg = Math.ceil(Math.max(...values) / step) * step;
  if (maxKg <= minKg) maxKg = minKg + step;
  const spanKg = maxKg - minKg;
  const plotHeight = PLOT_BOTTOM - PLOT_TOP;

  const x = (i: number) =>
    points.length === 1 ? width / 2 : PAD_X + i * STEP;
  const y = (v: number) =>
    PLOT_BOTTOM - ((v - minKg) / spanKg) * plotHeight;

  const kgTicks: number[] = [];
  for (let kg = minKg; kg <= maxKg; kg += step) {
    kgTicks.push(kg);
  }
  const labelStep = plotHeight / Math.max(kgTicks.length, 1) >= 12 ? 1 : 2;

  const linePath = (key: 'roma' | 'zhenya') => {
    const pts: { x: number; y: number }[] = [];
    points.forEach((p, i) => {
      const v = p[key];
      if (v !== null) pts.push({ x: x(i), y: y(v) });
    });
    return pts
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
      .join(' ');
  };

  const dots = (key: 'roma' | 'zhenya') =>
    points.map((p, i) => {
      const v = p[key];
      if (v === null) return null;
      return (
        <circle
          key={`${key}-${i}`}
          cx={x(i)}
          cy={y(v)}
          r={3.5}
          className={`chart-dot chart-dot-${key}`}
        />
      );
    });

  return (
    <div className="weight-chart">
      <div className="chart-scroll">
        <svg width={width} height={VIEW_H} className="chart-svg">
          {kgTicks.map(kg => (
            <line
              key={`grid-${kg}`}
              x1={PAD_X}
              y1={y(kg)}
              x2={width - PAD_X}
              y2={y(kg)}
              className="chart-grid"
            />
          ))}
          {kgTicks.map((kg, i) => (
            (i % labelStep === 0 || kg === maxKg) ? (
              <text key={`label-${kg}`} x={4} y={y(kg) + 3} className="chart-axis">
                {kg}
              </text>
            ) : null
          ))}

          <path d={linePath('roma')} className="chart-line chart-line-roma" />
          <path d={linePath('zhenya')} className="chart-line chart-line-zhenya" />
          {dots('roma')}
          {dots('zhenya')}

          {points.map((p, i) => (
            <text key={`d-${i}`} x={x(i)} y={VIEW_H - 10} className="chart-date" textAnchor="middle">
              {shortDate(p.date)}
            </text>
          ))}
        </svg>
      </div>

      <div className="chart-legend">
        <span className="chart-legend-item">
          <span className="chart-swatch chart-swatch-roma" /> Рома
        </span>
        <span className="chart-legend-item">
          <span className="chart-swatch chart-swatch-zhenya" /> Женя
        </span>
      </div>
    </div>
  );
}
