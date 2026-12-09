let GLOBAL_DATA = null;
let mapInstance = null;
let pointLayerGroup = null;

async function initDashboard() {
  const res = await fetch('data/dashboard_data.json');
  GLOBAL_DATA = await res.json();

  renderKPIs();
  renderMap();
  renderTidePlots();
  renderSeasonalPlots();
  renderProfilePlot('Musim_Timur_Jul');
  renderTableB3();
  renderEvidence();
  initCalculator();
  renderMetadata();

  document.getElementById('layerSelect').addEventListener('change', (e) => {
    updateMapPoints(e.target.value);
  });
  document.getElementById('seasonSelect').addEventListener('change', (e) => {
    renderProfilePlot(e.target.value);
  });
}

function renderKPIs() {
  const g = GLOBAL_DATA.geometri;
  const h = GLOBAL_DATA.harmonik;
  const b = GLOBAL_DATA.hitungan_b3;
  const kpis = [
    { label: 'Tunggang Pasut Rata-rata', val: `${h.R_mean_m} m`, sub: `Purnama: ${h.R_spring_m} m | Perbani: ${h.R_neap_m} m` },
    { label: 'Flushing Time (Lapisan Atas)', val: `${b.flushing_days_mean} hari`, sub: `Purnama: ${b.flushing_days_spring} hr | Perbani: ${b.flushing_days_neap} hr` },
    { label: 'Arus Pasut Ambang Galala–Poka', val: `${b.U_sill_mean_ms} m/s`, sub: `Purnama maks: ${b.U_sill_spring_ms} m/s (h = ${g.h_sill_m} m)` },
    { label: 'Simpson–Hunter log10(h/U³)', val: `${b.SH_sill_log10} vs ${b.SH_basin_log10}`, sub: 'Ambang teraduk kuat vs Cekungan berlapis' },
    { label: 'Periode Alami Resonansi (T0)', val: `${b.T0_tad_menit} mnt`, sub: `Jauh di bawah T(M2) = ${b.T_M2_menit} mnt (Non-resonan)` }
  ];
  const container = document.getElementById('kpiBar');
  container.innerHTML = kpis.map(k => `
    <div class="kpi-card">
      <div class="label">${k.label}</div>
      <div class="value">${k.val}</div>
      <div class="sub">${k.sub}</div>
    </div>
  `).join('');
}

function renderMap() {
  mapInstance = L.map('map').setView([-3.675, 128.185], 12);
  L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; OpenStreetMap &copy; CARTO'
  }).addTo(mapInstance);

  pointLayerGroup = L.layerGroup().addTo(mapInstance);
  updateMapPoints('bathy');

  // Penanda Stasiun & Fitur Kunci
  const landmarks = [
    { name: 'Ambang Galala–Poka (Jembatan Merah Putih)', lat: -3.665, lon: 128.188, desc: `Kedalaman alur: ${GLOBAL_DATA.geometri.h_sill_m} m | Lebar: ${GLOBAL_DATA.geometri.W_sill_m} m | SH = ${GLOBAL_DATA.hitungan_b3.SH_sill_log10}` },
    { name: 'Cekungan Teluk Ambon Dalam', lat: -3.642, lon: 128.225, desc: `Luas: ${GLOBAL_DATA.geometri.A_tad_km2} km² | Volume: ${GLOBAL_DATA.geometri.V_tad_10e6_m3} juta m³ | SH = ${GLOBAL_DATA.hitungan_b3.SH_basin_log10}` },
    { name: 'Stasiun Pasut Ambon (UHSLC D1)', lat: -3.692, lon: 128.180, desc: `Formzahl F = ${GLOBAL_DATA.harmonik.formzahl} (${GLOBAL_DATA.harmonik.tipe_pasut})` },
    { name: 'Titik Ekstraksi Profil Luar Teluk (GLORYS12 D6)', lat: -3.750, lon: 128.100, desc: 'Referensi densitas & termoklin musiman Teluk Ambon Luar' }
  ];

  landmarks.forEach(lm => {
    L.circleMarker([lm.lat, lm.lon], {
      radius: 8, color: '#0f172a', fillColor: '#f59e0b', fillOpacity: 0.95, weight: 2
    }).addTo(mapInstance).bindPopup(`<strong>${lm.name}</strong><br>${lm.desc}`);
  });
}

