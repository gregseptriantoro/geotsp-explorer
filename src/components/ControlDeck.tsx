import React, { useState } from 'react';
import {
  FastForward,
  Flag,
  MapPin,
  Pause,
  Play,
  Plus,
  RotateCcw,
  StepForward,
  Trash2,
} from 'lucide-react';
import { PRESET_CITIES } from '../data/presets';
import { CoordinateNode, SimulationStatus } from '../types/tsp';
import { getUniqueTourCount } from '../utils/tspEngine';

interface ControlDeckProps {
  nodes: CoordinateNode[];
  depotIndex: number;
  status: SimulationStatus;
  speedStepsPerSec: number;
  symmetricPruning: boolean;
  activePresetId: string;
  onSelectPreset: (presetId: string) => void;
  onStartOrPause: () => void;
  onStepOnce: () => void;
  onFinishInstant: () => void;
  onReset: () => void;
  onSpeedChange: (val: number) => void;
  onToggleSymmetric: (val: boolean) => void;
  onAddManualNode: (name: string, lat: number, lng: number) => void;
  onRemoveNode: (id: string) => void;
  onClearNodes: () => void;
  onSelectDepot: (index: number) => void;
}

const SPEED_PRESETS = [
  { label: '1/dtk', value: 1 },
  { label: '15/dtk', value: 15 },
  { label: '60/dtk', value: 60 },
  { label: '500/dtk', value: 500 },
  { label: '5.000/dtk', value: 5000 },
];

