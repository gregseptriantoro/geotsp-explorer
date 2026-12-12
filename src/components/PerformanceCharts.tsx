import React, { useMemo, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { AlgorithmBenchmark, AlgorithmId, CoordinateNode } from '../types/tsp';
import { factorial, formatDistance, formatDurationMs } from '../utils/tspEngine';

interface PerformanceChartsProps {
  nodes: CoordinateNode[];
  benchmarks: AlgorithmBenchmark[];
  symmetricPruning: boolean;
  previewAlgoId: AlgorithmId | null;
  onTogglePreviewAlgo: (algo: AlgorithmBenchmark) => void;
}

interface ComplexityPoint {
  n: number;
  exhaustiveOps: number;
  heldKarpOps: number;
  nnOps: number;
}

const COMPLEXITY_DATA: ComplexityPoint[] = Array.from({ length: 10 }, (_, idx) => {
  const n = idx + 3; // N = 3 .. 12
  const exh = Math.max(1, Math.floor(factorial(n - 1) / 2));
  const hk = n * n * Math.pow(2, n);
  const nn = n * n;
  return { n, exhaustiveOps: exh, heldKarpOps: hk, nnOps: nn };
});

function formatCompactCount(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)} jt`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1)} rb`;
  return val.toLocaleString('id-ID');
}

function estimateTimeText(ops: number): string {
  // ~15M simple ops/sec in JS single thread
  const ms = (ops / 15_000_000) * 1000;
  if (ms < 0.01) return '< 0,01 ms';
  if (ms < 1000) return `~${ms.toFixed(1)} ms`;
  return `~${(ms / 1000).toFixed(2)} dtk`;
}