function getBathyColor(d) {
  if (d > 100) return '#08306b';
  if (d > 40) return '#08519c';
  if (d > 15) return '#2171b5';
  if (d > 5) return '#4292c6';
  return '#9ecae1';
}

function updateMapPoints(mode) {
  pointLayerGroup.clearLayers();
  const pts = GLOBAL_DATA.bathy_points;
  const legend = document.getElementById('mapLegend');

  pts.forEach(p => {
    const [lat, lon, d] = p;
    let color = getBathyColor(d);
    let label = `Kedalaman: ${d} m`;

    if (mode === 'sh') {
      const isSill = (lon >= 128.180 && lon <= 128.196 && lat >= -3.675 && lat <= -3.655);
      if (isSill) {
        color = '#ef4444';
        label = `Zona Ambang Teraduk Kuat (log10 h/U³ &approx; ${GLOBAL_DATA.hitungan_b3.SH_sill_log10} < 1.5)`;
      } else if (lon > 128.196) {
        color = '#2563eb';
        label = `Cekungan TAD Berlapis (log10 h/U³ &approx; ${GLOBAL_DATA.hitungan_b3.SH_basin_log10} > 2.0)`;
      } else {
        color = '#0ea5e9';
        label = `Teluk Ambon Luar (log10 h/U³ > 2.5)`;
      }
    }

    L.circleMarker([lat, lon], {
      radius: 3.2, stroke: false, fillColor: color, fillOpacity: 0.72
    }).addTo(pointLayerGroup).bindTooltip(label);
  });

  if (mode === 'bathy') {
    legend.innerHTML = `
      <strong>Batimetri BATNAS:</strong>
      <span><b style="color:#9ecae1">&#9632;</b> 0–5 m</span>
      <span><b style="color:#4292c6">&#9632;</b> 5–15 m</span>
      <span><b style="color:#2171b5">&#9632;</b> 15–40 m</span>
      <span><b style="color:#08519c">&#9632;</b> 40–100 m</span>
      <span><b style="color:#08306b">&#9632;</b> &gt;100 m (Teluk Luar)</span>
    `;
  } else {
    legend.innerHTML = `
      <strong>Kriteria Simpson–Hunter:</strong>
      <span><b style="color:#ef4444">&#9632;</b> Ambang Galala–Poka (&lt; 1,5: Teraduk Penuh)</span>
      <span><b style="color:#2563eb">&#9632;</b> Cekungan TAD (&gt; 2,0: Berlapis / Stratified)</span>
      <span><b style="color:#0ea5e9">&#9632;</b> Teluk Ambon Luar (&gt; 2,5: Berlapis)</span>
    `;
  }
}

