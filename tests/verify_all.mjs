import assert from 'node:assert/strict';
import { sampleECGVoltage, AUSCULTATION_PROFILES } from '../src/ecg-auscultation.js';
import { SUBTYPE_CATEGORIES, findEntityByBranchName } from '../src/cor-core.js';
import {
  COR_ATLAS_PALETTE,
  COR_PRESETS,
  MEDICAL_CUT_PRESETS,
  createCorState,
  clearAllEntities,
  registerCardiacMesh,
  applyCorPreset,
  computeCardiacVisual,
  toggleIsolate,
  getActiveSurfacePins,
  getAnatomicalInventory,
  checkQuizAnswer,
  searchCardiacAtlas,
  computeSafeFocusPose,
  computeClipPlaneConfig
} from '../src/cor-core.js';
import { findCardiologyInfo, MI_SCENARIOS, GUIDED_TOURS, QUIZ_QUESTIONS } from '../src/cardiology-db.js';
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

// 2. MI Occlusion Simulator Highlighting (3x)
for (let r = 1; r <= 3; r++) {
  runTest(`Koroner MI Tikaniklik Vurgusu (Tur ${r}/3)`, () => {
    const st = makeHeartFixture();
    const ladSc = MI_SCENARIOS.find(s => s.id === 'lad');
    st.activeOcclusionKeywords = ladSc.arteryKeywords;
    const lad = [...st.entities.values()].find(e => e.latin.includes('LAD'));
    const rca = [...st.entities.values()].find(e => e.latin.includes('RCA'));
    assert.equal(computeCardiacVisual(st, lad).isOccluded, true);
    assert.equal(computeCardiacVisual(st, lad).colorHex, 0xf97316);
    assert.equal(computeCardiacVisual(st, rca).isOccluded, false);
  });
}

// 3. Full Hierarchical Cardiology Dictionary (Origin, Course, Branches, ECG — 3x)
[
  ['Ramus interventricularis anterior', 'V1–V4', 'LAD'],
  ['Ramus circumflexus', 'I, aVL, V5–V6', 'LCX'],
  ['Arteria coronaria dextra', 'II, III, aVF', 'RCA']
].forEach(([lat, ecg, tag], idx) => {
  runTest(`Hiyerarsik Koroner Sozluk (${idx + 1}/3: ${tag})`, () => {
    const info = findCardiologyInfo(lat, '');
    assert.ok(info && info.ecg.includes(ecg) && info.origin && info.course && info.branches.length >= 1);
  });
});

// 4. 3D Quiz Answer Verification (3x)
for (let r = 1; r <= 3; r++) {
  runTest(`3D Pratik Quiz Dogrulama (Tur ${r}/3)`, () => {
    const st = makeHeartFixture();
    const qLad = QUIZ_QUESTIONS.find(q => q.id === 'q_lad');
    const lad = [...st.entities.values()].find(e => e.latin.includes('LAD'));
    const cs = [...st.entities.values()].find(e => e.latin.includes('Sinus coronarius'));
    assert.equal(checkQuizAnswer(qLad, lad), true);
    assert.equal(checkQuizAnswer(qLad, cs), false);
    assert.equal(GUIDED_TOURS.length, 6);
  });
}

// 5. Anatomical Completeness Inventory (3x)
for (let r = 1; r <= 3; r++) {
  runTest(`Anatomik Envanter Sayaci (Tur ${r}/3)`, () => {
    const st = makeHeartFixture();
    const inv = getAnatomicalInventory(st);
    assert.equal(inv.artery, 2);
    assert.equal(inv.vein, 1);
    assert.equal(inv.valve, 1);
    assert.equal(inv.heart, 1);
  });
}

// 6. Surface-Snapped Cardiac Pins ONLY on Isolate (3x)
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

// 7. Coronary-First TA2 Search (3x)
['LAD', 'Sinus', 'Valva'].forEach((q, idx) => {
  runTest(`Koroner Oncelikli TA2 Arama (${idx + 1}/3: ${q})`, () => {
    const st = makeHeartFixture();
    assert.ok(searchCardiacAtlas(st, q).length >= 1);
  });
});

