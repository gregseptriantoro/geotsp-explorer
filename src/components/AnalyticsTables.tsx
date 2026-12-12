import React, { useState } from 'react';
import { BestRecord, CoordinateNode } from '../types/tsp';
import { formatDistance, formatDurationMs } from '../utils/tspEngine';

interface AnalyticsTablesProps {
  nodes: CoordinateNode[];
  distanceMatrix: number[][];
  records: BestRecord[];
  bestOrder: number[];
}

export const AnalyticsTables: React.FC<AnalyticsTablesProps> = ({
  nodes,
  distanceMatrix,
  records,
  bestOrder,
}) => {
  const [hoveredCell, setHoveredCell] = useState<{ row: number; col: number } | null>(null);

  const formatRoute = (order: number[]) => {
    if (order.length === 0) return '—';
    const labels = order.map((idx) => nodes[idx]?.label ?? '?');
    labels.push(nodes[order[0]]?.label ?? '?');
    return labels.join(' → ');
  };

  return (
    <section id="matriks-jarak" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Left: Discovery Log of Better Routes */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Riwayat Penemuan Rute Terpendek
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Setiap rekor rute yang lebih pendek selama pencarian Exhaustive Search
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {records.length} rekor
          </span>
        </div>

        {records.length === 0 ? (
          <div className="flex-1 flex items-center justify-center border border-dashed border-slate-200 rounded-lg p-6 text-center">
            <p className="text-xs text-slate-500 leading-relaxed">
              Jalankan simulasi untuk mencatat riwayat iterasi saat Exhaustive Search menemukan rute yang lebih pendek.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-72 overflow-y-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="py-2.5 px-3">Iterasi</th>
                  <th className="py-2.5 px-3">Urutan Rute</th>
                  <th className="py-2.5 px-3 text-right">Jarak</th>
                  <th className="py-2.5 px-3 text-right">Waktu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {[...records].reverse().map((rec, idx) => {
                  const isFinalBest = idx === 0;
                  return (
                    <tr
                      key={rec.iteration}
                      className={isFinalBest ? 'bg-emerald-50/70' : 'hover:bg-slate-50'}
                    >
                      <td className="py-2 px-3 font-mono tabular-nums text-slate-700">
                        #{rec.iteration.toLocaleString('id-ID')}
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-900 whitespace-nowrap">
                        {formatRoute(rec.order)}
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums text-right font-semibold text-emerald-700 whitespace-nowrap">
                        {formatDistance(rec.distanceKm)}
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums text-right text-slate-500 whitespace-nowrap">
                        {formatDurationMs(rec.elapsedMs)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Right: Real-Time Haversine Distance Matrix */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Matriks Jarak Geodesik Real-Time (km)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Dihitung menggunakan formula Haversine antar koordinat OpenStreetMap
            </p>
          </div>
          {bestOrder.length >= 2 && (
            <span className="text-xs font-mono text-emerald-700 font-medium">
              Rute Aktif: {formatRoute(bestOrder)}
            </span>
          )}
        </div>

        {nodes.length < 2 ? (
          <div className="flex-1 flex items-center justify-center border border-dashed border-slate-200 rounded-lg p-6 text-center">
            <p className="text-xs text-slate-500">
              Minimal 2 titik dibutuhkan untuk menyusun matriks jarak antar lokasi.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-center border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="py-2 px-2.5 text-left font-semibold text-slate-600">Titik</th>
                  {nodes.map((colNode, colIdx) => (
                    <th
                      key={colNode.id}
                      className={`py-2 px-2 font-mono font-semibold ${
                        hoveredCell?.col === colIdx ? 'bg-sky-50 text-sky-800' : 'text-slate-700'
                      }`}
                      title={colNode.name}
                    >
                      {colNode.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {nodes.map((rowNode, rowIdx) => (
                  <tr key={rowNode.id}>
                    <th
                      className={`py-2 px-2.5 text-left font-mono font-semibold border-r border-slate-200 whitespace-nowrap ${
                        hoveredCell?.row === rowIdx ? 'bg-sky-50 text-sky-800' : 'bg-slate-50/70 text-slate-700'
                      }`}
                      title={rowNode.name}
                    >
                      {rowNode.label}
                    </th>
                    {nodes.map((_, colIdx) => {
                      const dist = distanceMatrix[rowIdx]?.[colIdx] ?? 0;
                      const isDiag = rowIdx === colIdx;
                      const isHighlighted =
                        hoveredCell?.row === rowIdx || hoveredCell?.col === colIdx;
                      return (
                        <td
                          key={colIdx}
                          onMouseEnter={() => setHoveredCell({ row: rowIdx, col: colIdx })}
                          onMouseLeave={() => setHoveredCell(null)}
                          className={`py-2 px-2 font-mono tabular-nums transition-colors ${
                            isDiag
                              ? 'text-slate-300 bg-slate-50/50'
                              : hoveredCell?.row === rowIdx && hoveredCell?.col === colIdx
                              ? 'bg-sky-100 text-sky-950 font-semibold'
                              : isHighlighted
                              ? 'bg-sky-50/50 text-slate-800'
                              : 'text-slate-700'
                          }`}
                        >
                          {isDiag ? '—' : dist.toFixed(2)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