function renderTidePlots() {
  const ts = GLOBAL_DATA.timeseries_pasut_30d;
  Plotly.newPlot('chartTide', [
    { x: ts.time, y: ts.obs, name: 'Observasi UHSLC', line: { color: '#0f172a', width: 1.5 } },
    { x: ts.time, y: ts.pred, name: 'Prediksi Harmonik', line: { color: '#0284c7', width: 1.2, dash: 'dot' } },
    { x: ts.time, y: ts.residu, name: 'Residu Non-Pasut', line: { color: '#ef4444', width: 1 } }
  ], {
    title: 'Elevasi Muka Laut Stasiun Ambon (30 Hari Terakhir)',
    yaxis: { title: 'Elevasi (m)' },
    margin: { t: 40, r: 15, l: 50, b: 40 },
    legend: { orientation: 'h', y: -0.2 }
  }, { responsive: true });

  const harm = GLOBAL_DATA.harmonik.konstituen;
  const keys = Object.keys(harm);
  Plotly.newPlot('chartHarmonic', [{
    x: keys,
    y: keys.map(k => harm[k].amp_m),
    type: 'bar',
    marker: { color: ['#1e3a8a', '#0284c7', '#38bdf8', '#f59e0b', '#fbbf24'] },
    text: keys.map(k => `${harm[k].amp_m} m`),
    textposition: 'auto'
  }], {
    title: `Amplitudo Konstituen Pasut Utama (Formzahl F = ${GLOBAL_DATA.harmonik.formzahl})`,
    yaxis: { title: 'Amplitudo (m)' },
    margin: { t: 40, r: 15, l: 50, b: 40 }
  }, { responsive: true });
}

function renderSeasonalPlots() {
  const sm = GLOBAL_DATA.siklus_musiman;
  const bulan = sm.map(d => d.bulan);
  Plotly.newPlot('chartSeasonal', [
    { x: bulan, y: sm.map(d => d.sst_c), name: 'SST OSTIA (°C)', type: 'scatter', mode: 'lines+markers', line: { color: '#ef4444', width: 2.5 } },
    { x: bulan, y: sm.map(d => d.rho_sill_m - 1000), name: 'Sigma-t Luar 15m (kg/m³)', yaxis: 'y2', type: 'bar', marker: { color: 'rgba(2,132,199,0.45)' } }
  ], {
    title: 'Siklus Musiman SST & Densitas Luar Teluk (Indikator Pembaruan Air Dalam)',
    yaxis: { title: 'SST (°C)' },
    yaxis2: { title: 'Sigma-t (kg/m³)', overlaying: 'y', side: 'right' },
    margin: { t: 40, r: 55, l: 50, b: 40 },
    legend: { orientation: 'h', y: -0.2 }
  }, { responsive: true });
}

function renderProfilePlot(seasonKey) {
  const prof = GLOBAL_DATA.profil_vertikal[seasonKey] || [];
  const hSill = GLOBAL_DATA.geometri.h_sill_m;
  Plotly.newPlot('chartProfile', [
    { x: prof.map(p => p.T), y: prof.map(p => p.z), name: 'Suhu (°C)', mode: 'lines+markers', line: { color: '#ef4444' } },
    { x: prof.map(p => p.sigma_t), y: prof.map(p => p.z), name: 'Sigma-t (kg/m³)', xaxis: 'x2', mode: 'lines+markers', line: { color: '#0284c7' } }
  ], {
    title: `Profil Vertikal Luar Teluk vs Ambang (${seasonKey.replace(/_/g, ' ')})`,
    yaxis: { title: 'Kedalaman (m)', autorange: 'reversed', range: [200, 0] },
    xaxis: { title: 'Suhu (°C)' },
    xaxis2: { title: 'Sigma-t (kg/m³)', overlaying: 'x', side: 'top' },
    shapes: [{
      type: 'line', x0: 0, x1: 1, xref: 'paper', y0: hSill, y1: hSill,
      line: { color: '#f59e0b', width: 2.5, dash: 'dash' }
    }],
    annotations: [{
      x: 0.05, y: hSill, xref: 'paper', yref: 'y',
      text: `Kedalaman Ambang (${hSill} m)`, showarrow: false, yshift: -12, font: { color: '#b45309', size: 11 }
    }],
    margin: { t: 55, r: 20, l: 50, b: 40 },
    legend: { orientation: 'h', y: -0.2 }
  }, { responsive: true });
}