// 8. GPU Module Clear / Dispose State (3x)
for (let r = 1; r <= 3; r++) {
  runTest(`GPU Modul Temizleme (Tur ${r}/3)`, () => {
    const st = makeHeartFixture();
    assert.equal(clearAllEntities(st), 5);
    assert.equal(st.entities.size, 0);
  });
}

// 9. All 4 Cardiology Presets
Object.keys(COR_PRESETS).forEach((k, idx) => {
  runTest(`Kardiyoloji On Ayari (${idx + 1}/4: ${COR_PRESETS[k].label})`, () => {
    const st = makeHeartFixture();
    assert.ok(applyCorPreset(st, k).length >= 2);
  });
});

// 10. Medical Cut Planes & Safe Camera Focus (3x)
Object.values(MEDICAL_CUT_PRESETS).forEach((cfg, idx) => {
  runTest(`Tibbi Kesit & Kamera (${idx + 1}/3: ${cfg.label})`, () => {
    assert.equal(computeClipPlaneConfig(true, cfg.axis, cfg.value).constant, cfg.value);
    const pose = computeSafeFocusPose({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 0.2);
    const d = Math.hypot(pose.position.x - pose.target.x, pose.position.y - pose.target.y, pose.position.z - pose.target.z);
    assert.ok(d >= 0.14 && d <= 2.2);
  });
});

// 11. Live Benchmark Report Formatter (3x)
for (let r = 1; r <= 3; r++) {
  runTest(`Canli Benchmark Raporu (Tur ${r}/3)`, () => {
    const txt = formatCorBenchmarkReport(
      [{ name: 'Koroner Arter & Ven Envanteri', status: 'PASS', detail: '18 Arter, 6 Ven' }],
      { avgFps: 59, minFps: 48, drawCalls: 42, triangles: 185000, geometries: 89 }
    );
    assert.ok(txt.includes('COR 3D v2') && txt.includes('Ort 59 FPS') && txt.includes('1 PASS'));
  });
}



// 12. Real-Time ECG STEMI vs Normal vs Depression Waveform (3x)
for (let r = 1; r <= 3; r++) {
  runTest(`Canli EKG Dalga Formu — Normal / STEMI / ST Depresyon (Tur ${r}/3)`, () => {
    const rPeak = sampleECGVoltage(0.26, 'normal');
    const stNorm = sampleECGVoltage(0.38, 'normal');
    const stStemi = sampleECGVoltage(0.38, 'stemi');
    const stDepr = sampleECGVoltage(0.38, 'depression');
    assert.ok(rPeak > 0.7, 'R peak should be prominent');
    assert.ok(stStemi > stNorm + 0.25, 'STEMI must elevate ST segment');
    assert.ok(stDepr < stNorm - 0.15, 'LMCA depression must depress ST segment');
    assert.ok(Object.keys(AUSCULTATION_PROFILES).length >= 4);
  });
}

// 13. Universal Subtype Dissection across standalone 89-part modules (3x)
for (let r = 1; r <= 3; r++) {
  runTest(`Evrensel Alt-Katman Soyma (Tur ${r}/3)`, () => {
    const st = makeHeartFixture();
    assert.equal(SUBTYPE_CATEGORIES.length, 6);
    const lad = [...st.entities.values()].find(e => e.latin.includes('LAD'));
    assert.equal(computeCardiacVisual(st, lad).visible, true);
    st.subtypes.artery.visible = false;
    assert.equal(computeCardiacVisual(st, lad).visible, false);
    st.subtypes.artery.visible = true;
    st.subtypes.artery.opacity = 0.5;
    assert.equal(computeCardiacVisual(st, lad).transparent, true);
  });
}

// 14. Clickable Coronary Branch Chip Resolver (3x)
[
  ['Ramus interventricularis anterior (LAD)', 'LAD'],
  ['Arteria coronaria dextra (RCA)', 'RCA'],
  ['Sinus coronarius', 'Sinus']
].forEach(([branchLabel, expected], idx) => {
  runTest(`Tiklanabilir Koroner Dal Cozumleyici (${idx + 1}/3: ${expected})`, () => {
    const st = makeHeartFixture();
    const match = findEntityByBranchName(st, branchLabel);
    assert.ok(match && match.latin.includes(expected));
  });
});

console.log(`\nTUM COR 3D v3 TESTLERI BASARILI: ${passed}/${passed} gecti.`);
