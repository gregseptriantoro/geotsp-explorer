# GeoTSP Explorer

> **Nama Repositori / Repository Name:** `geotsp-explorer`
> **Bahasa / Language:** [Bahasa Indonesia](#bahasa-indonesia) · [English](#english)

---

## Bahasa Indonesia

**GeoTSP Explorer** adalah aplikasi simulasi interaktif algoritma *Exhaustive Search* untuk **Travelling Salesperson Problem (TSP)** berbasis **OpenStreetMap** (Leaflet). Aplikasi ini memvisualisasikan pencarian rute terpendek secara *real-time*, mendukung penambahan koordinat secara manual maupun klik peta, menghitung jarak geodesik Haversine secara langsung, mencatat statistik waktu eksekusi CPU, serta membandingkan performa terhadap *Held-Karp Dynamic Programming*, *2-Opt Local Search*, dan *Nearest Neighbor*.

### Deskripsi Singkat GitHub (Salin ke Kolom *About* Repositori)

> Simulasi interaktif Exhaustive Search TSP pada OpenStreetMap dengan input koordinat manual, kalkulasi jarak real-time, statistik waktu eksekusi, dan grafik perbandingan performa.

**Topik GitHub yang Disarankan:**
`travelling-salesman-problem` `exhaustive-search` `openstreetmap` `leaflet` `react` `typescript` `vite` `algorithm-visualization` `github-pages`

### Fitur Utama

- **OpenStreetMap Interaktif**: Tiga gaya peta (*OSM Standar*, *Peta Terang CARTO*, *OpenTopoMap*), penanda yang dapat diseret (*draggable*), mode klik-untuk-menambah titik, serta pelabelan jarak tiap segmen rute.
- **Animasi Simulasi Exhaustive Search**: Kontrol *Mulai*, *Jeda*, *Langkah (+1)*, *Selesaikan Cepat*, *Reset*, slider kecepatan (`1` s.d. `5.000 rute/detik`), serta opsi eliminasi rute cermin simetris `(N-1)!/2`.
- **Input Koordinat Manual & Preset Kota**: Tambah titik dengan Nama, Latitude, dan Longitude yang tervalidasi, atau pilih preset kota Indonesia (Jakarta Pusat, Bandung, Yogyakarta, Surabaya).
- **Kalkulasi Jarak Real-Time**: Matriks jarak geodesik Haversine ($N \times N$) dan ringkasan panjang rute yang diperbarui seketika saat koordinat berubah.
- **Statistik Eksekusi & Grafik Performa**: Pengukuran waktu komputasi CPU (`performance.now()`), riwayat penemuan rekor rute terpendek, benchmark aktual multi-algoritma dengan pratinjau rute pembanding pada peta, serta kurva pertumbuhan kompleksitas waktu ($N = 3$ s.d. $N = 12$) berskala Linear dan Log₁₀.

### Menjalankan Secara Lokal

```bash
npm install
npm run lint
npm run dev
```

### Deployment Otomatis via GitHub Actions ke GitHub Pages

Repositori ini sudah dilengkapi workflow CI/CD di `.github/workflows/deploy.yml` yang berjalan otomatis setiap kali ada *push* ke branch `main` atau *pull request*:

1. **Pull Request (`main`)**: Menjalankan `npm run lint` (validasi TypeScript) dan `npm run build` (Vite production build) tanpa mengubah situs produksi.
2. **Push ke `main` / Manual Trigger**: Menjalankan validasi TypeScript, mem-build bundle dengan `VITE_BASE_PATH` otomatis dari konfigurasi Pages, lalu mempublikasikan hasil ke **GitHub Pages**.

**Langkah Aktivasi di GitHub:**
1. Buat repositori baru bernama **`geotsp-explorer`** dan *push* proyek ini ke branch `main`.
2. Buka tab **Settings → Pages** pada repositori GitHub Anda.
3. Pada bagian **Build and deployment → Source**, pilih **GitHub Actions**.
4. Workflow akan berjalan otomatis dan menampilkan URL HTTPS live aplikasi Anda pada ringkasan job `deploy`.

---

## English

**GeoTSP Explorer** is an interactive **Travelling Salesperson Problem (TSP)** simulator powered by **OpenStreetMap** (Leaflet) that animates **Exhaustive Search** permutation evaluation in real time. Users can add coordinates manually or directly on the map, inspect live Haversine geodesic distance matrices, monitor CPU execution telemetry, and benchmark route optimality and runtime against *Held-Karp Dynamic Programming*, *2-Opt Local Search*, and *Nearest Neighbor*.

### Short GitHub Repository Description

> Interactive OpenStreetMap Exhaustive Search TSP simulator with manual coordinate entry, real-time Haversine distance calculation, execution telemetry, and algorithm performance benchmarks.

### Key Capabilities

- **Interactive OpenStreetMap Canvas**: Switch between *OSM Standard*, *CARTO Light*, and *OpenTopoMap*, drag markers, toggle click-to-add coordinates, inspect per-segment distances, and watch the animated optimal tour.
- **Exhaustive Search Simulation Engine**: Play, Pause, Step Forward (`+1`), Fast Finish, Reset, logarithmic speed slider (`1` to `5,000 routes/sec`), and symmetric mirror-tour pruning `(N-1)!/2`.
- **Manual Coordinate Entry & City Presets**: Validate and insert custom `Latitude` / `Longitude` waypoints or load built-in Indonesian city presets.
- **Real-Time Distance Matrix & Telemetry**: Live Haversine $N \times N$ distance matrix, shortest-route discovery log, CPU execution time (`ms`), and savings vs. worst tour.
- **Performance Comparison Charts**: Live multi-algorithm benchmark on the active coordinate set (click any algorithm to preview its tour on the map) plus an interactive asymptotic growth curve ($N = 3 \dots 12$) with Linear and Log₁₀ scales.

### Local Development

```bash
npm install
npm run lint
npm run dev
```

### Automated GitHub Actions CI/CD to GitHub Pages

The workflow in `.github/workflows/deploy.yml` automates verification and deployment:

1. **Continuous Integration (`push` & `pull_request` to `main`)**: Installs dependencies via `npm ci`, runs `npm run lint` (`tsc --noEmit`), and validates the Vite production build (`npm run build`).
2. **Continuous Deployment (`push` to `main` & `workflow_dispatch`)**: Dynamically injects `VITE_BASE_PATH` from `actions/configure-pages@v5` and publishes `./dist` directly to GitHub Pages using `actions/deploy-pages@v4`.

**Setup Steps on GitHub:**
1. Create a repository named **`geotsp-explorer`** and push this codebase to `main`.
2. Navigate to **Settings → Pages** in your GitHub repository.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Trigger or wait for the workflow to complete; your live simulation URL will appear under the `deploy` job.
