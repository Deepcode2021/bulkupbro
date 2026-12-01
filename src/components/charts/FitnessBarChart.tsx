'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { formatShortDate } from '@/lib/dates';

export interface FitnessBarPoint {
  date: string;
  value: number | null;
  source: string | null;
}

interface FitnessBarChartProps {
  points: FitnessBarPoint[];
  unitLabel: string;
  accentColor: string;
  ariaLabel: string;
}

export function FitnessBarChart({
  points,
  unitLabel,
  accentColor,
  ariaLabel,
}: FitnessBarChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(520);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    setWidth(el.clientWidth || 520);

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          setWidth(Math.round(entry.contentRect.width));
        }
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const height = 200;
  const padLeft = 44;
  const padRight = 12;
  const padTop = 14;
  const padBottom = 28;
  const plotW = Math.max(120, width - padLeft - padRight);
  const plotH = height - padTop - padBottom;

  const { yTicks, bars, xTickIndices } = useMemo(() => {
    const maxVal = Math.max(
      1,
      ...points.map((p) => (p.value !== null ? p.value : 0))
    );
    const stepBase = maxVal >= 2000 ? 1000 : maxVal >= 400 ? 200 : 50;
    const roundedMax = Math.max(
      stepBase,
      Math.ceil((maxVal * 1.15) / stepBase) * stepBase
    );

    const toY = (val: number) =>
      padTop + ((roundedMax - val) / roundedMax) * plotH;

    const slotW = points.length > 0 ? plotW / points.length : plotW;
    const barW = Math.max(
      2,
      Math.min(24, slotW * (points.length <= 10 ? 0.56 : 0.68))
    );

    const computedBars = points.map((pt, idx) => {
      const centerX = padLeft + slotW * idx + slotW / 2;
      const x = centerX - barW / 2;
      const hasValue = pt.value !== null && pt.value > 0;
      const y = hasValue ? toY(pt.value as number) : padTop + plotH - 2;
      const h = hasValue ? Math.max(3, padTop + plotH - y) : 2;
      return { point: pt, x, centerX, y, width: barW, height: h, hasValue };
    });

    const ticks = [0, 0.5, 1].map((ratio) => {
      const val = Math.round(roundedMax * ratio);
      return { val, y: toY(val) };
    });

    const maxLabels = width < 400 ? 4 : 6;
    const indices: number[] = [];
    if (points.length <= maxLabels) {
      for (let i = 0; i < points.length; i++) indices.push(i);
    } else {
      const step = (points.length - 1) / (maxLabels - 1);
      for (let i = 0; i < maxLabels; i++) indices.push(Math.round(i * step));
    }

    return {
      yTicks: ticks,
      bars: computedBars,
      xTickIndices: Array.from(new Set(indices)),
    };
  }, [points, plotW, plotH, width]);

  const activeBar =
    hoveredIndex !== null && hoveredIndex >= 0 && hoveredIndex < bars.length
      ? bars[hoveredIndex]
      : null;

  const handlePointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (bars.length === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const relX = event.clientX - rect.left;
    let nearest = 0;
    let dist = Infinity;
    for (let i = 0; i < bars.length; i++) {
      const d = Math.abs(bars[i].centerX - relX);
      if (d < dist) {
        dist = d;
        nearest = i;
      }
    }
    setHoveredIndex(nearest);
  };

  return (
    <div ref={containerRef} className="relative w-full select-none">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="block overflow-visible touch-pan-y"
        onPointerDown={handlePointerMove}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setHoveredIndex(null)}
        role="img"
        aria-label={ariaLabel}
      >
        {yTicks.map((tick, idx) => (
          <g key={idx}>
            <line
              x1={padLeft}
              y1={tick.y}
              x2={width - padRight}
              y2={tick.y}
              stroke="#262A26"
              strokeWidth="1"
            />
            <text
              x={padLeft - 8}
              y={tick.y + 4}
              textAnchor="end"
              className="fill-[#696E67] text-[10px] tabular-nums"
            >
              {tick.val >= 1000
                ? `${(tick.val / 1000).toFixed(tick.val % 1000 === 0 ? 0 : 1)}k`
                : tick.val}
            </text>
          </g>
        ))}

        {bars.map((bar, idx) => (
          <rect
            key={bar.point.date}
            x={bar.x}
            y={bar.y}
            width={bar.width}
            height={bar.height}
            rx={Math.min(4, bar.width / 2)}
            fill={bar.hasValue ? accentColor : '#2A2E2A'}
            fillOpacity={
              !bar.hasValue ? 0.6 : idx === hoveredIndex ? 1 : 0.85
            }
          />
        ))}

        {xTickIndices.map((idx) => {
          const bar = bars[idx];
          if (!bar) return null;
          return (
            <text
              key={bar.point.date}
              x={bar.centerX}
              y={height - 6}
              textAnchor="middle"
              className="fill-[#696E67] text-[10px]"
            >
              {formatShortDate(bar.point.date)}
            </text>
          );
        })}
      </svg>

      {activeBar ? (
        <div
          className="pointer-events-none absolute top-1 z-10 rounded-xl border border-[#2A2E2A] bg-[#202320] px-2.5 py-1.5 text-xs shadow-[0_10px_28px_rgba(0,0,0,0.45)]"
          style={{
            left: Math.min(
              Math.max(activeBar.centerX - 65, 8),
              Math.max(8, width - 150)
            ),
          }}
        >
          <p className="text-[11px] font-medium text-[#969B94]">
            {formatShortDate(activeBar.point.date)}
          </p>
          <p className="text-xs font-semibold tabular-nums text-[#F5F5F0]">
            {activeBar.point.value !== null
              ? `${activeBar.point.value.toLocaleString('en-US')} ${unitLabel}`
              : 'No data'}
          </p>
          {activeBar.point.source ? (
            <p className="text-[10px] text-[#696E67]">
              {activeBar.point.source}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
