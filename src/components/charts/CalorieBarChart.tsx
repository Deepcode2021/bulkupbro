'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { CalorieEntryPoint } from '@/lib/analytics';
import { formatShortDate } from '@/lib/dates';

interface CalorieBarChartProps {
  points: CalorieEntryPoint[];
  targetCalories: number | null;
}

export function CalorieBarChart({
  points,
  targetCalories,
}: CalorieBarChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    setWidth(el.clientWidth || 640);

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

  const height = 240;
  const padLeft = 48;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 32;
  const plotW = Math.max(120, width - padLeft - padRight);
  const plotH = height - padTop - padBottom;

  const { maxKcal, yTicks, bars, targetY, xTickIndices } = useMemo(() => {
    const maxData = Math.max(
      0,
      ...points.map((p) => p.totalKcal),
      targetCalories ?? 0
    );
    const roundedMax = Math.max(1500, Math.ceil((maxData * 1.12) / 500) * 500);

    const toY = (kcal: number) =>
      padTop + ((roundedMax - kcal) / roundedMax) * plotH;

    const slotW = points.length > 0 ? plotW / points.length : plotW;
    const barW = Math.max(
      2,
      Math.min(28, slotW * (points.length <= 10 ? 0.56 : 0.68))
    );

    const computedBars = points.map((point, idx) => {
      const centerX = padLeft + slotW * idx + slotW / 2;
      const x = centerX - barW / 2;
      const y = point.hasMeals ? toY(point.totalKcal) : padTop + plotH - 2;
      const barH = point.hasMeals
        ? Math.max(3, padTop + plotH - y)
        : 2;

      return {
        point,
        x,
        centerX,
        y,
        width: barW,
        height: barH,
      };
    });

    const ticks = [0, 0.33, 0.66, 1].map((ratio) => {
      const val = Math.round((roundedMax * ratio) / 100) * 100;
      return { value: val, y: toY(val) };
    });

    const maxLabels = width < 440 ? 4 : 7;
    const indices: number[] = [];
    if (points.length <= maxLabels) {
      for (let i = 0; i < points.length; i++) indices.push(i);
    } else {
      const step = (points.length - 1) / (maxLabels - 1);
      for (let i = 0; i < maxLabels; i++) {
        indices.push(Math.round(i * step));
      }
    }

    return {
      maxKcal: roundedMax,
      yTicks: ticks,
      bars: computedBars,
      targetY: targetCalories !== null ? toY(targetCalories) : null,
      xTickIndices: Array.from(new Set(indices)),
    };
  }, [points, targetCalories, plotW, plotH, width]);

  const activeBar =
    hoveredIndex !== null && hoveredIndex >= 0 && hoveredIndex < bars.length
      ? bars[hoveredIndex]
      : null;

  const handlePointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (bars.length === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const relX = event.clientX - rect.left;
    let nearestIdx = 0;
    let nearestDist = Infinity;
    for (let i = 0; i < bars.length; i++) {
      const dist = Math.abs(bars[i].centerX - relX);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestIdx = i;
      }
    }
    setHoveredIndex(nearestIdx);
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
        aria-label="Daily calorie intake bar chart"
      >
        {/* Gridlines & Y labels */}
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
              className="fill-[#696E67] text-[11px] tabular-nums"
            >
              {tick.value >= 1000
                ? `${(tick.value / 1000).toFixed(tick.value % 1000 === 0 ? 0 : 1)}k`
                : tick.value}
            </text>
          </g>
        ))}

        {/* Bars */}
        {bars.map((bar, idx) => {
          const isHovered = idx === hoveredIndex;
          const hitsTarget =
            targetCalories !== null
              ? bar.point.totalKcal >= targetCalories
              : true;

          const fill = !bar.point.hasMeals
            ? '#2A2E2A'
            : hitsTarget
              ? '#B7F36B'
              : '#5A6557';

          return (
            <g key={bar.point.date}>
              {isHovered ? (
                <rect
                  x={bar.centerX - Math.max(bar.width / 2 + 4, 8)}
                  y={padTop}
                  width={Math.max(bar.width + 8, 16)}
                  height={plotH}
                  rx={4}
                  fill="#F5F5F0"
                  fillOpacity="0.04"
                />
              ) : null}
              <rect
                x={bar.x}
                y={bar.y}
                width={bar.width}
                height={bar.height}
                rx={Math.min(4, bar.width / 2)}
                fill={fill}
                fillOpacity={
                  !bar.point.hasMeals ? 0.6 : isHovered ? 1 : 0.88
                }
              />
            </g>
          );
        })}

        {/* Target reference line */}
        {targetY !== null && targetCalories !== null ? (
          <g>
            <line
              x1={padLeft}
              y1={targetY}
              x2={width - padRight}
              y2={targetY}
              stroke="#F5F5F0"
              strokeOpacity="0.45"
              strokeWidth="1.25"
              strokeDasharray="4 4"
            />
            <text
              x={width - padRight}
              y={targetY - 5}
              textAnchor="end"
              className="fill-[#F5F5F0]/75 text-[10px] font-medium"
            >
              Target {targetCalories.toLocaleString('en-US')}
            </text>
          </g>
        ) : null}

        {/* X-axis dates */}
        {xTickIndices.map((idx) => {
          const bar = bars[idx];
          if (!bar) return null;
          return (
            <text
              key={bar.point.date}
              x={bar.centerX}
              y={height - 8}
              textAnchor="middle"
              className="fill-[#696E67] text-[11px]"
            >
              {formatShortDate(bar.point.date)}
            </text>
          );
        })}
      </svg>

      {activeBar ? (
        <div
          className="pointer-events-none absolute top-2 z-10 min-w-[148px] rounded-xl border border-[#2A2E2A] bg-[#202320] px-3 py-2 text-xs shadow-[0_10px_28px_rgba(0,0,0,0.45)]"
          style={{
            left: Math.min(
              Math.max(activeBar.centerX - 74, 8),
              Math.max(8, width - 165)
            ),
          }}
        >
          <p className="font-medium text-[#969B94]">
            {formatShortDate(activeBar.point.date)}
          </p>
          {activeBar.point.hasMeals ? (
            <>
              <p className="mt-0.5 text-sm font-semibold tabular-nums text-[#F5F5F0]">
                {activeBar.point.totalKcal.toLocaleString('en-US')} kcal
              </p>
              <p className="mt-1 text-[11px] tabular-nums text-[#969B94]">
                B {activeBar.point.meals.breakfast ?? '—'} · L{' '}
                {activeBar.point.meals.lunch ?? '—'} · S{' '}
                {activeBar.point.meals.snacks ?? '—'} · D{' '}
                {activeBar.point.meals.dinner ?? '—'}
              </p>
            </>
          ) : (
            <p className="mt-0.5 text-xs text-[#696E67]">No meals logged</p>
          )}
        </div>
      ) : null}

      <span className="sr-only">Calorie scale up to {maxKcal} kcal</span>
    </div>
  );
}
