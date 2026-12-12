import { PresetCity } from '../types/tsp';

export const PRESET_CITIES: PresetCity[] = [
  {
    id: 'jakarta',
    name: 'Jakarta Pusat',
    region: 'DKI Jakarta · 6 Titik',
    nodes: [
      { name: 'Monumen Nasional', lat: -6.175392, lng: 106.827153 },
      { name: 'Kota Tua Fatahillah', lat: -6.1352, lng: 106.8133 },
      { name: 'Bundaran HI', lat: -6.194957, lng: 106.823045 },
      { name: 'Gelora Bung Karno', lat: -6.218598, lng: 106.801781 },
      { name: 'Stasiun Manggarai', lat: -6.209944, lng: 106.850239 },
      { name: 'Taman Ismail Marzuki', lat: -6.189983, lng: 106.839481 },
    ],
  },
  {
    id: 'bandung',
    name: 'Bandung Heritage',
    region: 'Jawa Barat · 7 Titik',
    nodes: [
      { name: 'Gedung Sate', lat: -6.902481, lng: 107.61881 },
      { name: 'Alun-Alun Bandung', lat: -6.921849, lng: 107.607083 },
      { name: 'ITB Ganesha', lat: -6.89148, lng: 107.610659 },
      { name: 'Jalan Braga', lat: -6.917828, lng: 107.609472 },
      { name: 'Teras Cihampelas', lat: -6.894265, lng: 107.604858 },
      { name: 'Stasiun Bandung', lat: -6.912648, lng: 107.602424 },
      { name: 'Trans Studio Mall', lat: -6.925568, lng: 107.63649 },
    ],
  },
  {
    id: 'yogyakarta',
    name: 'Yogyakarta',
    region: 'DI Yogyakarta · 5 Titik',
    nodes: [
      { name: 'Tugu Yogyakarta', lat: -7.782928, lng: 110.367079 },
      { name: 'Keraton Yogyakarta', lat: -7.805284, lng: 110.364203 },
      { name: 'Titik Nol Malioboro', lat: -7.801389, lng: 110.364758 },
      { name: 'Bundaran UGM', lat: -7.774611, lng: 110.374667 },
      { name: 'Candi Prambanan', lat: -7.752021, lng: 110.491467 },
    ],
  },
  {
    id: 'surabaya',
    name: 'Surabaya',
    region: 'Jawa Timur · 8 Titik',
    nodes: [
      { name: 'Tugu Pahlawan', lat: -7.245463, lng: 112.737893 },
      { name: 'Balai Kota Surabaya', lat: -7.259183, lng: 112.747348 },
      { name: 'Pelabuhan Tanjung Perak', lat: -7.20229, lng: 112.732711 },
      { name: 'Kampus ITS Sukolilo', lat: -7.282356, lng: 112.794925 },
      { name: 'Kebun Binatang Surabaya', lat: -7.295965, lng: 112.73672 },
      { name: 'Masjid Al-Akbar', lat: -7.336581, lng: 112.715133 },
      { name: 'Pantai Kenjeran', lat: -7.248441, lng: 112.797723 },
      { name: 'Stasiun Gubeng', lat: -7.265392, lng: 112.752014 },
    ],
  },
];

export const NODE_LABELS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function getNodeLabel(index: number): string {
  if (index < NODE_LABELS.length) {
    return NODE_LABELS[index];
  }
  const first = Math.floor(index / NODE_LABELS.length) - 1;
  const second = index % NODE_LABELS.length;
  return `${NODE_LABELS[first] ?? 'Z'}${NODE_LABELS[second]}`;
}