function renderTableB3() {
  const b = GLOBAL_DATA.hitungan_b3;
  const g = GLOBAL_DATA.geometri;
  const jan = GLOBAL_DATA.siklus_musiman[0];
  const jul = GLOBAL_DATA.siklus_musiman[6];

  const rows = [
    {
      no: 1,
      param: 'Periode Alami Resonansi Teluk (T0 = 4L / &radic;(gh))',
      pred: 'T0 &ll; T(M2) (745,2 menit); tidak terjadi amplifikasi resonansi',
      val: `TAD: ${b.T0_tad_menit} mnt | TAL: ${b.T0_tal_menit} mnt`,
      diff: `Rasio T0/T(M2) = ${(b.T0_tad_menit / b.T_M2_menit).toFixed(2)} — pasut bersifat ko-osilasi murni tanpa resonansi.`
    },
    {
      no: 2,
      param: 'Prisma Pasut (P = A &middot; R) & Flushing Time (Tf)',
      pred: 'P &approx; 10–15 juta m³; Tf lapisan atas 3–6 hari',
      val: `P = ${b.prisma_mean_10e6_m3} juta m³ | Tf = ${b.flushing_days_mean} hari (${b.flushing_days_spring}–${b.flushing_days_neap} hr)`,
      diff: 'Pertukaran permukaan cepat, namun hanya berlaku di atas kedalaman ambang.'
    },
    {
      no: 3,
      param: 'Kriteria Simpson–Hunter log10(h / U³)',
      pred: 'Ambang &lt; 1,5 (teraduk); Cekungan &gt; 2,0 (berlapis)',
      val: `Ambang: ${b.SH_sill_log10} | Cekungan: ${b.SH_basin_log10}`,
      diff: 'Kontras 4 orde magnitudo energi pengadukan memicu front pasut di mulut ambang.'
    },
    {
      no: 4,
      param: 'Termoklin & Densitas Luar Teluk vs Ambang',
      pred: 'Termoklin &gt; h_ambang; densitas luar naik saat Musim Timur',
      val: `z_termoklin = ${jul.z_termoklin_m} m vs h_ambang = ${g.h_sill_m} m`,
      diff: `Sigma-t luar 15 m naik dari ${jan.rho_sill_m} (Jan) menjadi ${jul.rho_sill_m} kg/m³ (Jul) &rarr; pemicu deep water renewal.`
    }
  ];

  document.querySelector('#tableB3 tbody').innerHTML = rows.map(r => `
    <tr>
      <td>${r.no}</td>
      <td><strong>${r.param}</strong></td>
      <td>${r.pred}</td>
      <td><strong>${r.val}</strong></td>
      <td>${r.diff}</td>
    </tr>
  `).join('');
}

function renderEvidence() {
  const b = GLOBAL_DATA.hitungan_b3;
  const jan = GLOBAL_DATA.siklus_musiman[0];
  const jul = GLOBAL_DATA.siklus_musiman[6];
  document.getElementById('ev1Text').innerHTML = `Prisma pasut rata-rata sebesar <strong>${b.prisma_mean_10e6_m3} juta m³</strong> menghasilkan waktu bilas lapisan atas hanya <strong>${b.flushing_days_mean} hari</strong> (3,29 hari saat purnama), membuktikan pertukaran permukaan tidak terhalang.`;
  document.getElementById('ev2Text').innerHTML = `Kedalaman termoklin luar teluk berada di <strong>${jul.z_termoklin_m} m</strong> (jauh lebih dalam dari ambang ${GLOBAL_DATA.geometri.h_sill_m} m). Air luar baru cukup padat untuk melimpas ke dasar saat Musim Timur (&rho; naik dari ${jan.rho_sill_m} ke ${jul.rho_sill_m} kg/m³).`;
  document.getElementById('ev3Text').innerHTML = `Nilai <strong>log10(h/U³) = ${b.SH_sill_log10}</strong> di ambang (arus ${b.U_sill_mean_ms} m/s) berbanding terbalik dengan <strong>${b.SH_basin_log10}</strong> di cekungan dalam yang tenang sehingga kolom air dalam tetap berlapis.`;
}

