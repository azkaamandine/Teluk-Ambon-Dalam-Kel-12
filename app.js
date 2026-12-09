let GLOBAL_DATA = null;
let mapInstance = null;
let baseSatLayer = null;
let baseOsmLayer = null;
let gridLayerGroup = null;

async function initDashboard() {
  const res = await fetch('dashboard_data.json?v=3');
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

  document.getElementById('basemapSelect').addEventListener('change', (e) => {
    if (e.target.value === 'sat') {
      mapInstance.removeLayer(baseOsmLayer);
      baseSatLayer.addTo(mapInstance);
    } else {
      mapInstance.removeLayer(baseSatLayer);
      baseOsmLayer.addTo(mapInstance);
    }
  });
  document.getElementById('layerSelect').addEventListener('change', (e) => {
    updateMapCells(e.target.value);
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
  document.getElementById('kpiBar').innerHTML = kpis.map(k => `
    <div class="kpi-card">
      <div class="label">${k.label}</div>
      <div class="value">${k.val}</div>
      <div class="sub">${k.sub}</div>
    </div>
  `).join('');
}

function renderMap() {
  mapInstance = L.map('map').setView([-3.675, 128.185], 12);

  // Basemap Satelit Gratis Tanpa API Key (Esri World Imagery) & OpenStreetMap
  baseSatLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics'
  }).addTo(mapInstance);

  baseOsmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors'
  });

  gridLayerGroup = L.layerGroup().addTo(mapInstance);
  updateMapCells('bathy');

  // Garis Penampang Ambang Galala-Poka
  L.polyline([[-3.669, 128.186], [-3.661, 128.191]], {
    color: '#f59e0b', weight: 4, dashArray: '6, 4'
  }).addTo(mapInstance).bindPopup('<strong>Penampang Ambang Galala–Poka (Jembatan Merah Putih)</strong><br>Lebar efektif: 650 m | Kedalaman alur: ' + GLOBAL_DATA.geometri.h_sill_m + ' m');

  const landmarks = [
    { name: 'Ambang Galala–Poka', lat: -3.665, lon: 128.1885, desc: `Kedalaman alur: ${GLOBAL_DATA.geometri.h_sill_m} m | Arus rata-rata: ${GLOBAL_DATA.hitungan_b3.U_sill_mean_ms} m/s` },
    { name: 'Cekungan Teluk Ambon Dalam', lat: -3.642, lon: 128.225, desc: `Luas: ${GLOBAL_DATA.geometri.A_tad_km2} km² | Volume: ${GLOBAL_DATA.geometri.V_tad_10e6_m3} juta m³` },
    { name: 'Stasiun Pasut Ambon (UHSLC D1)', lat: -3.692, lon: 128.180, desc: `Formzahl F = ${GLOBAL_DATA.harmonik.formzahl} (${GLOBAL_DATA.harmonik.tipe_pasut})` },
    { name: 'Titik Profil Luar Teluk (GLORYS12 D6)', lat: -3.750, lon: 128.100, desc: 'Referensi termoklin & densitas musiman Teluk Ambon Luar' }
  ];

  landmarks.forEach(lm => {
    L.circleMarker([lm.lat, lm.lon], {
      radius: 7, color: '#fff', fillColor: '#ef4444', fillOpacity: 0.95, weight: 2
    }).addTo(mapInstance).bindPopup(`<strong>${lm.name}</strong><br>${lm.desc}`);
  });
}

function getBathyColor(d) {
  if (d > 100) return '#08306b';
  if (d > 40) return '#08519c';
  if (d > 15) return '#0284c7';
  if (d > 5) return '#38bdf8';
  return '#bae6fd';
}

