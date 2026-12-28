import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { computeWinRateSeries, formatWinDate } from '../game/stats';
import type { GameOutcomeRecord, StatsFilter, WinRatePoint } from '../game/types';

interface WinRateChartProps {
  outcomes: GameOutcomeRecord[];
  filter: StatsFilter;
}

const CHART_HEIGHT = 148;
const MARGIN = { top: 14, right: 12, bottom: 22, left: 36 };
const WINDOW_OPTIONS = [10, 20, 30] as const;

export function WinRateChart({ outcomes, filter }: WinRateChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const gradId = useId().replace(/:/g, '');

  const [width, setWidth] = useState(320);
  const [windowLimit, setWindowLimit] = useState<number>(30);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const totalMatching = useMemo(
    () =>
      filter === 'all'
        ? outcomes.length
        : outcomes.filter((o) => o.drawCount === filter).length,
    [outcomes, filter]
  );

  const data = useMemo(
    () => computeWinRateSeries(outcomes, filter, windowLimit),
    [outcomes, filter, windowLimit]
  );

  // Reset active tooltip cleanly whenever filter or data window changes
  useEffect(() => {
    setActiveIndex(null);
  }, [filter, windowLimit, outcomes.length]);

  // Responsive container measurement
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const nextWidth = Math.max(220, Math.floor(el.getBoundingClientRect().width));
      setWidth(nextWidth);
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const innerWidth = Math.max(10, width - MARGIN.left - MARGIN.right);
  const innerHeight = Math.max(10, CHART_HEIGHT - MARGIN.top - MARGIN.bottom);

  // D3 scales & path generators
  const geometry = useMemo(() => {
    if (data.length < 2) return null;

    const xScale = d3
      .scaleLinear()
      .domain([1, data.length])
      .range([0, innerWidth]);

    const yScale = d3
      .scaleLinear()
      .domain([0, 100])
      .range([innerHeight, 0]);

    const lineGen = d3
      .line<WinRatePoint>()
      .x((d) => xScale(d.index))
      .y((d) => yScale(d.winRatePercent))
      .curve(d3.curveMonotoneX);

    const areaGen = d3
      .area<WinRatePoint>()
      .x((d) => xScale(d.index))
      .y0(innerHeight)
      .y1((d) => yScale(d.winRatePercent))
      .curve(d3.curveMonotoneX);

    const xTicks =
      data.length <= 6
        ? data.map((d) => d.index)
        : Array.from(
            new Set([
              1,
              Math.round((data.length + 1) / 2),
              data.length,
            ])
          );

    return {
      xScale,
      yScale,
      linePath: lineGen(data) ?? '',
      areaPath: areaGen(data) ?? '',
      xTicks,
    };
  }, [data, innerWidth, innerHeight]);

  // Smooth D3 stroke reveal when data updates (honors prefers-reduced-motion)
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl || !geometry) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const path = d3.select(svgEl).select<SVGPathElement>('.winrate-line-path');
    const node = path.node();
    if (!node) return;

    if (reducedMotion || typeof node.getTotalLength !== 'function') {
      path.attr('stroke-dasharray', null).attr('stroke-dashoffset', null);
      return;
    }

    const totalLength = node.getTotalLength();
    path
      .interrupt()
      .attr('stroke-dasharray', `${totalLength} ${totalLength}`)
      .attr('stroke-dashoffset', totalLength)
      .transition()
      .duration(420)
      .ease(d3.easeCubicOut)
      .attr('stroke-dashoffset', 0)
      .on('end', () => {
        path.attr('stroke-dasharray', null).attr('stroke-dashoffset', null);
      });
  }, [geometry]);

  const activePoint =
    activeIndex !== null && activeIndex >= 0 && activeIndex < data.length
      ? data[activeIndex]
      : null;

  const handlePointerScrub = (e: React.PointerEvent<SVGRectElement>) => {
    if (!geometry || data.length < 2) return;
    const [rawX] = d3.pointer(e, e.currentTarget);
    const clampedX = Math.max(0, Math.min(innerWidth, rawX));
    const hoveredValue = geometry.xScale.invert(clampedX);

    const bisect = d3.bisector<WinRatePoint, number>((d) => d.index).center;
    const idx = Math.max(0, Math.min(data.length - 1, bisect(data, hoveredValue)));
    setActiveIndex(idx);
  };

  return (
    <section
      className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5"
      aria-label="Gráfico de evolução da taxa de vitória"
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-white/95 leading-tight">
            Evolução da taxa de vitória
          </h3>
          {activePoint ? (
            <p className="text-[11px] text-white/75 tabular-nums mt-0.5 truncate">
              Partida #{activePoint.index} ·{' '}
              <strong className="text-emerald-300 font-semibold">
                {activePoint.winRatePercent}%
              </strong>{' '}
              ({activePoint.winsSoFar}/{activePoint.gamesSoFar}) ·{' '}
              <span className={activePoint.won ? 'text-emerald-300' : 'text-rose-300'}>
                {activePoint.won ? 'Vitória' : 'Não concluída'}
              </span>
            </p>
          ) : (
            <p className="text-[11px] text-white/55 tabular-nums mt-0.5 flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
                Vitória
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full border-[1.5px] border-rose-300 bg-[#141A18] inline-block" />
                Não concluída
              </span>
            </p>
          )}
        </div>

        {totalMatching > 10 && (
          <div
            className="flex items-center gap-0.5 p-0.5 rounded-lg bg-white/[0.06] border border-white/10 shrink-0"
            role="group"
            aria-label="Quantidade de partidas no gráfico"
          >
            {WINDOW_OPTIONS.map((opt) => {
              const selected = windowLimit === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setWindowLimit(opt)}
                  className={`min-h-[28px] px-2 rounded-md text-[11px] font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-amber-300 ${
                    selected ? 'bg-amber-400 text-[#181207]' : 'text-white/65 hover:text-white'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div ref={containerRef} className="w-full relative select-none">
        {data.length < 2 || !geometry ? (
          <div className="h-[112px] rounded-xl border border-dashed border-white/12 bg-white/[0.02] flex items-center justify-center px-4 text-center">
            <p className="text-xs text-white/55 max-w-[260px]">
              {data.length === 0
                ? 'Conclua ou inicie mais partidas neste modo para acompanhar a evolução aqui.'
                : 'Jogue pelo menos mais 1 partida neste modo para desenhar a curva de evolução.'}
            </p>
          </div>
        ) : (
          <>
            <svg
              ref={svgRef}
              width={width}
              height={CHART_HEIGHT}
              viewBox={`0 0 ${width} ${CHART_HEIGHT}`}
              className="block w-full overflow-visible touch-none"
              role="img"
              aria-label={`Taxa de vitória acumulada nas últimas ${data.length} partidas: atual ${data[data.length - 1].winRatePercent}%`}
            >
              <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#34D399" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#34D399" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
                {/* Horizontal gridlines: 0%, 50%, 100% */}
                {[0, 50, 100].map((tick) => {
                  const y = geometry.yScale(tick);
                  return (
                    <g key={tick}>
                      <line
                        x1={0}
                        x2={innerWidth}
                        y1={y}
                        y2={y}
                        stroke={tick === 50 ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.09)'}
                        strokeDasharray={tick === 50 ? '3 3' : undefined}
                      />
                      <text
                        x={-7}
                        y={y}
                        dy="0.32em"
                        textAnchor="end"
                        fill="rgba(245,247,246,0.52)"
                        fontSize="10"
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {tick}%
                      </text>
                    </g>
                  );
                })}

                {/* X-axis tick labels */}
                {geometry.xTicks.map((tick) => {
                  const x = geometry.xScale(tick);
                  const anchor = tick === 1 ? 'start' : tick === data.length ? 'end' : 'middle';
                  return (
                    <text
                      key={tick}
                      x={x}
                      y={innerHeight + 15}
                      textAnchor={anchor}
                      fill="rgba(245,247,246,0.48)"
                      fontSize="10"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      #{tick}
                    </text>
                  );
                })}

                {/* Gradient area under line */}
                <path d={geometry.areaPath} fill={`url(#${gradId})`} />

                {/* Main D3 win-rate line */}
                <path
                  className="winrate-line-path"
                  d={geometry.linePath}
                  fill="none"
                  stroke="#34D399"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Active vertical crosshair */}
                {activePoint && (
                  <line
                    x1={geometry.xScale(activePoint.index)}
                    x2={geometry.xScale(activePoint.index)}
                    y1={0}
                    y2={innerHeight}
                    stroke="rgba(251,191,36,0.55)"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                )}

                {/* Outcome point dots */}
                {data.map((pt, idx) => {
                  const cx = geometry.xScale(pt.index);
                  const cy = geometry.yScale(pt.winRatePercent);
                  const isActive = idx === activeIndex;
                  const showAllDots = data.length <= 24;
                  if (!showAllDots && !isActive && idx !== data.length - 1 && idx !== 0) {
                    return null;
                  }
                  return (
                    <g key={pt.id}>
                      {isActive && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={8}
                          fill={pt.won ? 'rgba(52,211,153,0.22)' : 'rgba(251,113,133,0.22)'}
                        />
                      )}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isActive ? 4.5 : 3}
                        fill={pt.won ? '#34D399' : '#141A18'}
                        stroke={pt.won ? '#ECFDF5' : '#FDA4AF'}
                        strokeWidth={isActive ? 1.8 : 1.4}
                      />
                    </g>
                  );
                })}

                {/* Unified pointer/touch capture overlay */}
                <rect
                  x={0}
                  y={-8}
                  width={innerWidth}
                  height={innerHeight + 16}
                  fill="transparent"
                  className="cursor-crosshair"
                  onPointerDown={handlePointerScrub}
                  onPointerMove={handlePointerScrub}
                  onPointerLeave={() => setActiveIndex(null)}
                  onPointerCancel={() => setActiveIndex(null)}
                />
              </g>
            </svg>

            <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-white/48 tabular-nums">
              <span className="whitespace-nowrap truncate">
                {activePoint
                  ? `${formatWinDate(activePoint.completedAt)} · Comprar ${activePoint.drawCount}`
                  : `Últimas ${data.length} partida${data.length === 1 ? '' : 's'}`}
              </span>
              <span className="whitespace-nowrap shrink-0">
                {activePoint ? 'Afaste para sair' : 'Toque no gráfico'}
              </span>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