function initCalculator() {
  const g = GLOBAL_DATA.geometri;
  const sH = document.getElementById('sliderHsill');
  const sW = document.getElementById('sliderWsill');
  const sZ = document.getElementById('sliderZtherm');

  sH.value = g.h_sill_m;
  sW.value = g.W_sill_m;
  sZ.value = GLOBAL_DATA.siklus_musiman[6].z_termoklin_m;

  function recalc() {
    const hSill = parseFloat(sH.value);
    const wSill = parseFloat(sW.value);
    const zTherm = parseFloat(sZ.value);

    document.getElementById('valHsill').textContent = hSill.toFixed(1);
    document.getElementById('valWsill').textContent = wSill.toFixed(0);
    document.getElementById('valZtherm').textContent = zTherm.toFixed(1);

    const A_tad = g.A_tad_km2 * 1e6;
    const V_tad = g.V_tad_10e6_m3 * 1e6;
    const R_mean = GLOBAL_DATA.harmonik.R_mean_m;
    const T_tide = 12.42 * 3600;

    const P_mean = A_tad * R_mean;
    const A_cross = hSill * wSill;
    const U_sill = (Math.PI * P_mean) / (T_tide * A_cross);
    const SH_sill = Math.log10(hSill / Math.pow(U_sill, 3));
    const Tf_days = (((V_tad + P_mean) / (0.5 * P_mean)) * T_tide) / 86400;

    const ratioRenewal = hSill / zTherm;
    let statusRenewal = 'Terisolasi (Hanya saat puncak Musim Timur)';
    if (ratioRenewal >= 0.35) statusRenewal = 'Akses Intrusi Air Padat Sangat Tinggi';
    else if (ratioRenewal >= 0.18) statusRenewal = 'Akses Intrusi Air Padat Moderat';

    document.getElementById('calcResults').innerHTML = `
      <div class="calc-card">
        <div class="c-title">Kecepatan Arus Ambang (U)</div>
        <div class="c-val">${U_sill.toFixed(3)} m/s</div>
        <div class="c-note">${U_sill > 1.5 ? 'Arus sangat kencang (risiko navigasi)' : 'Arus pasang surut normal'}</div>
      </div>
      <div class="calc-card">
        <div class="c-title">Simpson–Hunter Ambang</div>
        <div class="c-val">${SH_sill.toFixed(2)}</div>
        <div class="c-note">${SH_sill < 1.5 ? 'Teraduk penuh (Well-mixed)' : 'Mulai berlapis di ambang'}</div>
      </div>
      <div class="calc-card">
        <div class="c-title">Flushing Time Lapisan Atas</div>
        <div class="c-val">${Tf_days.toFixed(2)} hari</div>
        <div class="c-note">Dikendalikan oleh luas teluk & tunggang pasut</div>
      </div>
      <div class="calc-card">
        <div class="c-title">Potensi Pembaruan Air Dalam</div>
        <div class="c-val">${(ratioRenewal * 100).toFixed(0)}%</div>
        <div class="c-note">${statusRenewal}</div>
      </div>
    `;
  }

  [sH, sW, sZ].forEach(el => el.addEventListener('input', recalc));
  document.getElementById('btnResetCalc').addEventListener('click', () => {
    sH.value = g.h_sill_m;
    sW.value = g.W_sill_m;
    sZ.value = GLOBAL_DATA.siklus_musiman[6].z_termoklin_m;
    recalc();
  });

  recalc();
}

function renderMetadata() {
  const ds = GLOBAL_DATA.metadata.datasets;
  document.querySelector('#tableMeta tbody').innerHTML = ds.map(d => `
    <tr>
      <td><strong>${d.kode}</strong></td>
      <td>${d.nama}</td>
      <td><code>${d.file}</code></td>
      <td>${d.resolusi}</td>
    </tr>
  `).join('');
}

initDashboard();
