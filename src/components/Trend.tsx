import { useEffect, useRef, useState } from 'react';

export interface Point { value: number; label: string }

const H = 120, TOP = 10, BOTTOM = 8, LEFT = 24, RIGHT = 14;

/** One score over time, out of ten. Hover, or focus and use the arrow keys, to read each round. */
export function Trend({ name, points }: { name: string; points: Point[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(300);
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const sizer = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    if (box.current) sizer.observe(box.current);
    return () => sizer.disconnect();
  }, []);

  const last = points.length - 1;
  const x = (i: number) => (last ? LEFT + (i / last) * (width - LEFT - RIGHT) : (LEFT + width - RIGHT) / 2);
  const y = (v: number) => TOP + (1 - v / 10) * (H - TOP - BOTTOM);
  const shown = points[at ?? last];
  const step = (by: number) => setAt(Math.min(last, Math.max(0, (at ?? last) + by)));

  return (
    <figure className="trend">
      <figcaption><b>{name}</b><span>{shown.value}/10</span></figcaption>
      <div ref={box} tabIndex={0} role="img" aria-label={`${name}, oldest to newest: ${points.map((p) => p.value).join(', ')}`}
        onPointerMove={(e) => {
          const left = e.clientX - e.currentTarget.getBoundingClientRect().left;
          setAt(last ? Math.min(last, Math.max(0, Math.round(((left - LEFT) / (width - LEFT - RIGHT)) * last))) : 0);
        }}
        onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
        onKeyDown={(e) => { if (e.key === 'ArrowLeft') { step(-1); e.preventDefault(); } if (e.key === 'ArrowRight') { step(1); e.preventDefault(); } }}>
        <svg width={width} height={H} aria-hidden="true">
          {[0, 5, 10].map((v) => <g key={v}><line className="gridline" x1={LEFT} x2={width - RIGHT} y1={y(v)} y2={y(v)} /><text x={LEFT - 7} y={y(v) + 4} textAnchor="end">{v}</text></g>)}
          {at !== null && <line className="cross" x1={x(at)} x2={x(at)} y1={TOP} y2={H - BOTTOM} />}
          <polyline points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')} />
          <circle cx={x(at ?? last)} cy={y(shown.value)} r={5} />
        </svg>
      </div>
      <p className="soft">{shown.label}</p>
    </figure>
  );
}
