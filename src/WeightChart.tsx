export interface WeightPoint {
  date: string;
  roma: number | null;
  zhenya: number | null;
}

const VIEW_H = 220;
const PAD_X = 38;
const PAD_TOP = 22;
const PAD_BOTTOM = 34;
const STEP = 56;

function shortDate(date: string): string {
  const [, m, d] = date.split('-');
  return `${d}.${m}`;
}

export default function WeightChart({ points }: { points: WeightPoint[] }) {
  const values = points
    .flatMap(p => [p.roma, p.zhenya])
    .filter((v): v is number => v !== null);

  if (points.length === 0 || values.length === 0) {
    return (
      <div className="weight-chart">
        <p className="chart-empty">
          Нет данных о весе. Впиши вес в «Истории тренировки» за сегодня — и точка появится тут.
        </p>
      </div>
    );
  }

  const width = Math.max(360, PAD_X * 2 + Math.max(points.length - 1, 0) * STEP);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;

  const x = (i: number) =>
    points.length === 1 ? width / 2 : PAD_X + i * STEP;
  const y = (v: number) =>
    VIEW_H - PAD_BOTTOM - ((v - min) / span) * (VIEW_H - PAD_TOP - PAD_BOTTOM);

  const linePath = (key: 'roma' | 'zhenya') => {
    let d = '';
    let open = false;
    points.forEach((p, i) => {
      const v = p[key];
      if (v === null) {
        open = false;
        return;
      }
      d += `${open ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)} `;
      open = true;
    });
    return d.trim();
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
          <line x1={PAD_X} y1={y(min)} x2={width - PAD_X} y2={y(min)} className="chart-grid" />
          <line x1={PAD_X} y1={y(max)} x2={width - PAD_X} y2={y(max)} className="chart-grid" />
          <text x={2} y={y(max) + 4} className="chart-axis">{max}</text>
          <text x={2} y={y(min) + 4} className="chart-axis">{min}</text>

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
