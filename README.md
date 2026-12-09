# WebGIS Dashboard Oseanografi — Teluk Ambon Dalam (Kelompok 14)

Dashboard interaktif untuk Ujian Tugas Besar Oseanografi Pantai (OSPAN) FITB ITB — Kelompok 14: **Teluk Ambon Dalam: Pertukaran Air di Balik Ambang**.

## Struktur Repositori
- `index.html`: Antarmuka utama 8 panel wajib WebGIS & analisis oseanografi.
- `style.css`: Tata letak responsif dashboard.
- `app.js`: Visualisasi peta Leaflet, grafik deret waktu & profil Plotly, tabel perbandingan B3, uji klaim B4, dan kalkulator skenario *Bagaimana Jika*.
- `data/dashboard_data.json`: Data turunan hasil pengolahan otomatis dari dataset publik (BATNAS, UHSLC Ambon, CMEMS GLORYS12V1, CMEMS OSTIA SST, ERA5).

## Cara Mengaktifkan GitHub Pages
1. Upload seluruh isi folder ini ke repositori GitHub publik (misal `teluk-ambon-dalam-dashboard`).
2. Masuk ke **Settings > Pages**.
3. Pada bagian **Build and deployment**, pilih **Source: Deploy from a branch**, lalu pilih branch `main` dan folder `/ (root)`.
4. Klik **Save**, tunggu ~1 menit, dan URL publik siap dibuka tanpa login.
