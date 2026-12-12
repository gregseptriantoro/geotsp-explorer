import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Crosshair, Maximize2, Tag } from 'lucide-react';
import { CoordinateNode, MapStyleId, SimulationStatus } from '../types/tsp';
import { formatDistance, haversineDistanceKm } from '../utils/tspEngine';

interface TspMapProps {
  nodes: CoordinateNode[];
  depotIndex: number;
  currentOrder: number[];
  bestOrder: number[];
  previewOrder: number[] | null;
  previewLabel: string | null;
  status: SimulationStatus;
  clickToAdd: boolean;
  onToggleClickToAdd: () => void;
  onAddNodeAt: (lat: number, lng: number) => void;
  onMoveNode: (id: string, lat: number, lng: number) => void;
  onSelectDepot: (index: number) => void;
  fitTrigger: number;
}

const TILE_LAYERS: Record<
  MapStyleId,
  { label: string; url: string; attribution: string; maxZoom: number }
> = {
  'carto-light': {
    label: 'Peta Terang',
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    maxZoom: 19,
  },
  osm: {
    label: 'OSM Standar',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  },
  topo: {
    label: 'Topografi',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap &copy; OpenTopoMap',
    maxZoom: 17,
  },
};

function ordersEqual(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export const TspMap: React.FC<TspMapProps> = ({
  nodes,
  depotIndex,
  currentOrder,
  bestOrder,
  previewOrder,
  previewLabel,
  status,
  clickToAdd,
  onToggleClickToAdd,
  onAddNodeAt,
  onMoveNode,
  onSelectDepot,
  fitTrigger,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const routesLayerRef = useRef<L.LayerGroup | null>(null);
  const labelsLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const travelerLayerRef = useRef<L.LayerGroup | null>(null);

  const [mapStyle, setMapStyle] = useState<MapStyleId>('osm');
  const [showSegmentLabels, setShowSegmentLabels] = useState(true);

  const clickToAddRef = useRef(clickToAdd);
  clickToAddRef.current = clickToAdd;

  const onAddNodeAtRef = useRef(onAddNodeAt);
  onAddNodeAtRef.current = onAddNodeAt;

  const onMoveNodeRef = useRef(onMoveNode);
  onMoveNodeRef.current = onMoveNode;

  const onSelectDepotRef = useRef(onSelectDepot);
  onSelectDepotRef.current = onSelectDepot;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [-6.185, 106.825],
      zoom: 13,
      zoomControl: true,
    });

    const routesGroup = L.layerGroup().addTo(map);
    const labelsGroup = L.layerGroup().addTo(map);
    const markersGroup = L.layerGroup().addTo(map);
    const travelerGroup = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (clickToAddRef.current) {
        onAddNodeAtRef.current(
          Number(e.latlng.lat.toFixed(6)),
          Number(e.latlng.lng.toFixed(6))
        );
      }
    });

    mapRef.current = map;
    routesLayerRef.current = routesGroup;
    labelsLayerRef.current = labelsGroup;
    markersLayerRef.current = markersGroup;
    travelerLayerRef.current = travelerGroup;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch tile layer when mapStyle changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const cfg = TILE_LAYERS[mapStyle];
    const layer = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);

    tileLayerRef.current = layer;
  }, [mapStyle]);

  // Fit bounds when preset changes or user clicks fit button
  useEffect(() => {
    const map = mapRef.current;
    if (!map || nodes.length === 0) return;

    if (nodes.length === 1) {
      map.setView([nodes[0].lat, nodes[0].lng], 13, { animate: true });
      return;
    }

    const bounds = L.latLngBounds(nodes.map((n) => [n.lat, n.lng] as [number, number]));
    map.fitBounds(bounds, { padding: [52, 52], maxZoom: 14, animate: true });
  }, [fitTrigger]);

  // Cursor style for click-to-add
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (clickToAdd) {
      container.style.cursor = 'crosshair';
    } else {
      container.style.cursor = '';
    }
  }, [clickToAdd]);

  // Render draggable node markers
  useEffect(() => {
    const markersGroup = markersLayerRef.current;
    if (!markersGroup) return;

    markersGroup.clearLayers();

    nodes.forEach((node, idx) => {
      const isDepot = idx === depotIndex;
      const pinSize = isDepot ? 32 : 26;

      const icon = L.divIcon({
        className: '',
        iconSize: [pinSize, pinSize],
        iconAnchor: [pinSize / 2, pinSize / 2],
        html: `<div class="tsp-node-pin" style="width:${pinSize}px;height:${pinSize}px;background:${
          isDepot ? '#059669' : '#0F172A'
        };color:#FFFFFF;border:${isDepot ? '3px solid #D1FAE5' : '2px solid #FFFFFF'};">${
          node.label
        }</div>`,
      });

      const marker = L.marker([node.lat, node.lng], {
        icon,
        draggable: true,
        title: `${node.label} — ${node.name}`,
      });

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onMoveNodeRef.current(
          node.id,
          Number(pos.lat.toFixed(6)),
          Number(pos.lng.toFixed(6))
        );
      });

      marker.on('dblclick', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectDepotRef.current(idx);
      });

      marker.bindTooltip(
        `<div style="font-family:'DM Sans',sans-serif;font-size:12px;">
          <div style="font-weight:600;color:#0F172A;">${node.label}. ${node.name}${
            isDepot ? ' (Titik Awal)' : ''
          }</div>
          <div style="font-family:'JetBrains Mono',monospace;font-size:11px;color:#475569;">${node.lat.toFixed(
            5
          )}, ${node.lng.toFixed(5)}</div>
          <div style="font-size:10px;color:#64748B;margin-top:2px;">Seret untuk geser · Klik ganda jadi titik awal</div>
        </div>`,
        { direction: 'top', offset: [0, -12] }
      );

      marker.addTo(markersGroup);
    });
  }, [nodes, depotIndex]);

  // Render route polylines (Best Route, Candidate Route, Preview Benchmark Route) + segment distances
  useEffect(() => {
    const routesGroup = routesLayerRef.current;
    const labelsGroup = labelsLayerRef.current;
    if (!routesGroup || !labelsGroup) return;

    routesGroup.clearLayers();
    labelsGroup.clearLayers();

    const toClosedLatLngs = (order: number[]): [number, number][] => {
      if (order.length < 2) return [];
      const coords: [number, number][] = [];
      for (const idx of order) {
        const node = nodes[idx];
        if (!node) return [];
        coords.push([node.lat, node.lng]);
      }
      const first = nodes[order[0]];
      if (first) coords.push([first.lat, first.lng]);
      return coords;
    };

    // 1. Optimal / Best Route So Far (Emerald with white casing)
    if (bestOrder.length >= 2) {
      const bestCoords = toClosedLatLngs(bestOrder);
      if (bestCoords.length >= 3) {
        L.polyline(bestCoords, {
          color: '#FFFFFF',
          weight: 7,
          opacity: 0.92,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(routesGroup);

        L.polyline(bestCoords, {
          color: '#059669',
          weight: 4,
          opacity: 0.95,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(routesGroup);

        // Segment distance labels on best route
        if (showSegmentLabels && nodes.length <= 12) {
          for (let i = 0; i < bestOrder.length; i++) {
            const a = nodes[bestOrder[i]];
            const b = nodes[bestOrder[(i + 1) % bestOrder.length]];
            if (!a || !b) continue;
            const midLat = (a.lat + b.lat) / 2;
            const midLng = (a.lng + b.lng) / 2;
            const distKm = haversineDistanceKm(a, b);
            const labelIcon = L.divIcon({
              className: '',
              iconSize: [0, 0],
              html: `<div class="tsp-segment-label" style="transform:translate(-50%,-50%);">${formatDistance(
                distKm
              )}</div>`,
            });
            L.marker([midLat, midLng], {
              icon: labelIcon,
              interactive: false,
            }).addTo(labelsGroup);
          }
        }
      }
    }

    // 2. Candidate Route currently being tested during Exhaustive Search
    if (
      (status === 'running' || status === 'paused') &&
      currentOrder.length >= 2 &&
      !ordersEqual(currentOrder, bestOrder)
    ) {
      const candCoords = toClosedLatLngs(currentOrder);
      if (candCoords.length >= 3) {
        L.polyline(candCoords, {
          color: '#0284C7',
          weight: 2.5,
          opacity: 0.85,
          dashArray: '7 6',
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(routesGroup);
      }
    }

    // 3. Benchmark comparison preview route (when user inspects e.g. Nearest Neighbor)
    if (previewOrder && previewOrder.length >= 2) {
      const prevCoords = toClosedLatLngs(previewOrder);
      if (prevCoords.length >= 3) {
        L.polyline(prevCoords, {
          color: '#D97706',
          weight: 3.5,
          opacity: 0.92,
          dashArray: '10 6',
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(routesGroup);
      }
    }
  }, [nodes, bestOrder, currentOrder, previewOrder, status, showSegmentLabels]);

  // Animated traveling dot along optimal route upon completion
  useEffect(() => {
    const travelerGroup = travelerLayerRef.current;
    if (!travelerGroup) return;
    travelerGroup.clearLayers();

    if (status !== 'completed' || bestOrder.length < 2) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const tourNodes = bestOrder.map((idx) => nodes[idx]).filter(Boolean);
    if (tourNodes.length < 2) return;

    // Build cumulative segment distances
    const segments: {
      from: CoordinateNode;
      to: CoordinateNode;
      dist: number;
      startFrac: number;
      endFrac: number;
    }[] = [];
    let totalDist = 0;
    for (let i = 0; i < tourNodes.length; i++) {
      const from = tourNodes[i];
      const to = tourNodes[(i + 1) % tourNodes.length];
      const d = haversineDistanceKm(from, to);
      segments.push({ from, to, dist: d, startFrac: totalDist, endFrac: totalDist + d });
      totalDist += d;
    }
    if (totalDist <= 0) return;

    for (const seg of segments) {
      seg.startFrac /= totalDist;
      seg.endFrac /= totalDist;
    }

    const travelerIcon = L.divIcon({
      className: '',
      iconSize: [14, 14],
      iconAnchor: [7, 7],
      html: '<div class="tsp-traveler-dot" style="width:14px;height:14px;"></div>',
    });

    const travelerMarker = L.marker([tourNodes[0].lat, tourNodes[0].lng], {
      icon: travelerIcon,
      interactive: false,
      zIndexOffset: 500,
    }).addTo(travelerGroup);

    const durationMs = Math.max(4000, tourNodes.length * 950);
    let animId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const t = ((now - startTime) % durationMs) / durationMs;
      for (const seg of segments) {
        if (t >= seg.startFrac && t <= seg.endFrac) {
          const span = seg.endFrac - seg.startFrac;
          const localT = span > 0 ? (t - seg.startFrac) / span : 0;
          const lat = seg.from.lat + (seg.to.lat - seg.from.lat) * localT;
          const lng = seg.from.lng + (seg.to.lng - seg.from.lng) * localT;
          travelerMarker.setLatLng([lat, lng]);
          break;
        }
      }
      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [status, bestOrder, nodes]);

  const handleFitBounds = () => {
    const map = mapRef.current;
    if (!map || nodes.length === 0) return;
    if (nodes.length === 1) {
      map.setView([nodes[0].lat, nodes[0].lng], 13, { animate: true });
      return;
    }
    const bounds = L.latLngBounds(nodes.map((n) => [n.lat, n.lng] as [number, number]));
    map.fitBounds(bounds, { padding: [52, 52], maxZoom: 14, animate: true });
  };

  return (
    <div className="relative w-full h-[540px] lg:h-[620px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
      <div ref={containerRef} className="w-full h-full z-0" />

      {/* Top-Left Interactive Mode Toggle (offset from Leaflet zoom controls) */}
      <div className="absolute top-3 left-14 z-[400] flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleClickToAdd}
          className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            clickToAdd
              ? 'bg-sky-600 text-white border-sky-700 shadow-sm'
              : 'bg-white/95 text-slate-700 border-slate-200 hover:bg-white hover:text-slate-900 shadow-sm'
          }`}
        >
          <Crosshair className="w-3.5 h-3.5" />
          <span>{clickToAdd ? 'Klik Peta: Aktif (Tambah Titik)' : 'Klik Peta: Nonaktif'}</span>
        </button>
      </div>

      {/* Top-Right Map Tile Switcher & Utility Controls */}
      <div className="absolute top-3 right-3 z-[400] flex flex-wrap items-center justify-end gap-2">
        <div
          className="inline-flex items-center bg-white/95 border border-slate-200 rounded-lg p-0.5 shadow-sm"
          role="group"
          aria-label="Pilih gaya peta OpenStreetMap"
        >
          {(Object.keys(TILE_LAYERS) as MapStyleId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setMapStyle(id)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mapStyle === id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {TILE_LAYERS[id].label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowSegmentLabels((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm ${
            showSegmentLabels
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white/95 text-slate-700 border-slate-200 hover:bg-white'
          }`}
          title="Tampilkan atau sembunyikan jarak tiap segmen"
        >
          <Tag className="w-3.5 h-3.5" />
          <span>Label Jarak</span>
        </button>

        <button
          type="button"
          onClick={handleFitBounds}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/95 text-slate-700 border border-slate-200 hover:bg-white hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
          title="Paskan tampilan peta ke semua titik"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>Paskan</span>
        </button>
      </div>

      {/* Bottom-Left Dual-Coded Route Legend */}
      <div className="absolute bottom-3 left-3 z-[400] bg-white/95 border border-slate-200 rounded-lg px-3 py-2 shadow-sm max-w-[calc(100%-24px)]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-700">
          <div className="flex items-center gap-2 whitespace-nowrap">
            <span className="inline-block w-5 h-1 rounded-full bg-emerald-600" aria-hidden="true" />
            <span className="font-medium text-slate-900">Rute Terpendek</span>
          </div>
          <div className="flex items-center gap-2 whitespace-nowrap">
            <span
              className="inline-block w-5 h-0 border-t-2 border-dashed border-sky-600"
              aria-hidden="true"
            />
            <span>Kandidat Diuji</span>
          </div>
          {previewOrder && previewLabel && (
            <div className="flex items-center gap-2 whitespace-nowrap">
              <span
                className="inline-block w-5 h-0 border-t-2 border-dashed border-amber-600"
                aria-hidden="true"
              />
              <span className="font-medium text-amber-800">Pembanding: {previewLabel}</span>
            </div>
          )}
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span
              className="inline-block w-3 h-3 rounded-full bg-emerald-600 border-2 border-emerald-100"
              aria-hidden="true"
            />
            <span>Titik Awal</span>
          </div>
        </div>
      </div>
    </div>
  );
};
