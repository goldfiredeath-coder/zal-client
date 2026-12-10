export interface WeightPoint {
  date: string;
  roma: number | null;
  zhenya: number | null;
}

const VIEW_W = 400;
const VIEW_H = 200;
const PAD_X = 34;
const PAD_Y = 24;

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

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;

  const x = (i: number) =>
    points.length === 1 ? VIEW_W / 2 : PAD_X + (i * (VIEW_W - 2 * PAD_X)) / (points.length - 1);
  const y = (v: number) => VIEW_H - PAD_Y - ((v - min) / span) * (VIEW_H - 2 * PAD_Y);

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
      <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className="chart-svg" preserveAspectRatio="xMidYMid meet">
        <line x1={PAD_X} y1={y(min)} x2={VIEW_W - PAD_X} y2={y(min)} className="chart-grid" />
        <line x1={PAD_X} y1={y(max)} x2={VIEW_W - PAD_X} y2={y(max)} className="chart-grid" />
        <text x={2} y={y(max) + 4} className="chart-axis">{max}</text>
        <text x={2} y={y(min) + 4} className="chart-axis">{min}</text>

        <path d={linePath('roma')} className="chart-line chart-line-roma" />
        <path d={linePath('zhenya')} className="chart-line chart-line-zhenya" />
        {dots('roma')}
        {dots('zhenya')}

        <text x={PAD_X} y={VIEW_H - 6} className="chart-axis">{shortDate(points[0].date)}</text>
        <text x={VIEW_W - PAD_X} y={VIEW_H - 6} className="chart-axis" textAnchor="end">
          {shortDate(points[points.length - 1].date)}
        </text>
      </svg>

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