function updateMapCells(mode) {
  gridLayerGroup.clearLayers();
  const cells = GLOBAL_DATA.bathy_cells || [];
  const halfLat = (GLOBAL_DATA.metadata.grid_step.dlat) / 2;
  const halfLon = (GLOBAL_DATA.metadata.grid_step.dlon) / 2;
  const legend = document.getElementById('mapLegend');

  cells.forEach(c => {
    const [lat, lon, d] = c;
    let color = getBathyColor(d);
    let label = `Kedalaman BATNAS: ${d} m`;

    if (mode === 'sh') {
      const isSill = (lon >= 128.180 && lon <= 128.196 && lat >= -3.675 && lat <= -3.655);
      if (isSill) {
        color = '#ef4444';
        label = `Zona Ambang Teraduk Kuat (log10 h/U³ = ${GLOBAL_DATA.hitungan_b3.SH_sill_log10} < 1.5)`;
      } else if (lon > 128.196) {
        color = '#2563eb';
        label = `Cekungan TAD Berlapis (log10 h/U³ = ${GLOBAL_DATA.hitungan_b3.SH_basin_log10} > 2.0)`;
      } else {
        color = '#0ea5e9';
        label = `Teluk Ambon Luar (log10 h/U³ > 2.5)`;
      }
    }

    L.rectangle([[lat - halfLat, lon - halfLon], [lat + halfLat, lon + halfLon]], {
      stroke: false, fillColor: color, fillOpacity: 0.68
    }).addTo(gridLayerGroup).bindTooltip(label);
  });

  if (mode === 'bathy') {
    legend.innerHTML = `
      <strong>Batimetri BATNAS (Overlay Citra Satelit):</strong>
      <span><b style="color:#bae6fd">&#9632;</b> 0–5 m</span>
      <span><b style="color:#38bdf8">&#9632;</b> 5–15 m</span>
      <span><b style="color:#0284c7">&#9632;</b> 15–40 m</span>
      <span><b style="color:#08519c">&#9632;</b> 40–100 m</span>
      <span><b style="color:#08306b">&#9632;</b> &gt;100 m (Teluk Luar)</span>
      <span><b style="color:#f59e0b">&#9473;</b> Ambang Galala–Poka</span>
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
    title: { text: 'Elevasi Muka Laut Stasiun Ambon (30 Hari)', font: { size: 14 } },
    yaxis: { title: 'Elevasi (m)' },
    margin: { t: 48, r: 15, l: 52, b: 48 },
    legend: { orientation: 'h', y: -0.22 }
  }, { responsive: true });

  const harm = GLOBAL_DATA.harmonik.konstituen;
  const keys = Object.keys(harm);
  Plotly.newPlot('chartHarmonic', [{
    x: keys,
    y: keys.map(k => harm[k].amp_m),
    type: 'bar',
    marker: { color: ['#1e3a8a', '#0284c7', '#38bdf8', '#f59e0b', '#fbbf24'] },
    text: keys.map(k => `${harm[k].amp_m} m`),
    textposition: 'outside'
  }], {
    title: { text: `Amplitudo Konstituen Pasut (Formzahl F = ${GLOBAL_DATA.harmonik.formzahl})`, font: { size: 14 } },
    yaxis: { title: 'Amplitudo (m)', range: [0, 0.58] },
    margin: { t: 48, r: 15, l: 52, b: 48 }
  }, { responsive: true });
}

function renderSeasonalPlots() {
  const sm = GLOBAL_DATA.siklus_musiman;
  const bulan = sm.map(d => d.bulan);
  Plotly.newPlot('chartSeasonal', [
    { x: bulan, y: sm.map(d => d.sst_c), name: 'SST OSTIA (°C)', type: 'scatter', mode: 'lines+markers', line: { color: '#ef4444', width: 2.5 } },
    { x: bulan, y: sm.map(d => d.rho_sill_m - 1000), name: 'Sigma-t Luar 12m (kg/m³)', yaxis: 'y2', type: 'bar', marker: { color: 'rgba(2,132,199,0.45)' } }
  ], {
    title: { text: 'Siklus Musiman SST & Densitas Luar Teluk', font: { size: 14 } },
    yaxis: { title: 'SST (°C)' },
    yaxis2: { title: 'Sigma-t (kg/m³)', overlaying: 'y', side: 'right' },
    margin: { t: 48, r: 58, l: 52, b: 48 },
    legend: { orientation: 'h', y: -0.22 }
  }, { responsive: true });
}

function renderProfilePlot(seasonKey) {
  const prof = GLOBAL_DATA.profil_vertikal[seasonKey] || [];
  const hSill = GLOBAL_DATA.geometri.h_sill_m;
  Plotly.newPlot('chartProfile', [
    { x: prof.map(p => p.T), y: prof.map(p => p.z), name: 'Suhu (°C)', mode: 'lines+markers', line: { color: '#ef4444', width: 2 } },
    { x: prof.map(p => p.sigma_t), y: prof.map(p => p.z), name: 'Sigma-t (kg/m³)', xaxis: 'x2', mode: 'lines+markers', line: { color: '#0284c7', width: 2 } }
  ], {
    title: { text: `Profil Vertikal Luar Teluk (${seasonKey.replace(/_/g, ' ')})`, font: { size: 13 }, y: 0.97 },
    yaxis: { title: 'Kedalaman (m)', autorange: 'reversed', range: [180, 0] },
    xaxis: { title: 'Suhu (°C)' },
    xaxis2: { title: 'Sigma-t (kg/m³)', overlaying: 'x', side: 'top' },
    shapes: [{
      type: 'line', x0: 0, x1: 1, xref: 'paper', y0: hSill, y1: hSill,
      line: { color: '#f59e0b', width: 2.5, dash: 'dash' }
    }],
    annotations: [{
      x: 0.04, y: hSill, xref: 'paper', yref: 'y',
      text: `Ambang Galala–Poka (${hSill} m)`, showarrow: false, yshift: -12, font: { color: '#b45309', size: 11, weight: 'bold' }
    }],
    margin: { t: 72, r: 20, l: 55, b: 48 },
    legend: { orientation: 'h', y: -0.22 }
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
      diff: `Sigma-t luar ambang naik dari ${jan.rho_sill_m} (Jan) menjadi ${jul.rho_sill_m} kg/m³ (Jul) &rarr; pemicu deep water renewal.`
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
  document.getElementById('ev1Text').innerHTML = `Prisma pasut rata-rata sebesar <strong>${b.prisma_mean_10e6_m3} juta m³</strong> menghasilkan waktu bilas lapisan atas hanya <strong>${b.flushing_days_mean} hari</strong> (${b.flushing_days_spring} hari saat purnama), membuktikan pertukaran permukaan tidak terhalang.`;
  document.getElementById('ev2Text').innerHTML = `Kedalaman termoklin luar teluk berada di <strong>${jul.z_termoklin_m} m</strong> (jauh lebih dalam dari ambang ${GLOBAL_DATA.geometri.h_sill_m} m). Air luar baru cukup padat untuk melimpas ke dasar saat Musim Timur (&rho; naik dari ${jan.rho_sill_m} ke ${jul.rho_sill_m} kg/m³).`;
  document.getElementById('ev3Text').innerHTML = `Nilai <strong>log10(h/U³) = ${b.SH_sill_log10}</strong> di ambang (arus ${b.U_sill_mean_ms} m/s) berbanding terbalik dengan <strong>${b.SH_basin_log10}</strong> di cekungan dalam yang tenang sehingga kolom air dalam tetap berlapis.`;
}

function initCalculator() {
  const g = GLOBAL_DATA.geometri;
  const h = GLOBAL_DATA.harmonik;
  const sH = document.getElementById('sliderHsill');
  const sW = document.getElementById('sliderWsill');
  const sZ = document.getElementById('sliderZtherm');
  const selTide = document.getElementById('selectTideMode');

  sH.value = g.h_sill_m;
  sW.value = g.W_sill_m;
  sZ.value = GLOBAL_DATA.siklus_musiman[6].z_termoklin_m;

  function recalc() {
    const hSill = parseFloat(sH.value);
    const wSill = parseFloat(sW.value);
    const zTherm = parseFloat(sZ.value);
    const mode = selTide.value;

    document.getElementById('valHsill').textContent = hSill.toFixed(1);
    document.getElementById('valWsill').textContent = wSill.toFixed(0);
    document.getElementById('valZtherm').textContent = zTherm.toFixed(1);

    let R_ext = h.R_mean_m;
    let modeLabel = 'Rata-rata (Mean Tide)';
    if (mode === 'spring') { R_ext = h.R_spring_m; modeLabel = 'Pasang Purnama (Spring)'; }
    if (mode === 'neap') { R_ext = h.R_neap_m; modeLabel = 'Pasang Perbani (Neap)'; }
    document.getElementById('valTideMode').textContent = modeLabel;

    const A_tad = g.A_tad_km2 * 1e6;
    const V_tad = g.V_tad_10e6_m3 * 1e6;
    const T_tide = 12.42 * 3600;
    const A_cross = hSill * wSill;

    // Faktor Redaman Tidal Choking akibat gesekan ambang sempit/dangkal
    const chokingFactor = 1.0 / Math.sqrt(1.0 + Math.pow((A_tad * 0.00018) / A_cross, 2));
    const R_in = R_ext * chokingFactor;

    const P_sim = A_tad * R_in;
    const U_sill = (Math.PI * P_sim) / (T_tide * A_cross);
    const SH_sill = Math.log10(hSill / Math.pow(Math.max(U_sill, 0.01), 3));
    const Tf_days = (((V_tad + P_sim) / (0.5 * P_sim)) * T_tide) / 86400;

    const ratioRenewal = Math.min(hSill / zTherm, 1.0);
    let statusRenewal = 'Terisolasi (Hanya saat puncak Musim Timur)';
    if (ratioRenewal >= 0.35) statusRenewal = 'Intrusi Air Padat Sangat Tinggi';
    else if (ratioRenewal >= 0.18) statusRenewal = 'Intrusi Air Padat Moderat';

    document.getElementById('calcResults').innerHTML = `
      <div class="calc-card">
        <div class="c-title">Tunggang Pasut Dalam Teluk</div>
        <div class="c-val">${R_in.toFixed(3)} m</div>
        <div class="c-note">Transmisi ${(chokingFactor * 100).toFixed(1)}% dari luar (${R_ext.toFixed(2)} m)</div>
      </div>
      <div class="calc-card">
        <div class="c-title">Arus Pasut Ambang (U)</div>
        <div class="c-val">${U_sill.toFixed(3)} m/s</div>
        <div class="c-note">${U_sill > 1.5 ? 'Arus kencang (turbulensi tinggi)' : 'Arus pasang surut normal'}</div>
      </div>
      <div class="calc-card">
        <div class="c-title">Flushing Time Lapisan Atas</div>
        <div class="c-val">${Tf_days.toFixed(2)} hari</div>
        <div class="c-note">SH Ambang = ${SH_sill.toFixed(2)}</div>
      </div>
      <div class="calc-card">
        <div class="c-title">Potensi Pembaruan Air Dalam</div>
        <div class="c-val">${(ratioRenewal * 100).toFixed(0)}%</div>
        <div class="c-note">${statusRenewal}</div>
      </div>
    `;

    // Update Grafik Simulasi Elevasi Luar vs Dalam Teluk & Arus Ambang secara Real-Time
    const tArr = Array.from({ length: 49 }, (_, i) => i * 0.5); // 24 jam
    const omega = (2 * Math.PI) / 12.42;
    const lagRad = Math.acos(Math.min(chokingFactor, 1.0));
    const etaLuar = tArr.map(t => (R_ext / 2) * Math.cos(omega * t));
    const etaDalam = tArr.map(t => (R_in / 2) * Math.cos(omega * t - lagRad));
    const uAmbang = tArr.map(t => -U_sill * Math.sin(omega * t - lagRad));

    Plotly.react('chartSimElev', [
      { x: tArr, y: etaLuar, name: 'Elevasi Luar Teluk (m)', line: { color: '#64748b', dash: 'dot', width: 2 } },
      { x: tArr, y: etaDalam, name: 'Elevasi Dalam Teluk (m)', line: { color: '#0284c7', width: 2.5 } },
      { x: tArr, y: uAmbang, name: 'Arus Ambang (m/s)', yaxis: 'y2', line: { color: '#ef4444', width: 2 } }
    ], {
      title: { text: 'Simulasi Real-Time: Redaman Elevasi (Tidal Choking) & Arus Ambang', font: { size: 13 } },
      xaxis: { title: 'Waktu Simulasi (Jam)' },
      yaxis: { title: 'Elevasi (m)', range: [-1.2, 1.2] },
      yaxis2: { title: 'Arus U (m/s)', overlaying: 'y', side: 'right', range: [-2.5, 2.5] },
      margin: { t: 40, r: 52, l: 50, b: 42 },
      legend: { orientation: 'h', y: -0.25 }
    }, { responsive: true });
  }

  [sH, sW, sZ].forEach(el => el.addEventListener('input', recalc));
  selTide.addEventListener('change', recalc);
  document.getElementById('btnResetCalc').addEventListener('click', () => {
    sH.value = g.h_sill_m;
    sW.value = g.W_sill_m;
    sZ.value = GLOBAL_DATA.siklus_musiman[6].z_termoklin_m;
    selTide.value = 'mean';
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