export const PerformanceCharts: React.FC<PerformanceChartsProps> = ({
  nodes,
  benchmarks,
  symmetricPruning,
  previewAlgoId,
  onTogglePreviewAlgo,
}) => {
  const [scaleMode, setScaleMode] = useState<'log' | 'linear'>('log');
  const [hoveredN, setHoveredN] = useState<number | null>(null);
  const [metricView, setMetricView] = useState<'distance' | 'time'>('distance');

  const currentN = nodes.length;

  const maxDistance = useMemo(() => {
    const valid = benchmarks.filter((b) => !b.skipped && Number.isFinite(b.distanceKm));
    return Math.max(1, ...valid.map((b) => b.distanceKm));
  }, [benchmarks]);

  const maxTime = useMemo(() => {
    const valid = benchmarks.filter((b) => !b.skipped && Number.isFinite(b.timeMs));
    return Math.max(0.001, ...valid.map((b) => b.timeMs));
  }, [benchmarks]);

  const formatRouteLabels = (order: number[]) => {
    if (order.length === 0) return '—';
    const labels = order.map((idx) => nodes[idx]?.label ?? '?');
    labels.push(nodes[order[0]]?.label ?? '?');
    return labels.join(' → ');
  };

  // SVG dimensions for Complexity Curve
  const svgW = 560;
  const svgH = 290;
  const pad = { top: 24, right: 24, bottom: 40, left: 58 };
  const plotW = svgW - pad.left - pad.right;
  const plotH = svgH - pad.top - pad.bottom;

  const maxValLinear = COMPLEXITY_DATA[COMPLEXITY_DATA.length - 1].exhaustiveOps;
  const maxValLog = Math.log10(maxValLinear);

  const xForN = (n: number) => pad.left + ((n - 3) / 9) * plotW;

  const yForOps = (ops: number) => {
    const clamped = Math.max(1, ops);
    if (scaleMode === 'log') {
      const ratio = Math.log10(clamped) / maxValLog;
      return pad.top + plotH - ratio * plotH;
    }
    const ratio = clamped / maxValLinear;
    return pad.top + plotH - ratio * plotH;
  };

  const buildPath = (key: 'exhaustiveOps' | 'heldKarpOps' | 'nnOps') =>
    COMPLEXITY_DATA.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xForN(d.n).toFixed(1)} ${yForOps(d[key]).toFixed(1)}`).join(' ');

  const yTicks = useMemo(() => {
    if (scaleMode === 'log') {
      const powers = [1, 2, 3, 4, 5, 6, 7];
      return powers
        .filter((p) => p <= Math.ceil(maxValLog))
        .map((p) => {
          const val = Math.pow(10, p);
          return {
            val,
            y: yForOps(val),
            label: p >= 6 ? `10^${p}` : val.toLocaleString('id-ID'),
          };
        });
    }
    return [0.25, 0.5, 0.75, 1].map((frac) => {
      const val = Math.round(maxValLinear * frac);
      return {
        val,
        y: yForOps(val),
        label: formatCompactCount(val),
      };
    });
  }, [scaleMode, maxValLog, maxValLinear]);

  const activeHoverPoint =
    COMPLEXITY_DATA.find((d) => d.n === (hoveredN ?? (currentN >= 3 && currentN <= 12 ? currentN : 6))) ??
    COMPLEXITY_DATA[3];

  return (
    <section id="perbandingan" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Grafik Perbandingan Performa</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Benchmark jarak dan waktu eksekusi langsung pada koordinat Anda, serta proyeksi kompleksitas asimtotik.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Chart: Actual Benchmark on Active Nodes */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Benchmark Aktual ({nodes.length} Titik)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Klik algoritma untuk menampilkan rute pembanding pada OpenStreetMap
              </p>
            </div>

            <div className="inline-flex bg-slate-100 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setMetricView('distance')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  metricView === 'distance'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Total Jarak
              </button>
              <button
                type="button"
                onClick={() => setMetricView('time')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  metricView === 'time'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Waktu Eksekusi
              </button>
            </div>
          </div>

          {nodes.length < 2 ? (
            <div className="flex-1 flex items-center justify-center border border-dashed border-slate-200 rounded-lg p-8 text-center">
              <p className="text-sm text-slate-500">
                Tambahkan minimal 2 titik koordinat untuk menjalankan benchmark perbandingan algoritma.
              </p>
            </div>
          ) : (
            <div className="space-y-3 flex-1">
              {benchmarks.map((algo) => {
                const isPreviewing = previewAlgoId === algo.id;
                const barWidthPct = algo.skipped
                  ? 0
                  : metricView === 'distance'
                  ? Math.max(8, (algo.distanceKm / maxDistance) * 100)
                  : Math.max(4, (algo.timeMs / maxTime) * 100);

                return (
                  <div
                    key={algo.id}
                    className={`p-3.5 rounded-lg border transition-colors ${
                      isPreviewing
                        ? 'border-amber-400 bg-amber-50/40'
                        : 'border-slate-200 bg-white hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                          <span>{algo.name}</span>
                          <span className="text-xs font-mono font-normal text-slate-500">
                            {algo.complexity}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {algo.skipped ? algo.skipReason : formatRouteLabels(algo.order)}
                        </p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <div className="text-sm font-mono font-semibold tabular-nums text-slate-900">
                            {algo.skipped
                              ? 'Dilewati'
                              : metricView === 'distance'
                              ? formatDistance(algo.distanceKm)
                              : formatDurationMs(algo.timeMs)}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-500">
                            {algo.skipped
                              ? 'Batas N'
                              : metricView === 'distance'
                              ? algo.gapPct < 0.01
                                ? 'Optimal (+0,0%)'
                                : `+${algo.gapPct.toFixed(2)}% selisih`
                              : `${formatDistance(algo.distanceKm)}`}
                          </div>
                        </div>

                        {!algo.skipped && (
                          <button
                            type="button"
                            onClick={() => onTogglePreviewAlgo(algo)}
                            title={
                              isPreviewing
                                ? 'Sembunyikan rute pembanding'
                                : 'Lihat rute ini di peta'
                            }
                            className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                              isPreviewing
                                ? 'bg-amber-600 text-white border-amber-700'
                                : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:bg-slate-50'
                            }`}
                          >
                            {isPreviewing ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    {!algo.skipped && (
                      <div className="mt-2.5 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            metricView === 'distance'
                              ? algo.isOptimal
                                ? 'bg-emerald-600'
                                : 'bg-amber-500'
                              : algo.id === 'exhaustive'
                              ? 'bg-red-500'
                              : algo.id === 'held-karp'
                              ? 'bg-sky-600'
                              : 'bg-emerald-600'
                          }`}
                          style={{ width: `${barWidthPct}%` }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Chart: Asymptotic Complexity Growth Curve */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Kurva Pertumbuhan Operasi (N = 3 s.d. 12)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Perbandingan jumlah operasi evaluasi terhadap jumlah titik koordinat
              </p>
            </div>

            <div className="inline-flex bg-slate-100 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setScaleMode('log')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  scaleMode === 'log'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Skala Log₁₀
              </button>
              <button
                type="button"
                onClick={() => setScaleMode('linear')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  scaleMode === 'linear'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Skala Linear
              </button>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-auto select-none"
              role="img"
              aria-label="Grafik perbandingan kompleksitas waktu TSP dari N=3 sampai N=12"
            >
              {/* Horizontal Grid Lines */}
              {yTicks.map((tick) => (
                <g key={tick.val}>
                  <line
                    x1={pad.left}
                    y1={tick.y}
                    x2={svgW - pad.right}
                    y2={tick.y}
                    stroke="#E2E8F0"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={pad.left - 8}
                    y={tick.y + 4}
                    textAnchor="end"
                    className="fill-slate-500 text-[10px] font-mono"
                  >
                    {tick.label}
                  </text>
                </g>
              ))}

              {/* Axes */}
              <line
                x1={pad.left}
                y1={pad.top}
                x2={pad.left}
                y2={pad.top + plotH}
                stroke="#94A3B8"
              />
              <line
                x1={pad.left}
                y1={pad.top + plotH}
                x2={svgW - pad.right}
                y2={pad.top + plotH}
                stroke="#94A3B8"
              />

              {/* X Axis Labels */}
              {COMPLEXITY_DATA.map((d) => {
                const x = xForN(d.n);
                const isCurrent = d.n === currentN;
                return (
                  <g key={d.n}>
                    <text
                      x={x}
                      y={pad.top + plotH + 18}
                      textAnchor="middle"
                      className={`text-[11px] font-mono ${
                        isCurrent ? 'fill-slate-900 font-bold' : 'fill-slate-500'
                      }`}
                    >
                      {d.n}
                    </text>
                  </g>
                );
              })}

              <text
                x={pad.left + plotW / 2}
                y={svgH - 4}
                textAnchor="middle"
                className="fill-slate-500 text-[11px]"
              >
                Jumlah Titik Koordinat (N)
              </text>

              {/* Current N Vertical Indicator */}
              {currentN >= 3 && currentN <= 12 && (
                <g>
                  <line
                    x1={xForN(currentN)}
                    y1={pad.top}
                    x2={xForN(currentN)}
                    y2={pad.top + plotH}
                    stroke="#0F172A"
                    strokeWidth={1.25}
                    strokeDasharray="4 4"
                    opacity={0.45}
                  />
                </g>
              )}

              {/* Curves */}
              <path
                d={buildPath('exhaustiveOps')}
                fill="none"
                stroke="#DC2626"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={buildPath('heldKarpOps')}
                fill="none"
                stroke="#0284C7"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={buildPath('nnOps')}
                fill="none"
                stroke="#059669"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Interactive Hover Columns & Dots */}
              {COMPLEXITY_DATA.map((d) => {
                const x = xForN(d.n);
                const isSelected = activeHoverPoint.n === d.n;
                return (
                  <g key={`pt-${d.n}`}>
                    <circle
                      cx={x}
                      cy={yForOps(d.exhaustiveOps)}
                      r={isSelected ? 4.5 : 3}
                      fill="#DC2626"
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                    />
                    <circle
                      cx={x}
                      cy={yForOps(d.heldKarpOps)}
                      r={isSelected ? 4.5 : 3}
                      fill="#0284C7"
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                    />
                    <circle
                      cx={x}
                      cy={yForOps(d.nnOps)}
                      r={isSelected ? 4.5 : 3}
                      fill="#059669"
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                    />
                    <rect
                      x={x - plotW / 20}
                      y={pad.top}
                      width={plotW / 10}
                      height={plotH + 20}
                      fill="transparent"
                      className="cursor-crosshair"
                      onMouseEnter={() => setHoveredN(d.n)}
                      onMouseLeave={() => setHoveredN(null)}
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Interactive Readout Bar below Chart */}
          <div className="mt-3 pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="flex items-start gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600 mt-1 shrink-0" />
              <div>
                <div className="font-medium text-slate-900">
                  Exhaustive (N={activeHoverPoint.n})
                </div>
                <div className="font-mono tabular-nums text-slate-600">
                  {formatCompactCount(
                    symmetricPruning
                      ? activeHoverPoint.exhaustiveOps
                      : activeHoverPoint.exhaustiveOps * 2
                  )}{' '}
                  rute ({estimateTimeText(activeHoverPoint.exhaustiveOps)})
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-600 mt-1 shrink-0" />
              <div>
                <div className="font-medium text-slate-900">Held-Karp DP</div>
                <div className="font-mono tabular-nums text-slate-600">
                  {formatCompactCount(activeHoverPoint.heldKarpOps)} op (
                  {estimateTimeText(activeHoverPoint.heldKarpOps)})
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 mt-1 shrink-0" />
              <div>
                <div className="font-medium text-slate-900">Nearest Neighbor</div>
                <div className="font-mono tabular-nums text-slate-600">
                  {formatCompactCount(activeHoverPoint.nnOps)} op (
                  {estimateTimeText(activeHoverPoint.nnOps)})
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
