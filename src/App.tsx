import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause } from 'lucide-react';
import { AnalyticsTables } from './components/AnalyticsTables';
import { ControlDeck } from './components/ControlDeck';
import { PerformanceCharts } from './components/PerformanceCharts';
import { TspMap } from './components/TspMap';
import { getNodeLabel, PRESET_CITIES } from './data/presets';
import {
  AlgorithmBenchmark,
  AlgorithmId,
  CoordinateNode,
  SimulationStatus,
} from './types/tsp';
import {
  buildDistanceMatrix,
  computeTourDistance,
  ExhaustiveTspStepper,
  formatDistance,
  formatDurationMs,
  getUniqueTourCount,
  runAllBenchmarks,
  StepperSnapshot,
} from './utils/tspEngine';

function createNodesFromPreset(presetId: string): CoordinateNode[] {
  const preset = PRESET_CITIES.find((p) => p.id === presetId) ?? PRESET_CITIES[0];
  return preset.nodes.map((item, idx) => ({
    id: `${preset.id}-${idx}-${Date.now()}`,
    label: getNodeLabel(idx),
    name: item.name,
    lat: item.lat,
    lng: item.lng,
  }));
}

function relabelNodes(list: CoordinateNode[]): CoordinateNode[] {
  return list.map((node, idx) => ({
    ...node,
    label: getNodeLabel(idx),
  }));
}