export const ControlDeck: React.FC<ControlDeckProps> = ({
  nodes,
  depotIndex,
  status,
  speedStepsPerSec,
  symmetricPruning,
  activePresetId,
  onSelectPreset,
  onStartOrPause,
  onStepOnce,
  onFinishInstant,
  onReset,
  onSpeedChange,
  onToggleSymmetric,
  onAddManualNode,
  onRemoveNode,
  onClearNodes,
  onSelectDepot,
}) => {
  const [activeTab, setActiveTab] = useState<'controls' | 'coordinates'>('controls');
  const [nameInput, setNameInput] = useState('');
  const [latInput, setLatInput] = useState('');
  const [lngInput, setLngInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const totalTours = getUniqueTourCount(nodes.length, symmetricPruning);
  const canRun = nodes.length >= 2;
  const isRunning = status === 'running';

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedLat = Number(latInput.trim().replace(',', '.'));
    const parsedLng = Number(lngInput.trim().replace(',', '.'));

    if (!latInput.trim() || !lngInput.trim() || Number.isNaN(parsedLat) || Number.isNaN(parsedLng)) {
      setFormError('Masukkan angka Latitude dan Longitude yang valid.');
      return;
    }
    if (parsedLat < -90 || parsedLat > 90) {
      setFormError('Latitude harus berada di antara -90 dan 90.');
      return;
    }
    if (parsedLng < -180 || parsedLng > 180) {
      setFormError('Longitude harus berada di antara -180 dan 180.');
      return;
    }
    if (nodes.length >= 11) {
      setFormError('Maksimal 11 titik untuk simulasi Exhaustive Search agar browser tetap responsif.');
      return;
    }

    onAddManualNode(nameInput.trim(), parsedLat, parsedLng);
    setNameInput('');
    setLatInput('');
    setLngInput('');
  };

  // Map logarithmic slider (0..100) to speed (1..5000)
  const speedToSlider = (speed: number) => {
    const min = Math.log10(1);
    const max = Math.log10(5000);
    return Math.round(((Math.log10(Math.max(1, speed)) - min) / (max - min)) * 100);
  };

  const sliderToSpeed = (sliderVal: number) => {
    const min = Math.log10(1);
    const max = Math.log10(5000);
    const raw = Math.pow(10, min + (sliderVal / 100) * (max - min));
    if (raw < 10) return Math.round(raw);
    if (raw < 100) return Math.round(raw / 5) * 5;
    if (raw < 1000) return Math.round(raw / 25) * 25;
    return Math.round(raw / 100) * 100;
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl flex flex-col h-full lg:h-[620px] overflow-hidden">
      {/* Segmented Control Switcher */}
      <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70">
        <div className="grid grid-cols-2 w-full bg-slate-200/70 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('controls')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'controls'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Kontrol Simulasi
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('coordinates')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'coordinates'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Koordinat ({nodes.length})
          </button>
        </div>
      </div>

      {activeTab === 'controls' ? (
        <div className="p-5 flex-1 overflow-y-auto space-y-5">
          {/* Playback Action Buttons */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h2 className="text-sm font-semibold text-slate-900">Eksekusi Exhaustive Search</h2>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {totalTours.toLocaleString('id-ID')} rute
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={!canRun}
                onClick={onStartOrPause}
                className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  isRunning
                    ? 'bg-amber-600 hover:bg-amber-700 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>
                  {isRunning
                    ? 'Jeda'
                    : status === 'paused'
                    ? 'Lanjutkan'
                    : status === 'completed'
                    ? 'Ulangi'
                    : 'Mulai Simulasi'}
                </span>
              </button>

              <button
                type="button"
                disabled={!canRun || isRunning || status === 'completed'}
                onClick={onStepOnce}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-slate-100 text-slate-800 hover:bg-slate-200 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <StepForward className="w-4 h-4" />
                <span>Langkah (+1)</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 mt-2.5">
              <button
                type="button"
                disabled={!canRun || status === 'completed'}
                onClick={onFinishInstant}
                className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <FastForward className="w-3.5 h-3.5" />
                <span>Selesaikan Cepat</span>
              </button>

              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Rute</span>
              </button>
            </div>
          </div>

          <hr className="border-slate-200" />

          {/* Speed Slider */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="speed-slider" className="text-sm font-medium text-slate-800">
                Kecepatan Animasi
              </label>
              <span className="text-xs font-mono font-semibold tabular-nums text-sky-700">
                {speedStepsPerSec.toLocaleString('id-ID')} rute/detik
              </span>
            </div>
            <input
              id="speed-slider"
              type="range"
              min={0}
              max={100}
              value={speedToSlider(speedStepsPerSec)}
              onChange={(e) => onSpeedChange(sliderToSpeed(Number(e.target.value)))}
              className="w-full accent-sky-600 cursor-pointer"
            />
            <div className="flex items-center justify-between gap-1 mt-2">
              {SPEED_PRESETS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => onSpeedChange(p.value)}
                  className={`px-2 py-1 text-[11px] font-mono rounded border transition-colors whitespace-nowrap cursor-pointer ${
                    speedStepsPerSec === p.value
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <hr className="border-slate-200" />

          {/* Symmetric TSP Pruning Toggle */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <label htmlFor="symmetric-toggle" className="text-sm font-medium text-slate-800 block">
                Eliminasi Rute Cermin Simetris
              </label>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                Jarak A→B→C→A sama dengan A→C→B→A. Mengurangi ruang pencarian menjadi (N−1)!/2.
              </p>
            </div>
            <input
              id="symmetric-toggle"
              type="checkbox"
              checked={symmetricPruning}
              onChange={(e) => onToggleSymmetric(e.target.checked)}
              className="mt-1 w-4 h-4 accent-emerald-600 rounded cursor-pointer shrink-0"
            />
          </div>

          {nodes.length >= 10 && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
              <strong className="font-semibold">Ledakan Faktorial ({nodes.length} Titik):</strong>{' '}
              Terdapat {totalTours.toLocaleString('id-ID')} kombinasi rute. Naikkan kecepatan animasi atau
              gunakan tombol <em>Selesaikan Cepat</em>.
            </div>
          )}

          <hr className="border-slate-200" />

          {/* City Presets */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-sm font-medium text-slate-800">Preset Skenario Kota</h3>
              <span className="text-xs text-slate-500">OpenStreetMap</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {PRESET_CITIES.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset.id)}
                  className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                    activePresetId === preset.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-semibold truncate">{preset.name}</div>
                  <div
                    className={`text-[11px] truncate ${
                      activePresetId === preset.id ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {preset.region}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="p-5 flex-1 overflow-y-auto space-y-4">
          {/* Manual Coordinate Input Form */}
          <form onSubmit={handleManualSubmit} className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Tambah Koordinat Manual</h2>
              <span className="text-xs text-slate-500">Maks. 11 titik</span>
            </div>

            <div>
              <label htmlFor="node-name" className="block text-xs font-medium text-slate-600 mb-1">
                Nama Lokasi (Opsional)
              </label>
              <input
                id="node-name"
                type="text"
                placeholder="Misal: Stasiun Gambir"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="node-lat" className="block text-xs font-medium text-slate-600 mb-1">
                  Latitude
                </label>
                <input
                  id="node-lat"
                  type="text"
                  inputMode="decimal"
                  placeholder="-6.17539"
                  value={latInput}
                  onChange={(e) => setLatInput(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div>
                <label htmlFor="node-lng" className="block text-xs font-medium text-slate-600 mb-1">
                  Longitude
                </label>
                <input
                  id="node-lng"
                  type="text"
                  inputMode="decimal"
                  placeholder="106.82715"
                  value={lngInput}
                  onChange={(e) => setLngInput(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            {formError && (
              <p className="text-xs text-red-600 font-medium" role="alert">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={nodes.length >= 11}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Koordinat</span>
            </button>
          </form>

          <hr className="border-slate-200" />

          {/* Active Nodes List */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-slate-800">Daftar Titik ({nodes.length})</h3>
              {nodes.length > 0 && (
                <button
                  type="button"
                  onClick={onClearNodes}
                  className="text-xs text-red-600 hover:text-red-700 font-medium cursor-pointer"
                >
                  Hapus Semua
                </button>
              )}
            </div>

            {nodes.length === 0 ? (
              <div className="py-8 text-center border border-dashed border-slate-200 rounded-lg px-4">
                <MapPin className="w-5 h-5 text-slate-400 mx-auto mb-2" />
                <p className="text-xs text-slate-600">
                  Belum ada titik koordinat. Klik langsung di peta atau masukkan Latitude & Longitude di atas.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                {nodes.map((node, idx) => {
                  const isDepot = idx === depotIndex;
                  return (
                    <li
                      key={node.id}
                      className={`px-3 py-2.5 flex items-center justify-between gap-2 transition-colors ${
                        isDepot ? 'bg-emerald-50/70' : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2.5">
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono font-semibold shrink-0 ${
                            isDepot
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-900 text-white'
                          }`}
                        >
                          {node.label}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-slate-900 truncate">
                            {node.name}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-500">
                            {node.lat.toFixed(5)}, {node.lng.toFixed(5)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onSelectDepot(idx)}
                          title={isDepot ? 'Titik awal aktif' : 'Jadikan titik awal'}
                          className={`px-2 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1 ${
                            isDepot
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                          }`}
                        >
                          <Flag className="w-3 h-3" />
                          <span>{isDepot ? 'Awal' : 'Set Awal'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveNode(node.id)}
                          aria-label={`Hapus ${node.name}`}
                          className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
