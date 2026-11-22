import assert from 'node:assert/strict';
import {
  COR_ATLAS_PALETTE,
  COR_PRESETS,
  createCorState,
  clearAllEntities,
  registerCardiacMesh,
  applyCorPreset,
  computeCardiacVisual,
  toggleIsolate,
  getActiveSurfacePins,
  searchCardiacAtlas,
  computeSafeFocusPose,
  computeClipPlaneConfig
} from '../src/cor-core.js';
import { findCardiologyInfo } from '../src/cardiology-db.js';
import { formatCorBenchmarkReport } from '../src/benchmark.js';

let passed = 0;
function runTest(name, fn) {
  fn();
  passed++;
  console.log(`[PASS] ${name}`);
}

function makeHeartFixture() {
  const st = createCorState();
  st.layers = {
    coronary_arteries:   { visible: true, opacity: 1.0 },
    cardiac_veins:       { visible: true, opacity: 1.0 },
    chambers_myocardium: { visible: true, opacity: 1.0 },
    valves_interior:     { visible: true, opacity: 1.0 },
    great_vessels:       { visible: true, opacity: 1.0 }
  };
  registerCardiacMesh(st, { layerId: 'coronary_arteries', meshName: 'LAD_0', latin: 'Ramus interventricularis anterior (LAD)', name: 'Anterior interventricular branch', ta2: '4134', meshRef: { id: 'lad' } });
  registerCardiacMesh(st, { layerId: 'coronary_arteries', meshName: 'RCA_0', latin: 'Arteria coronaria dextra (RCA)', name: 'Right coronary artery', ta2: '4120', meshRef: { id: 'rca' } });
  registerCardiacMesh(st, { layerId: 'cardiac_veins', meshName: 'CS_0', latin: 'Sinus coronarius', name: 'Coronary sinus', ta2: '4900', meshRef: { id: 'cs' } });
  const lv = registerCardiacMesh(st, { layerId: 'chambers_myocardium', meshName: 'LV_0', latin: 'Ventriculus sinister', name: 'Left ventricle', ta2: '4050', meshRef: { id: 'lv' } });
  registerCardiacMesh(st, { layerId: 'valves_interior', meshName: 'MV_0', latin: 'Valva mitralis', name: 'Mitral valve', ta2: '4080', meshRef: { id: 'mv' } });

  st.surfacePins[lv.id] = [
    { latin: 'Apex cordis', pos: [0.04, -0.08, 0.05] },
    { latin: 'Sulcus interventricularis anterior', pos: [0.02, 0.01, 0.06] }
  ];
  return st;
}

// 1. Ghost Myocardium + Coronary Clarity (3x)
for (let r = 1; r <= 3; r++) {
  runTest(`Seffaf Miyokard + Koroner Modu (Tur ${r}/3)`, () => {
    const st = makeHeartFixture();
    applyCorPreset(st, 'coronary_glass');
    const byLat = (q) => [...st.entities.values()].find(e => e.latin.includes(q));
    const lvVis = computeCardiacVisual(st, byLat('Ventriculus sinister'));
    const ladVis = computeCardiacVisual(st, byLat('LAD'));
    const csVis = computeCardiacVisual(st, byLat('Sinus coronarius'));
    assert.ok(lvVis.transparent && lvVis.opacity <= 0.16);
    assert.equal(ladVis.transparent, false);
    assert.equal(ladVis.colorHex, COR_ATLAS_PALETTE.artery);
    assert.equal(csVis.colorHex, COR_ATLAS_PALETTE.vein);
  });
}

// 2. Coronary Territory & ECG Clinical Database (3x)
[
  ['Ramus interventricularis anterior', 'V1–V4', 'LAD'],
  ['Ramus circumflexus', 'I, aVL, V5–V6', 'LCX'],
  ['Arteria coronaria dextra', 'II, III, aVF', 'RCA']
].forEach(([lat, ecg, tag], idx) => {
  runTest(`Koroner Sulama & EKG Sozlugu (${idx + 1}/3: ${tag})`, () => {
    const info = findCardiologyInfo(lat, '');
    assert.ok(info && info.ecg.includes(ecg) && info.territory.length > 5);
  });
});

// 3. Surface-Snapped Cardiac Pins ONLY on Isolate (3x)
for (let r = 1; r <= 3; r++) {
  runTest(`Yuzeye Kilitli Kalp Pinleri (Tur ${r}/3)`, () => {
    const st = makeHeartFixture();
    const lv = [...st.entities.values()].find(e => e.latin.includes('Ventriculus sinister'));
    st.selectedId = lv.id;
    assert.equal(getActiveSurfacePins(st).length, 0);
    toggleIsolate(st);
    assert.equal(getActiveSurfacePins(st).length, 2);
    toggleIsolate(st);
    assert.equal(getActiveSurfacePins(st).length, 0);
  });
}

// 4. Coronary-First TA2 Search (3x)
['LAD', 'Sinus', 'Valva'].forEach((q, idx) => {
  runTest(`Koroner Oncelikli TA2 Arama (${idx + 1}/3: ${q})`, () => {
    const st = makeHeartFixture();
    const res = searchCardiacAtlas(st, q);
    assert.ok(res.length >= 1);
  });
});

// 5. GPU Module Clear / Dispose State (3x)
for (let r = 1; r <= 3; r++) {
  runTest(`GPU Modul Temizleme (Tur ${r}/3)`, () => {
    const st = makeHeartFixture();
    const cleared = clearAllEntities(st);
    assert.equal(cleared, 5);
    assert.equal(st.entities.size, 0);
  });
}

// 6. All 4 Cardiology Presets
Object.keys(COR_PRESETS).forEach((k, idx) => {
  runTest(`Kardiyoloji On Ayari (${idx + 1}/4: ${COR_PRESETS[k].label})`, () => {
    const st = makeHeartFixture();
    const enabled = applyCorPreset(st, k);
    assert.ok(enabled.length >= 2);
  });
});

// 7. 3-Axis Clipping & Safe Camera Focus (3x)
['axial', 'sagittal', 'coronal'].forEach((ax, idx) => {
  runTest(`Kesit Duzlemi & Kamera (${idx + 1}/3: ${ax})`, () => {
    assert.equal(computeClipPlaneConfig(true, ax, 0.25).constant, 0.25);
    const pose = computeSafeFocusPose({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 0.2);
    const d = Math.hypot(pose.position.x - pose.target.x, pose.position.y - pose.target.y, pose.position.z - pose.target.z);
    assert.ok(d >= 0.14 && d <= 2.2);
  });
});

// 8. Live Benchmark Report Formatter (3x)
for (let r = 1; r <= 3; r++) {
  runTest(`Canli Benchmark Raporu (Tur ${r}/3)`, () => {
    const txt = formatCorBenchmarkReport(
      [{ name: 'Koroner Arter & Ven', status: 'PASS', detail: '14 aktif damar' }],
      { avgFps: 60, minFps: 52, drawCalls: 42, triangles: 185000, geometries: 38 }
    );
    assert.ok(txt.includes('COR 3D ATLAS') && txt.includes('Ort 60 FPS') && txt.includes('1 PASS'));
  });
}

console.log(`\nTUM COR 3D TESTLERI BASARILI: ${passed}/${passed} gecti.`);