export default function App() {
  const [activePresetId, setActivePresetId] = useState<string>('jakarta');
  const [nodes, setNodes] = useState<CoordinateNode[]>(() => createNodesFromPreset('jakarta'));
  const [depotIndex, setDepotIndex] = useState<number>(0);
  const [clickToAdd, setClickToAdd] = useState<boolean>(true);
  const [fitTrigger, setFitTrigger] = useState<number>(1);

  const [status, setStatus] = useState<SimulationStatus>('idle');
  const [speedStepsPerSec, setSpeedStepsPerSec] = useState<number>(60);
  const [symmetricPruning, setSymmetricPruning] = useState<boolean>(true);
  const [snapshot, setSnapshot] = useState<StepperSnapshot | null>(null);
  const [wallElapsedMs, setWallElapsedMs] = useState<number>(0);

  const [previewAlgoId, setPreviewAlgoId] = useState<AlgorithmId | null>(null);

  const stepperRef = useRef<ExhaustiveTspStepper | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number>(0);
  const accumulatorRef = useRef<number>(0);
  const speedRef = useRef<number>(speedStepsPerSec);
  speedRef.current = speedStepsPerSec;

  // Real-time distance matrix & benchmarks
  const distanceMatrix = useMemo(() => buildDistanceMatrix(nodes), [nodes]);

  const benchmarks = useMemo(
    () => runAllBenchmarks(nodes, depotIndex, symmetricPruning),
    [nodes, depotIndex, symmetricPruning]
  );

  const baselineOrder = useMemo(() => {
    if (nodes.length === 0) return [];
    const order = [depotIndex];
    for (let i = 0; i < nodes.length; i++) {
      if (i !== depotIndex) order.push(i);
    }
    return order;
  }, [nodes.length, depotIndex]);

  const baselineDistance = useMemo(
    () => computeTourDistance(baselineOrder, distanceMatrix),
    [baselineOrder, distanceMatrix]
  );

  const stopAnimationLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const resetSimulationState = useCallback(() => {
    stopAnimationLoop();
    stepperRef.current = null;
    accumulatorRef.current = 0;
    setSnapshot(null);
    setWallElapsedMs(0);
    setStatus('idle');
  }, [stopAnimationLoop]);

  // Ensure depotIndex stays valid if nodes shrink
  useEffect(() => {
    if (nodes.length === 0 && depotIndex !== 0) {
      setDepotIndex(0);
    } else if (nodes.length > 0 && depotIndex >= nodes.length) {
      setDepotIndex(0);
    }
  }, [nodes.length, depotIndex]);

  // Clean up animation frame on unmount
  useEffect(() => {
    return () => stopAnimationLoop();
  }, [stopAnimationLoop]);

  const ensureStepper = useCallback(() => {
    if (!stepperRef.current) {
      stepperRef.current = new ExhaustiveTspStepper(
        distanceMatrix,
        depotIndex,
        symmetricPruning
      );
    }
    return stepperRef.current;
  }, [distanceMatrix, depotIndex, symmetricPruning]);

  const startLoop = useCallback(() => {
    stopAnimationLoop();
    ensureStepper();
    setStatus('running');
    lastFrameTimeRef.current = performance.now();

    const frame = (now: number) => {
      const dtMs = Math.min(100, Math.max(0, now - lastFrameTimeRef.current));
      lastFrameTimeRef.current = now;
      setWallElapsedMs((prev) => prev + dtMs);

      accumulatorRef.current += (dtMs / 1000) * speedRef.current;
      const stepsToRun = Math.floor(accumulatorRef.current);

      if (stepsToRun >= 1 && stepperRef.current) {
        accumulatorRef.current -= stepsToRun;
        const nextSnap = stepperRef.current.stepBatch(stepsToRun, 12);
        setSnapshot(nextSnap);

        if (nextSnap.done) {
          setStatus('completed');
          rafRef.current = null;
          return;
        }
      }

      rafRef.current = requestAnimationFrame(frame);
    };

    rafRef.current = requestAnimationFrame(frame);
  }, [ensureStepper, stopAnimationLoop]);

  const handleStartOrPause = useCallback(() => {
    if (nodes.length < 2) return;

    if (status === 'running') {
      stopAnimationLoop();
      setStatus('paused');
      return;
    }

    if (status === 'completed') {
      stepperRef.current = null;
      accumulatorRef.current = 0;
      setSnapshot(null);
      setWallElapsedMs(0);
    }

    // Immediate first step so single-step speeds don't wait 1 full second visually
    const stepper = ensureStepper();
    if (stepper.evaluatedCount === 0) {
      const firstSnap = stepper.stepBatch(1, 12);
      setSnapshot(firstSnap);
      if (firstSnap.done) {
        setStatus('completed');
        return;
      }
    }

    startLoop();
  }, [nodes.length, status, stopAnimationLoop, ensureStepper, startLoop]);

  const handleStepOnce = useCallback(() => {
    if (nodes.length < 2 || status === 'running' || status === 'completed') return;
    const stepper = ensureStepper();
    const nextSnap = stepper.stepBatch(1, 12);
    setSnapshot(nextSnap);
    setStatus(nextSnap.done ? 'completed' : 'paused');
  }, [nodes.length, status, ensureStepper]);

  const handleFinishInstant = useCallback(() => {
    if (nodes.length < 2) return;
    stopAnimationLoop();
    const stepper = ensureStepper();
    const wallStart = performance.now();
    const finalSnap = stepper.stepBatch(5_000_000, 4000);
    const wallDelta = performance.now() - wallStart;
    setWallElapsedMs((prev) => prev + wallDelta);
    setSnapshot(finalSnap);
    setStatus(finalSnap.done ? 'completed' : 'paused');
  }, [nodes.length, stopAnimationLoop, ensureStepper]);

  const handleSelectPreset = (presetId: string) => {
    resetSimulationState();
    setPreviewAlgoId(null);
    setActivePresetId(presetId);
    setDepotIndex(0);
    setNodes(createNodesFromPreset(presetId));
    setFitTrigger((t) => t + 1);
  };

  const handleAddNodeAt = useCallback(
    (lat: number, lng: number) => {
      if (nodes.length >= 11) return;
      resetSimulationState();
      setPreviewAlgoId(null);
      setActivePresetId('custom');
      setNodes((prev) => {
        const nextIdx = prev.length;
        const label = getNodeLabel(nextIdx);
        return relabelNodes([
          ...prev,
          {
            id: `node-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            label,
            name: `Titik ${label}`,
            lat,
            lng,
          },
        ]);
      });
    },
    [nodes.length, resetSimulationState]
  );

  const handleAddManualNode = (name: string, lat: number, lng: number) => {
    if (nodes.length >= 11) return;
    resetSimulationState();
    setPreviewAlgoId(null);
    setActivePresetId('custom');
    setNodes((prev) => {
      const nextIdx = prev.length;
      const label = getNodeLabel(nextIdx);
      return relabelNodes([
        ...prev,
        {
          id: `node-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          label,
          name: name || `Titik ${label}`,
          lat,
          lng,
        },
      ]);
    });
    setFitTrigger((t) => t + 1);
  };

  const handleMoveNode = useCallback(
    (id: string, lat: number, lng: number) => {
      resetSimulationState();
      setNodes((prev) =>
        prev.map((n) => (n.id === id ? { ...n, lat, lng } : n))
      );
    },
    [resetSimulationState]
  );

  const handleRemoveNode = (id: string) => {
    resetSimulationState();
    setPreviewAlgoId(null);
    setActivePresetId('custom');
    setNodes((prev) => relabelNodes(prev.filter((n) => n.id !== id)));
  };

  const handleClearNodes = () => {
    resetSimulationState();
    setPreviewAlgoId(null);
    setActivePresetId('custom');
    setDepotIndex(0);
    setNodes([]);
  };

  const handleSelectDepot = useCallback(
    (idx: number) => {
      resetSimulationState();
      setDepotIndex(idx);
    },
    [resetSimulationState]
  );

  const handleToggleSymmetric = (val: boolean) => {
    resetSimulationState();
    setSymmetricPruning(val);
  };

  const handleTogglePreviewAlgo = (algo: AlgorithmBenchmark) => {
    setPreviewAlgoId((curr) => (curr === algo.id ? null : algo.id));
  };

  // Derived active routes for map and telemetry
  const totalUniqueTours = getUniqueTourCount(nodes.length, symmetricPruning);
  const evaluatedCount = snapshot?.evaluatedCount ?? 0;
  const progressPct =
    totalUniqueTours > 0 ? Math.min(100, (evaluatedCount / totalUniqueTours) * 100) : 0;

  const activeBestOrder = snapshot?.bestOrder.length ? snapshot.bestOrder : baselineOrder;
  const activeBestDist = snapshot?.bestOrder.length ? snapshot.bestDistance : baselineDistance;
  const activeCurrentOrder = snapshot?.currentOrder ?? [];
  const activeCurrentDist = snapshot?.currentDistance ?? 0;

  const previewBenchmark = benchmarks.find((b) => b.id === previewAlgoId) ?? null;

  const formatSequence = (order: number[]) => {
    if (order.length === 0) return '—';
    const parts = order.map((idx) => nodes[idx]?.label ?? '?');
    parts.push(nodes[order[0]]?.label ?? '?');
    return parts.join(' → ');
  };

  const savingsVsWorstPct =
    snapshot && snapshot.worstDistance > 0 && snapshot.bestDistance < snapshot.worstDistance
      ? ((snapshot.worstDistance - snapshot.bestDistance) / snapshot.worstDistance) * 100
      : 0;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-[500] bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            GeoTSP Explorer
          </a>

          {/* Zone 2: Concise Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#simulasi"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Peta Simulasi
            </a>
            <a
              href="#statistik"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Statistik Waktu
            </a>
            <a
              href="#matriks-jarak"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Matriks Jarak
            </a>
            <a
              href="#perbandingan"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Perbandingan
            </a>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              disabled={nodes.length < 2}
              onClick={handleStartOrPause}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                status === 'running'
                  ? 'bg-amber-600 hover:bg-amber-700 text-white'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
            >
              {status === 'running' ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>
                {status === 'running'
                  ? 'Jeda Simulasi'
                  : status === 'completed'
                  ? 'Ulangi Simulasi'
                  : 'Mulai Simulasi'}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8">
        {/* Compact Intro Header */}
        <section id="simulasi" className="space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="max-w-3xl">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                Simulasi Exhaustive Search Travelling Salesperson Problem
              </h1>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                Klik langsung pada OpenStreetMap atau masukkan koordinat secara manual untuk mengamati bagaimana algoritma Brute Force mengevaluasi seluruh permutasi rute dan menemukan jarak terpendek secara real-time.
              </p>
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-500 shrink-0">
              <span>{nodes.length} Titik Aktif</span>
              <span aria-hidden="true">·</span>
              <span>Ruang Pencarian: {totalUniqueTours.toLocaleString('id-ID')} rute</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-slate-700">
                {status === 'idle'
                  ? 'Siap Dijalankan'
                  : status === 'running'
                  ? 'Sedang Mengevaluasi'
                  : status === 'paused'
                  ? 'Dijeda'
                  : 'Optimal Ditemukan'}
              </span>
            </div>
          </div>

          {/* Two-Zone Sandbox Split: Map Stage + Control & Coordinate Deck */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-8">
              <TspMap
                nodes={nodes}
                depotIndex={depotIndex}
                currentOrder={activeCurrentOrder}
                bestOrder={activeBestOrder}
                previewOrder={previewBenchmark ? previewBenchmark.order : null}
                previewLabel={previewBenchmark ? previewBenchmark.name : null}
                status={status}
                clickToAdd={clickToAdd}
                onToggleClickToAdd={() => setClickToAdd((v) => !v)}
                onAddNodeAt={handleAddNodeAt}
                onMoveNode={handleMoveNode}
                onSelectDepot={handleSelectDepot}
                fitTrigger={fitTrigger}
              />
            </div>

            <div className="lg:col-span-4">
              <ControlDeck
                nodes={nodes}
                depotIndex={depotIndex}
                status={status}
                speedStepsPerSec={speedStepsPerSec}
                symmetricPruning={symmetricPruning}
                activePresetId={activePresetId}
                onSelectPreset={handleSelectPreset}
                onStartOrPause={handleStartOrPause}
                onStepOnce={handleStepOnce}
                onFinishInstant={handleFinishInstant}
                onReset={resetSimulationState}
                onSpeedChange={setSpeedStepsPerSec}
                onToggleSymmetric={handleToggleSymmetric}
                onAddManualNode={handleAddManualNode}
                onRemoveNode={handleRemoveNode}
                onClearNodes={handleClearNodes}
                onSelectDepot={handleSelectDepot}
              />
            </div>
          </div>
        </section>

        {/* Full-Width Real-Time Execution Statistics & Telemetry Strip */}
        <section
          id="statistik"
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Statistik Eksekusi & Jarak Real-Time
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pemantauan langsung evaluasi permutasi, panjang rute terpendek, dan waktu komputasi CPU
              </p>
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-600">
              Progres: {evaluatedCount.toLocaleString('id-ID')} /{' '}
              {totalUniqueTours.toLocaleString('id-ID')} ({progressPct.toFixed(1)}%)
            </div>
          </div>

          {/* Linear Progress Bar */}
          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-150 ${
                status === 'completed' ? 'bg-emerald-600' : 'bg-sky-600'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* 4-Column KPI Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-1">
            <div className="space-y-1">
              <div className="text-xs font-medium text-slate-500">Jarak Terpendek Ditemukan</div>
              <div className="text-2xl font-mono font-bold tabular-nums text-emerald-700">
                {nodes.length >= 2 ? formatDistance(activeBestDist) : '—'}
              </div>
              <div className="text-xs font-mono text-slate-600 truncate" title={formatSequence(activeBestOrder)}>
                {nodes.length >= 2 ? formatSequence(activeBestOrder) : 'Belum ada rute'}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-xs font-medium text-slate-500">Rute Kandidat Saat Ini</div>
              <div className="text-2xl font-mono font-bold tabular-nums text-sky-700">
                {activeCurrentDist > 0 ? formatDistance(activeCurrentDist) : formatDistance(baselineDistance)}
              </div>
              <div
                className="text-xs font-mono text-slate-600 truncate"
                title={formatSequence(activeCurrentOrder.length ? activeCurrentOrder : baselineOrder)}
              >
                {activeCurrentOrder.length
                  ? formatSequence(activeCurrentOrder)
                  : nodes.length >= 2
                  ? `Awal: ${formatSequence(baselineOrder)}`
                  : '—'}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-xs font-medium text-slate-500">Waktu Komputasi Algoritma</div>
              <div className="text-2xl font-mono font-bold tabular-nums text-slate-900">
                {snapshot ? formatDurationMs(snapshot.computeTimeMs) : '0.000 ms'}
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-500">
                Durasi animasi: {formatDurationMs(wallElapsedMs)}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-xs font-medium text-slate-500">Efisiensi vs Rute Terburuk</div>
              <div className="text-2xl font-mono font-bold tabular-nums text-slate-900">
                {snapshot && snapshot.worstDistance > 0
                  ? `-${savingsVsWorstPct.toFixed(1)}%`
                  : '—'}
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-500">
                {snapshot && snapshot.worstDistance > 0
                  ? `Terburuk: ${formatDistance(snapshot.worstDistance)}`
                  : 'Menunggu evaluasi rute'}
              </div>
            </div>
          </div>
        </section>

        {/* Discovery History Log & Real-Time Geodesic Distance Matrix */}
        <AnalyticsTables
          nodes={nodes}
          distanceMatrix={distanceMatrix}
          records={snapshot?.records ?? []}
          bestOrder={activeBestOrder}
        />

        {/* Performance Comparison Charts */}
        <PerformanceCharts
          nodes={nodes}
          benchmarks={benchmarks}
          symmetricPruning={symmetricPruning}
          previewAlgoId={previewAlgoId}
          onTogglePreviewAlgo={handleTogglePreviewAlgo}
        />
      </main>

      <footer className="border-t border-slate-200 bg-white mt-10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>GeoTSP Explorer · Visualisasi Algoritma Exhaustive Search TSP</span>
          <span>Data peta oleh kontributor OpenStreetMap · Jarak geodesik formula Haversine</span>
        </div>
      </footer>
    </div>
  );
}
