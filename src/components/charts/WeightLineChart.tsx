'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { WeightEntryPoint } from '@/lib/analytics';
import { formatShortDate } from '@/lib/dates';
import { formatWeight, kgToDisplayValue } from '@/lib/units';
import type { WeightUnit } from '@/types/bulklog';

interface WeightLineChartProps {
  points: WeightEntryPoint[];
  unit: WeightUnit;
  targetWeightKg: number | null;
}

export function WeightLineChart({
  points,
  unit,
  targetWeightKg,
}: WeightLineChartProps) {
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

  const height = 250;
  const padLeft = 48;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 32;
  const plotW = Math.max(120, width - padLeft - padRight);
  const plotH = height - padTop - padBottom;

  const {
    minDisplay,
    maxDisplay,
    yTicks,
    coords,
    linePath,
    areaPath,
    trendPath,
    targetY,
    xTickIndices,
  } = useMemo(() => {
    if (points.length === 0) {
      return {
        minDisplay: 0,
        maxDisplay: 100,
        yTicks: [],
        coords: [],
        linePath: '',
        areaPath: '',
        trendPath: '',
        targetY: null as number | null,
        xTickIndices: [] as number[],
      };
    }

    const displayWeights = points.map((p) => kgToDisplayValue(p.weightKg, unit));
    const displayTrends = points
      .map((p) => (p.trendKg !== null ? kgToDisplayValue(p.trendKg, unit) : null))
      .filter((v): v is number => v !== null);

    const allValues = [...displayWeights, ...displayTrends];
    let rawMin = Math.min(...allValues);
    let rawMax = Math.max(...allValues);

    const targetDisplay =
      targetWeightKg !== null ? kgToDisplayValue(targetWeightKg, unit) : null;
    const rawSpan = Math.max(0.5, rawMax - rawMin);

    // Include target line in domain only if reasonably close so scale trend isn't squashed
    const showTargetLine =
      targetDisplay !== null &&
      targetDisplay >= rawMin - Math.max(4, rawSpan * 1.2) &&
      targetDisplay <= rawMax + Math.max(4, rawSpan * 1.2);

    if (showTargetLine && targetDisplay !== null) {
      rawMin = Math.min(rawMin, targetDisplay);
      rawMax = Math.max(rawMax, targetDisplay);
    }

    const span = rawMax - rawMin;
    const padding = span < 0.8 ? 1.0 : span * 0.22;
    const domainMin = Math.floor((rawMin - padding) * 2) / 2;
    const domainMax = Math.ceil((rawMax + padding) * 2) / 2;
    const domainRange = Math.max(1, domainMax - domainMin);

    const toY = (val: number) =>
      padTop + ((domainMax - val) / domainRange) * plotH;

    const toX = (idx: number) => {
      if (points.length === 1) return padLeft + plotW / 2;
      return padLeft + (idx / (points.length - 1)) * plotW;
    };

    const computedCoords = points.map((p, idx) => {
      const val = kgToDisplayValue(p.weightKg, unit);
      const trendVal =
        p.trendKg !== null ? kgToDisplayValue(p.trendKg, unit) : null;
      return {
        x: toX(idx),
        y: toY(val),
        trendY: trendVal !== null ? toY(trendVal) : null,
        point: p,
        displayWeight: val,
      };
    });

    const mainPath = computedCoords
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');

    const area =
      computedCoords.length > 1
        ? `${mainPath} L ${computedCoords[computedCoords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${computedCoords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
        : '';

    const trendPoints = computedCoords.filter((c) => c.trendY !== null);
    const tPath =
      trendPoints.length >= 2
        ? trendPoints
            .map(
              (c, i) =>
                `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${(c.trendY as number).toFixed(1)}`
            )
            .join(' ')
        : '';

    const tickCount = 4;
    const ticks = Array.from({ length: tickCount }, (_, i) => {
      const value = domainMin + (domainRange * i) / (tickCount - 1);
      return { value, y: toY(value) };
    });

    const maxLabels = width < 440 ? 4 : 6;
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
      minDisplay: domainMin,
      maxDisplay: domainMax,
      yTicks: ticks,
      coords: computedCoords,
      linePath: mainPath,
      areaPath: area,
      trendPath: tPath,
      targetY: showTargetLine && targetDisplay !== null ? toY(targetDisplay) : null,
      xTickIndices: Array.from(new Set(indices)),
    };
  }, [points, unit, targetWeightKg, plotW, plotH, width]);

  const activeIndex =
    hoveredIndex !== null && hoveredIndex >= 0 && hoveredIndex < coords.length
      ? hoveredIndex
      : null;
  const activeCoord = activeIndex !== null ? coords[activeIndex] : null;

  const handlePointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (coords.length === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const relX = event.clientX - rect.left;
    let nearestIdx = 0;
    let nearestDist = Infinity;
    for (let i = 0; i < coords.length; i++) {
      const dist = Math.abs(coords[i].x - relX);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestIdx = i;
      }
    }
    setHoveredIndex(nearestIdx);
  };

  if (points.length === 0) {
    return null;
  }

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
        aria-label="Bodyweight progress chart"
      >
        <defs>
          <linearGradient id="bulklogWeightArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#B7F36B" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#B7F36B" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines + Y labels */}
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
              {tick.value.toFixed(1)}
            </text>
          </g>
        ))}

        {/* Optional Target Weight Line */}
        {targetY !== null && targetWeightKg !== null ? (
          <g>
            <line
              x1={padLeft}
              y1={targetY}
              x2={width - padRight}
              y2={targetY}
              stroke="#969B94"
              strokeOpacity="0.45"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            <text
              x={width - padRight}
              y={targetY - 5}
              textAnchor="end"
              className="fill-[#969B94] text-[10px]"
            >
              Target {formatWeight(targetWeightKg, unit)}
            </text>
          </g>
        ) : null}

        {/* Area fill */}
        {areaPath ? <path d={areaPath} fill="url(#bulklogWeightArea)" /> : null}

        {/* Smoothed 7-day rolling trend line */}
        {trendPath ? (
          <path
            d={trendPath}
            fill="none"
            stroke="#F5F5F0"
            strokeOpacity="0.45"
            strokeWidth="1.75"
            strokeDasharray="4 4"
            strokeLinecap="round"
          />
        ) : null}

        {/* Recorded weight line */}
        {coords.length > 1 ? (
          <path
            d={linePath}
            fill="none"
            stroke="#B7F36B"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}

        {/* Hover crosshair */}
        {activeCoord ? (
          <line
            x1={activeCoord.x}
            y1={padTop}
            x2={activeCoord.x}
            y2={padTop + plotH}
            stroke="#969B94"
            strokeOpacity="0.35"
            strokeWidth="1"
          />
        ) : null}

        {/* Data points */}
        {coords.map((c, idx) => {
          const isHovered = idx === activeIndex;
          const showDots = coords.length <= 25 || isHovered;
          if (!showDots) return null;
          return (
            <g key={c.point.date}>
              {isHovered ? (
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={7}
                  fill="#B7F36B"
                  fillOpacity="0.2"
                />
              ) : null}
              <circle
                cx={c.x}
                cy={c.y}
                r={isHovered ? 4.5 : coords.length === 1 ? 5 : 3}
                fill="#B7F36B"
                stroke="#181A18"
                strokeWidth="1.5"
              />
            </g>
          );
        })}

        {/* X-axis dates */}
        {xTickIndices.map((idx) => {
          const c = coords[idx];
          if (!c) return null;
          return (
            <text
              key={c.point.date}
              x={c.x}
              y={height - 8}
              textAnchor={
                idx === 0 && coords.length > 1
                  ? 'start'
                  : idx === coords.length - 1 && coords.length > 1
                    ? 'end'
                    : 'middle'
              }
              className="fill-[#696E67] text-[11px]"
            >
              {formatShortDate(c.point.date)}
            </text>
          );
        })}
      </svg>

      {/* Floating Tooltip */}
      {activeCoord ? (
        <div
          className="pointer-events-none absolute top-2 z-10 rounded-xl border border-[#2A2E2A] bg-[#202320] px-3 py-2 text-xs shadow-[0_10px_28px_rgba(0,0,0,0.45)]"
          style={{
            left: Math.min(Math.max(activeCoord.x - 65, 8), Math.max(8, width - 155)),
          }}
        >
          <p className="font-medium text-[#969B94]">
            {formatShortDate(activeCoord.point.date)}
          </p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums text-[#F5F5F0]">
            {formatWeight(activeCoord.point.weightKg, unit)}
          </p>
          {activeCoord.point.trendKg !== null ? (
            <p className="mt-0.5 text-[11px] tabular-nums text-[#969B94]">
              7d trend: {formatWeight(activeCoord.point.trendKg, unit)}
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Hidden domain aria description */}
      <span className="sr-only">
        Range from {minDisplay.toFixed(1)} to {maxDisplay.toFixed(1)} {unit}
      </span>
    </div>
  );
}
