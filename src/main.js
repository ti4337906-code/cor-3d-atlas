import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { findCardiologyInfo, MI_SCENARIOS, GUIDED_TOURS, QUIZ_QUESTIONS } from './cardiology-db.js';
import { getCardiacBumpTexture, getCardiacPBRProfile } from './pbr-textures.js';
import { createConductionOverlay, createBloodFlowOverlay } from './physiology-3d.js';
import { runCorBenchmarkSuite } from './benchmark.js';
import {
  COR_PRESETS,
  MEDICAL_CUT_PRESETS,
  createCorState,
  clearAllEntities,
  registerCardiacMesh,
  applyCorPreset,
  computeCardiacVisual,
  toggleIsolate,
  getActiveSurfacePins,
  checkQuizAnswer,
  searchCardiacAtlas,
  computeSafeFocusPose,
  computeClipPlaneConfig
} from './cor-core.js';

const viewport = document.getElementById('viewport');
const singlePin = document.getElementById('singlePin');
const singlePinText = document.getElementById('singlePinText');
const selectionCard = document.getElementById('selectionCard');
const sheet = document.getElementById('sheet');
const sheetBody = document.getElementById('sheetBody');
const activeBanner = document.getElementById('activeBanner');

const pinsLayer = document.createElement('div');
pinsLayer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:14;overflow:hidden;';
document.body.appendChild(pinsLayer);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, viewport.clientWidth / viewport.clientHeight, 0.005, 100);
camera.position.set(0, 0.08, 1.35);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(viewport.clientWidth, viewport.clientHeight);
renderer.localClippingEnabled = true;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
viewport.appendChild(renderer.domElement);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 0.06;
controls.maxDistance = 6.0;

scene.add(new THREE.HemisphereLight(0xffffff, 0x262b36, 0.8));
const keyL = new THREE.DirectionalLight(0xfffaf2, 1.45);
keyL.position.set(2.5, 3.5, 3.5);
keyL.castShadow = true;
keyL.shadow.mapSize.set(1024, 1024);
scene.add(keyL);
const fillL = new THREE.DirectionalLight(0xdbeafe, 0.58);
fillL.position.set(-3.0, 1.5, 2.0);
scene.add(fillL);
const rimL = new THREE.DirectionalLight(0xf1f5f9, 0.72);
rimL.position.set(0, 2.5, -3.5);
scene.add(rimL);

const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 100);
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./draco/');
dracoLoader.setDecoderConfig({ type: 'js' });
const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

const heartAssembly = new THREE.Group();
scene.add(heartAssembly);
const modelRoot = new THREE.Group();
heartAssembly.add(modelRoot);

// 3D Conduction System & Hemodynamic Blood Flow Overlays
const conductionOverlay = createConductionOverlay();
const bloodFlowOverlay = createBloodFlowOverlay();
heartAssembly.add(conductionOverlay.group);
heartAssembly.add(bloodFlowOverlay.group);

const state = createCorState();
let manifest = null;
let activeTab = null;
const meshToEntity = new Map();
let heartBounds = { minY: -0.4, maxY: 0.4, center: new THREE.Vector3(), height: 0.85 };

// Guided Tour & Quiz runtime state
let activeTourIdx = -1;
let activeQuiz = null; // { idx, score, total }

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.add('hidden'), 2200);
}

function closeSheet() { activeTab = null; sheet.classList.add('hidden'); }
function openSheet(tab) {
  activeTab = tab;
  sheet.classList.remove('hidden');
  selectionCard.classList.add('hidden');
  document.querySelectorAll('.stab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  if (tab === 'layers') renderLayersTab();
  else if (tab === 'view') renderViewTab();
  else if (tab === 'learn') renderLearnTab();
  else if (tab === 'search') renderSearchTab();
  else if (tab === 'benchmark') renderBenchmarkTab();
}

document.getElementById('btnMenu').addEventListener('click', () => activeTab ? closeSheet() : openSheet('layers'));
document.getElementById('btnSearch').addEventListener('click', () => openSheet('search'));
document.getElementById('btnCloseSheet').addEventListener('click', closeSheet);
document.querySelectorAll('.stab').forEach(b => b.addEventListener('click', () => openSheet(b.dataset.tab)));

function closeBanner() {
  activeTourIdx = -1;
  activeQuiz = null;
  state.activeOcclusionKeywords = null;
  activeBanner.classList.add('hidden');
  refreshAllVisuals();
}
document.getElementById('btnCloseBanner').onclick = closeBanner;

function showBanner(title, text, buttons = []) {
  document.getElementById('bannerTitle').textContent = title;
  document.getElementById('bannerText').textContent = text;
  const act = document.getElementById('bannerActions');
  act.innerHTML = '';
  buttons.forEach(cfg => {
    const b = document.createElement('button');
    if (cfg.primary) b.className = 'primary';
    b.textContent = cfg.label;
    b.onclick = cfg.onClick;
    act.appendChild(b);
  });
  activeBanner.classList.remove('hidden');
}

function syncPhysiologyOverlays() {
  conductionOverlay.group.visible = state.conductionEnabled;
  bloodFlowOverlay.group.visible = state.bloodFlowEnabled;
}

function disposeActiveModuleGPU() {
  modelRoot.traverse(obj => {
    if (obj.isMesh) {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach(m => {
          if (m.map) m.map.dispose();
          if (m.normalMap) m.normalMap.dispose();
          if (m.roughnessMap) m.roughnessMap.dispose();
          if (m.aoMap) m.aoMap.dispose();
          m.dispose();
        });
      }
    }
  });
  while (modelRoot.children.length > 0) modelRoot.remove(modelRoot.children[0]);
  modelRoot.scale.set(1, 1, 1);
  modelRoot.position.set(0, 0, 0);
  meshToEntity.clear();
  clearAllEntities(state);
  clearSelection();
}

function loadLayerGLB(layer) {
  return new Promise(resolve => {
    gltfLoader.load(
      `./${layer.file}`,
      (gltf) => {
        const grp = gltf.scene;
        grp.traverse(obj => {
          if (!obj.isMesh) return;
          if (obj.geometry && !obj.geometry.attributes.normal) obj.geometry.computeVertexNormals();
          const ud = obj.userData || {};
          const ent = registerCardiacMesh(state, {
            layerId: layer.id,
            meshName: obj.name,
            latin: ud.anat_latin || ud.anat_name || obj.name,
            name: ud.anat_name || obj.name,
            ta2: ud.anat_ta2 || '',
            subtype: ud.anat_subtype || '',
            region: ud.anat_region || layer.name,
            meshRef: obj
          });

          const srcMat = obj.material;
          let natColor = new THREE.Color(layer.color || '#991b1b');
          if (srcMat && srcMat.color) natColor.copy(srcMat.color);
          const profile = getCardiacPBRProfile(ent.subtype);
          const hasNorm = !!(srcMat && srcMat.normalMap);

          // Realistic wet epicardium / arterial sheen via MeshPhysicalMaterial
          const mat = new THREE.MeshPhysicalMaterial({
            color: natColor.clone(),
            map: (srcMat && srcMat.map) || null,
            normalMap: hasNorm ? srcMat.normalMap : null,
            roughnessMap: (srcMat && srcMat.roughnessMap) || null,
            aoMap: (srcMat && srcMat.aoMap) || null,
            bumpMap: hasNorm ? null : getCardiacBumpTexture(ent.subtype),
            bumpScale: profile.bumpScale,
            roughness: profile.roughness,
            metalness: profile.metalness,
            clearcoat: ent.subtype === 'valve' ? 0.15 : 0.36,
            clearcoatRoughness: 0.32,
            envMapIntensity: 0.82,
            transparent: false,
            opacity: 1.0,
            depthWrite: true,
            depthTest: true,
            side: THREE.DoubleSide,
            clippingPlanes: [clipPlane]
          });
          mat.userData.naturalColor = natColor.clone();
          obj.material = mat;
          obj.castShadow = true;
          obj.receiveShadow = true;
          meshToEntity.set(obj, ent);
        });
        modelRoot.add(grp);
        resolve(true);
      },
      undefined,
      (err) => {
        console.error(err);
        toast(`${layer.name} yüklenemedi`);
        resolve(false);
      }
    );
  });
}

function normalizeAndFitHeart() {
  const box = new THREE.Box3().setFromObject(modelRoot);
  if (box.isEmpty()) return;
  const sz = box.getSize(new THREE.Vector3());
  const c = box.getCenter(new THREE.Vector3());
  const maxD = Math.max(sz.x, sz.y, sz.z) || 1;
  const sc = 0.85 / maxD;
  modelRoot.scale.setScalar(sc);
  modelRoot.position.set(-c.x * sc, -c.y * sc, -c.z * sc);

  const fbox = new THREE.Box3().setFromObject(modelRoot);
  const fsz = fbox.getSize(new THREE.Vector3());
  const fc = fbox.getCenter(new THREE.Vector3());
  heartBounds = { minY: fbox.min.y, maxY: fbox.max.y, center: fc, height: fsz.y || 0.85 };

  controls.target.copy(fc);
  camera.position.set(fc.x, fc.y + 0.05, fc.z + Math.max(fsz.x, fsz.y, fsz.z) * 1.55);
  controls.update();
}

async function switchModule(modId) {
  const mod = manifest.modules.find(m => m.id === modId);
  if (!mod) return;
  toast(`${mod.name} yükleniyor...`);
  disposeActiveModuleGPU();
  state.activeModuleId = mod.id;
  state.layers = {};
  state.ghostMyocardium = false;

  for (const l of mod.layers) {
    state.layers[l.id] = { visible: l.defaultVisible !== false, opacity: 1.0 };
    await loadLayerGLB(l);
  }
  normalizeAndFitHeart();
  refreshAllVisuals();
  toast(`${mod.name} hazır`);
}

function refreshAllVisuals() {
  for (const ent of state.entities.values()) {
    const vis = computeCardiacVisual(state, ent);
    for (const mesh of ent.meshes) {
      mesh.visible = vis.visible;
      const mat = mesh.material;
      if (vis.colorHex !== null) mat.color.setHex(vis.colorHex);
      else mat.color.copy(mat.userData.naturalColor);

      if (mat.transparent !== vis.transparent) {
        mat.transparent = vis.transparent;
        mat.needsUpdate = true;
      }
      mat.opacity = vis.opacity;
      mat.depthWrite = vis.depthWrite;
      if (vis.isOccluded) {
        mat.emissive.setHex(0xf97316);
        mat.emissiveIntensity = 0.65;
      } else if (vis.isSelected) {
        mat.emissive.setHex(0x38bdf8);
        mat.emissiveIntensity = 0.45;
      } else {
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 1.0;
      }
    }
  }
  syncPhysiologyOverlays();
}

function getEntityBox(ent) {
  const box = new THREE.Box3();
  for (const m of ent.meshes) box.expandByObject(m);
  return box;
}

function focusEntity(ent) {
  const box = getEntityBox(ent);
  if (box.isEmpty()) return;
  const pose = computeSafeFocusPose(camera.position, controls.target, box.getCenter(new THREE.Vector3()), box.getSize(new THREE.Vector3()).length());
  controls.target.set(pose.target.x, pose.target.y, pose.target.z);
  camera.position.set(pose.position.x, pose.position.y, pose.position.z);
  controls.update();
}

// Raycast Picking (handles both Study Selection and Live 3D Quiz!)
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let downXY = { x: 0, y: 0 };

renderer.domElement.addEventListener('pointerdown', e => { downXY = { x: e.clientX, y: e.clientY }; });
renderer.domElement.addEventListener('pointerup', e => {
  if (Math.hypot(e.clientX - downXY.x, e.clientY - downXY.y) > 8) return;
  if (activeTab) { closeSheet(); return; }

  const rect = renderer.domElement.getBoundingClientRect();
  ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);

  const visMeshes = [];
  for (const ent of state.entities.values()) {
    for (const m of ent.meshes) if (m.visible) visMeshes.push(m);
  }
  const hits = raycaster.intersectObjects(visMeshes, false);
  if (!hits.length) { if (!activeQuiz) clearSelection(); return; }
  const ent = meshToEntity.get(hits[0].object);
  if (!ent) return;

  if (activeQuiz) {
    handleQuizTap(ent);
  } else {
    selectEntity(ent, false);
  }
});

function selectEntity(ent, focus = true) {
  state.selectedId = ent.id;
  const info = findCardiologyInfo(ent.latin, ent.name);
  document.getElementById('selLatin').textContent = ent.latin;
  document.getElementById('selTr').textContent = info
    ? `${info.tr}${ent.ta2 ? ' • TA2: ' + ent.ta2 : ''}`
    : `${ent.ta2 ? 'TA2: ' + ent.ta2 + ' • ' : ''}${ent.region}`;

  const metaEl = document.getElementById('selClinMeta');
  if (info && (info.territory || info.ecg)) {
    metaEl.innerHTML = `
      <span class="clin-chip"><strong>Sulama:</strong> ${info.territory}</span>
      ${info.ecg && info.ecg !== '—' ? `<span class="clin-chip"><strong>EKG:</strong> ${info.ecg}</span>` : ''}
    `;
    metaEl.classList.remove('hidden');
  } else {
    metaEl.classList.add('hidden');
  }

  const detEl = document.getElementById('selDetails');
  if (info && (info.origin || info.course || info.branches)) {
    const brHtml = (info.branches || []).map(b => `<span class="branch-chip">${b}</span>`).join('');
    detEl.innerHTML = `
      ${info.origin ? `<div><strong>Köken:</strong> ${info.origin}</div>` : ''}
      ${info.course ? `<div><strong>Seyir:</strong> ${info.course}</div>` : ''}
      ${info.vein && info.vein !== '—' ? `<div><strong>Eşlik Eden Ven:</strong> ${info.vein}</div>` : ''}
      ${brHtml ? `<div><strong>Dallar / Yapılar:</strong><br/>${brHtml}</div>` : ''}
    `;
    detEl.classList.remove('hidden');
  } else {
    detEl.classList.add('hidden');
  }

  const noteEl = document.getElementById('selNote');
  if (info && info.note) {
    noteEl.textContent = info.note;
    noteEl.classList.remove('hidden');
  } else {
    noteEl.classList.add('hidden');
  }

  document.getElementById('btnActFade').classList.toggle('active', ent.faded);
  document.getElementById('btnActIsolate').classList.toggle('active', state.isolateMode);
  selectionCard.classList.remove('hidden');
  refreshAllVisuals();
  if (focus) focusEntity(ent);
}

function clearSelection() {
  state.selectedId = null;
  state.isolateMode = false;
  selectionCard.classList.add('hidden');
  singlePin.classList.add('hidden');
  refreshAllVisuals();
}

function updatePins() {
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;

  const selEnt = state.entities.get(state.selectedId);
  if (selEnt) {
    const box = getEntityBox(selEnt);
    if (!box.isEmpty()) {
      const p = box.getCenter(new THREE.Vector3()).project(camera);
      if (p.z <= 1) {
        singlePin.style.left = `${(p.x * 0.5 + 0.5) * w}px`;
        singlePin.style.top = `${(-p.y * 0.5 + 0.5) * h}px`;
        singlePinText.textContent = selEnt.latin;
        singlePin.classList.remove('hidden');
      } else {
        singlePin.classList.add('hidden');
      }
    }
  } else {
    singlePin.classList.add('hidden');
  }

  pinsLayer.innerHTML = '';
  if (activeQuiz) return; // Never spoil quiz answers with floating labels!

  // Group coronary pins (non-overlapping collision check) OR isolated surface pins
  const placed = [];
  const canPlace = (x, y) => {
    if (x < 40 || x > w - 40 || y < 65 || y > h - 90) return false;
    return !placed.some(([px, py]) => Math.abs(px - x) < 95 && Math.abs(py - y) < 24);
  };

  if (state.isolateMode) {
    const spins = getActiveSurfacePins(state);
    modelRoot.updateMatrixWorld(true);
    spins.forEach(pin => {
      const wp = new THREE.Vector3(...pin.pos).applyMatrix4(modelRoot.matrixWorld);
      const pr = wp.project(camera);
      if (pr.z > 1) return;
      const x = (pr.x * 0.5 + 0.5) * w;
      const y = (-pr.y * 0.5 + 0.5) * h;
      if (!canPlace(x, y)) return;
      placed.push([x, y]);
      const tag = document.createElement('div');
      tag.className = 'cor-pin';
      tag.style.left = `${x}px`;
      tag.style.top = `${y}px`;
      tag.textContent = pin.latin;
      pinsLayer.appendChild(tag);
    });
    return;
  }

  if (state.pinMode === 'coronaries') {
    for (const ent of state.entities.values()) {
      if (ent.id === state.selectedId) continue;
      if (ent.subtype !== 'artery' && ent.subtype !== 'vein') continue;
      if (!ent.meshes.some(m => m.visible)) continue;
      const box = getEntityBox(ent);
      if (box.isEmpty()) continue;
      const pr = box.getCenter(new THREE.Vector3()).project(camera);
      if (pr.z > 1) continue;
      const x = (pr.x * 0.5 + 0.5) * w;
      const y = (-pr.y * 0.5 + 0.5) * h;
      if (!canPlace(x, y)) continue;
      placed.push([x, y]);
      const tag = document.createElement('div');
      tag.className = `cor-pin ${ent.subtype === 'vein' ? 'vein' : ''}`;
      tag.style.left = `${x}px`;
      tag.style.top = `${y}px`;
      tag.textContent = ent.latin.length > 28 ? ent.latin.slice(0, 26) + '…' : ent.latin;
      pinsLayer.appendChild(tag);
      if (placed.length >= 10) break;
    }
  }
}

document.getElementById('btnClearSel').onclick = clearSelection;
document.getElementById('btnActFocus').onclick = () => { const e = state.entities.get(state.selectedId); if (e) focusEntity(e); };
document.getElementById('btnActFade').onclick = (ev) => {
  const e = state.entities.get(state.selectedId);
  if (!e) return;
  e.faded = !e.faded;
  ev.target.classList.toggle('active', e.faded);
  refreshAllVisuals();
};
document.getElementById('btnActHide').onclick = () => {
  const e = state.entities.get(state.selectedId);
  if (!e) return;
  e.hidden = true;
  toast(`${e.latin} gizlendi`);
  clearSelection();
};
document.getElementById('btnActIsolate').onclick = (ev) => {
  const e = state.entities.get(state.selectedId);
  if (!e) return;
  const iso = toggleIsolate(state);
  ev.target.classList.toggle('active', iso);
  document.getElementById('btnActFade').classList.toggle('active', e.faded);
  refreshAllVisuals();
  if (iso) focusEntity(e);
};

// --- GUIDED DISSECTION TOUR & 3D QUIZ ---
function startGuidedTour(idx) {
  activeQuiz = null;
  activeTourIdx = (idx + GUIDED_TOURS.length) % GUIDED_TOURS.length;
  const t = GUIDED_TOURS[activeTourIdx];
  state.ghostMyocardium = t.ghostMyocardium;
  state.colorMode = t.colorMode;
  state.conductionEnabled = t.conduction;
  state.bloodFlowEnabled = t.bloodFlow;
  state.pinMode = t.pinMode;
  state.activeOcclusionKeywords = null;
  clearSelection();
  camera.position.set(...t.camera);
  controls.target.copy(heartBounds.center);
  controls.update();
  refreshAllVisuals();
  closeSheet();

  showBanner(
    `Rehberli Diseksiyon (${t.step}): ${t.title}`,
    t.text,
    [
      { label: '← Önceki', onClick: () => startGuidedTour(activeTourIdx - 1) },
      { label: 'Sonraki →', primary: true, onClick: () => startGuidedTour(activeTourIdx + 1) }
    ]
  );
}

function startQuiz() {
  activeTourIdx = -1;
  activeQuiz = { idx: 0, score: 0, total: QUIZ_QUESTIONS.length };
  state.ghostMyocardium = true;
  state.colorMode = 'atlas';
  state.activeOcclusionKeywords = null;
  clearSelection();
  refreshAllVisuals();
  closeSheet();
  showCurrentQuizQuestion();
}

function showCurrentQuizQuestion() {
  if (!activeQuiz) return;
  if (activeQuiz.idx >= QUIZ_QUESTIONS.length) {
    showBanner(
      `3D Sınav Tamamlandı! Skor: ${activeQuiz.score} / ${activeQuiz.total}`,
      'Tebrikler! İstediğin zaman tekrar başlatıp koroner ve kalp yapılarını 3D üzerinde pekiştirebilirsin.',
      [{ label: 'Tekrar Çöz', primary: true, onClick: startQuiz }]
    );
    activeQuiz = null;
    return;
  }
  const q = QUIZ_QUESTIONS[activeQuiz.idx];
  showBanner(
    `3D Quiz (${activeQuiz.idx + 1}/${activeQuiz.total}) • Skor: ${activeQuiz.score}`,
    q.prompt,
    [{ label: 'Soruyu Geç →', onClick: () => { activeQuiz.idx++; showCurrentQuizQuestion(); } }]
  );
}

function handleQuizTap(ent) {
  const q = QUIZ_QUESTIONS[activeQuiz.idx];
  const ok = checkQuizAnswer(q, ent);
  if (ok) {
    activeQuiz.score++;
    toast('Doğru!');
    showBanner(
      `✓ Doğru! (${ent.latin})`,
      q.explain,
      [{ label: 'Sonraki Soru →', primary: true, onClick: () => { activeQuiz.idx++; showCurrentQuizQuestion(); } }]
    );
  } else {
    toast(`Seçilen: ${ent.latin} — Tekrar dene!`);
  }
}

function activateMIScenario(sc) {
  activeTourIdx = -1;
  activeQuiz = null;
  state.ghostMyocardium = true;
  state.colorMode = 'atlas';
  state.pinMode = 'coronaries';
  state.activeOcclusionKeywords = sc.arteryKeywords;
  clearSelection();
  refreshAllVisuals();
  closeSheet();
  showBanner(
    `MI Simülasyonu: ${sc.title}`,
    `Sulanan Duvar: ${sc.wall} • EKG: ${sc.ecg} • Komplikasyon: ${sc.complications}`,
    [{ label: 'Simülasyonu Kapat', primary: true, onClick: closeBanner }]
  );
}

// --- TABS ---
function renderLayersTab() {
  const activeMod = manifest.modules.find(m => m.id === state.activeModuleId);
  sheetBody.innerHTML = `
    <div class="section-label">Kalp Modülü Seç (GPU Tek Modül Yükler)</div>
    <div id="modList"></div>
    ${activeMod && activeMod.type === 'layered' ? `
      <div class="section-label">Hızlı Koroner & Diseksiyon Modları</div>
      <div id="presetGrid" class="grid-2"></div>
      <div class="section-label">Kalp Katmanları</div>
      <div id="layerList"></div>
    ` : ''}
  `;

  const modList = document.getElementById('modList');
  manifest.modules.forEach(m => {
    const isAct = m.id === state.activeModuleId;
    const totalMB = m.layers.reduce((a, l) => a + (l.sizeMB || 0), 0).toFixed(1);
    const row = document.createElement('div');
    row.className = `sys-row ${isAct ? 'active-mod' : ''}`;
    row.innerHTML = `
      <div class="sys-head" style="margin-bottom:0">
        <div>
          <div class="sys-name">${m.name}</div>
          <div class="sys-meta">${m.source} • ${totalMB} MB</div>
        </div>
        <button class="toggle-btn ${isAct ? 'on' : ''}">${isAct ? 'AKTİF' : 'YÜKLE'}</button>
      </div>
    `;
    row.querySelector('button').onclick = async () => {
      if (isAct) return;
      await switchModule(m.id);
      renderLayersTab();
    };
    modList.appendChild(row);
  });

  if (activeMod && activeMod.type === 'layered') {
    const pg = document.getElementById('presetGrid');
    Object.entries(COR_PRESETS).forEach(([k, p]) => {
      const b = document.createElement('button');
      b.className = 'tile-btn';
      b.textContent = p.label;
      b.onclick = () => { applyCorPreset(state, k); refreshAllVisuals(); renderLayersTab(); closeSheet(); };
      pg.appendChild(b);
    });

    const ll = document.getElementById('layerList');
    activeMod.layers.forEach(l => {
      const st = state.layers[l.id];
      const row = document.createElement('div');
      row.className = 'sys-row';
      row.innerHTML = `
        <div class="sys-head">
          <div class="sys-name">
            <span class="sys-dot" style="background:${l.color}"></span>
            <div><div>${l.name}</div><div class="sys-meta">${l.tr} • ${l.sizeMB || 0} MB</div></div>
          </div>
          <button class="toggle-btn ${st.visible ? 'on' : ''}">${st.visible ? 'AÇIK' : 'KAPALI'}</button>
        </div>
        <div class="slider-row">
          <span>Saydamlık</span>
          <input type="range" min="0.1" max="1" step="0.05" value="${st.opacity}" />
          <span>${Math.round(st.opacity * 100)}%</span>
        </div>
      `;
      row.querySelector('button').onclick = () => { st.visible = !st.visible; refreshAllVisuals(); renderLayersTab(); };
      const sl = row.querySelector('input');
      const sp = row.querySelectorAll('.slider-row span')[1];
      sl.oninput = (ev) => { st.opacity = parseFloat(ev.target.value); sp.textContent = `${Math.round(st.opacity * 100)}%`; refreshAllVisuals(); };
      ll.appendChild(row);
    });
  }
}

function applyClip() {
  const cfg = computeClipPlaneConfig(state.sliceEnabled, state.sliceAxis, state.sliceValue);
  clipPlane.normal.set(...cfg.normal);
  clipPlane.constant = cfg.constant;
}

function renderViewTab() {
  sheetBody.innerHTML = `
    <div class="section-label">Fizyoloji & 3D Katmanlar</div>
    <div class="grid-3">
      <button id="btnCond" class="tile-btn ${state.conductionEnabled ? 'active' : ''}">İletim (SA→AV)</button>
      <button id="btnFlow" class="tile-btn ${state.bloodFlowEnabled ? 'active' : ''}">Kan Akışı</button>
      <button id="btnBeat" class="tile-btn ${state.heartbeatEnabled ? 'active' : ''}">Kalp Atımı</button>
    </div>

    <div class="section-label">Renklendirme, Miyokard & Pinler</div>
    <div class="grid-2">
      <button id="mNat" class="tile-btn ${state.colorMode === 'natural' ? 'active' : ''}">Doğal (PBR)</button>
      <button id="mAtl" class="tile-btn ${state.colorMode === 'atlas' ? 'active' : ''}">Atlas (Arter/Ven)</button>
      <button id="btnGhost" class="tile-btn ${state.ghostMyocardium ? 'active' : ''}">Şeffaf Miyokard</button>
      <button id="btnCorPins" class="tile-btn ${state.pinMode === 'coronaries' ? 'active' : ''}">Koroner Pinleri</button>
    </div>

    <div class="section-label">Tıbbi Kesitler (Sectio Cordis)</div>
    <div class="grid-3" id="medCuts"></div>
    <div class="slider-row" style="margin-bottom:12px;">
      <input id="slSlice" type="range" min="-0.5" max="0.5" step="0.01" value="${state.sliceValue}" />
      <button id="btnSliceOn" class="toggle-btn ${state.sliceEnabled ? 'on' : ''}">${state.sliceEnabled ? 'AÇIK' : 'KAPALI'}</button>
    </div>

    <div class="section-label">Kardiyoloji Kamera Açıları</div>
    <div id="camGrid" class="grid-3"></div>
    <button id="btnReset" class="tile-btn" style="width:100%;margin-top:6px;">Tüm Diseksiyonu Sıfırla</button>
  `;

  document.getElementById('btnCond').onclick = () => {
    state.conductionEnabled = !state.conductionEnabled;
    if (state.conductionEnabled) state.ghostMyocardium = true;
    refreshAllVisuals(); renderViewTab();
  };
  document.getElementById('btnFlow').onclick = () => {
    state.bloodFlowEnabled = !state.bloodFlowEnabled;
    if (state.bloodFlowEnabled) state.ghostMyocardium = true;
    refreshAllVisuals(); renderViewTab();
  };
  document.getElementById('btnBeat').onclick = () => { state.heartbeatEnabled = !state.heartbeatEnabled; renderViewTab(); };
  document.getElementById('mNat').onclick = () => { state.colorMode = 'natural'; refreshAllVisuals(); renderViewTab(); };
  document.getElementById('mAtl').onclick = () => { state.colorMode = 'atlas'; refreshAllVisuals(); renderViewTab(); };
  document.getElementById('btnGhost').onclick = () => { state.ghostMyocardium = !state.ghostMyocardium; refreshAllVisuals(); renderViewTab(); };
  document.getElementById('btnCorPins').onclick = () => {
    state.pinMode = state.pinMode === 'coronaries' ? 'selected' : 'coronaries';
    renderViewTab();
  };

  const mc = document.getElementById('medCuts');
  Object.entries(MEDICAL_CUT_PRESETS).forEach(([, cfg]) => {
    const b = document.createElement('button');
    b.className = `tile-btn ${state.sliceEnabled && state.sliceAxis === cfg.axis ? 'active' : ''}`;
    b.textContent = cfg.label;
    b.onclick = () => { state.sliceAxis = cfg.axis; state.sliceValue = cfg.value; state.sliceEnabled = true; applyClip(); renderViewTab(); };
    mc.appendChild(b);
  });
  document.getElementById('slSlice').oninput = (e) => { state.sliceEnabled = true; state.sliceValue = parseFloat(e.target.value); applyClip(); };
  document.getElementById('btnSliceOn').onclick = () => { state.sliceEnabled = !state.sliceEnabled; applyClip(); renderViewTab(); };

  const c = heartBounds.center;
  const views = [
    ['Anterior (LAD)',    [c.x, c.y + 0.05, c.z + 1.3], [c.x, c.y, c.z]],
    ['Posterior (PDA)',   [c.x, c.y + 0.05, c.z - 1.3], [c.x, c.y, c.z]],
    ['Sinister (LCX)',    [c.x + 1.3, c.y + 0.05, c.z], [c.x, c.y, c.z]],
    ['Dexter (RCA)',      [c.x - 1.3, c.y + 0.05, c.z], [c.x, c.y, c.z]],
    ['Superior (Valvae)', [c.x, c.y + 1.3, c.z + 0.15], [c.x, c.y, c.z]],
    ['Apex',              [c.x + 0.4, c.y - 1.0, c.z + 0.7], [c.x, c.y, c.z]]
  ];
  const cg = document.getElementById('camGrid');
  views.forEach(([lbl, pos, tgt]) => {
    const b = document.createElement('button');
    b.className = 'tile-btn';
    b.textContent = lbl;
    b.onclick = () => { camera.position.set(...pos); controls.target.set(...tgt); controls.update(); closeSheet(); };
    cg.appendChild(b);
  });

  document.getElementById('btnReset').onclick = () => {
    for (const e of state.entities.values()) { e.hidden = false; e.faded = false; }
    state.ghostMyocardium = false;
    state.conductionEnabled = false;
    state.bloodFlowEnabled = false;
    state.heartbeatEnabled = false;
    state.sliceEnabled = false;
    closeBanner();
    applyClip();
    clearSelection();
    normalizeAndFitHeart();
    closeSheet();
    toast('Sıfırlandı');
  };
}

function renderLearnTab() {
  sheetBody.innerHTML = `
    <div class="section-label">Rehberli Diseksiyon & 3D Sınav</div>
    <div class="grid-2">
      <button id="btnStartTour" class="tile-btn active">6 Adımlı Kalp Turu</button>
      <button id="btnStartQuiz" class="tile-btn active">3D Pratik Quiz</button>
    </div>

    <div class="section-label">Koroner Tıkanıklık (MI) & EKG Simülatörü</div>
    <div id="miGrid" class="grid-2"></div>

    <div class="section-label">Ders Adımları (Doğrudan Git)</div>
    <div id="tourList"></div>
  `;

  document.getElementById('btnStartTour').onclick = () => startGuidedTour(0);
  document.getElementById('btnStartQuiz').onclick = startQuiz;

  const mg = document.getElementById('miGrid');
  MI_SCENARIOS.forEach(sc => {
    const b = document.createElement('button');
    b.className = 'tile-btn';
    b.innerHTML = `${sc.title}<br/><small style="color:#94a3b8;font-weight:500">${sc.ecg.split(' ')[0]}</small>`;
    b.onclick = () => activateMIScenario(sc);
    mg.appendChild(b);
  });

  const tl = document.getElementById('tourList');
  GUIDED_TOURS.forEach((t, idx) => {
    const b = document.createElement('button');
    b.className = 'item-btn';
    b.innerHTML = `<strong>${t.step} • ${t.title}</strong><small>${t.text.slice(0, 72)}…</small>`;
    b.onclick = () => startGuidedTour(idx);
    tl.appendChild(b);
  });
}

function renderSearchTab() {
  sheetBody.innerHTML = '<input id="sInput" class="search-box" type="search" placeholder="Koroner / TA2 ara (LAD, Circumflex, RCA, Mitral, Sinus)..." /><div id="sList"></div>';
  const input = document.getElementById('sInput');
  const list = document.getElementById('sList');
  const draw = () => {
    const ents = searchCardiacAtlas(state, input.value);
    list.innerHTML = '';
    if (!ents.length) {
      list.innerHTML = '<div class="sys-meta">Sonuç bulunamadı.</div>';
      return;
    }
    ents.forEach(ent => {
      const info = findCardiologyInfo(ent.latin, ent.name);
      const b = document.createElement('button');
      b.className = 'item-btn';
      b.innerHTML = `<strong>${ent.latin}</strong><small>${info ? info.tr : ent.name}</small>`;
      b.onclick = () => { closeSheet(); selectEntity(ent, true); };
      list.appendChild(b);
    });
  };
  input.oninput = draw;
  draw();
}

let lastBenchRes = null;
let lastBenchFps = null;
let lastBenchText = '';
let benchRunning = false;

function renderBenchmarkTab() {
  sheetBody.innerHTML = `
    <div class="section-label">Anatomi Envanteri & 360° FPS Benchmark</div>
    <div class="grid-2">
      <button id="btnRunBench" class="tile-btn active" ${benchRunning ? 'disabled' : ''}>${benchRunning ? 'Ölçülüyor...' : '▶ Test & FPS Başlat'}</button>
      <button id="btnCopyBench" class="tile-btn" ${lastBenchText ? '' : 'disabled'}>Raporu Kopyala</button>
    </div>
    <div class="bench-summary">${
      lastBenchFps
        ? `<strong>360° FPS:</strong> Ort ${lastBenchFps.avgFps} FPS (Min ${lastBenchFps.minFps})<br/><strong>GPU:</strong> ${lastBenchFps.drawCalls} draw call • ${lastBenchFps.triangles.toLocaleString('tr-TR')} üçgen • ${lastBenchFps.geometries} geometri`
        : 'Aktif kalp modelindeki koroner arter/ven/kapak envanterini, 3D iletim & kan akışını, MI simülatörünü ve 360° FPS değerini canlı ölçer.'
    }</div>
    <div id="benchList"></div>
  `;

  const list = document.getElementById('benchList');
  if (lastBenchRes) {
    lastBenchRes.forEach(r => {
      const row = document.createElement('div');
      row.className = 'bench-row';
      row.innerHTML = `<span class="bench-badge ${r.status}">${r.status}</span><div class="bench-text"><strong>${r.name}</strong><small>${r.detail}</small></div>`;
      list.appendChild(row);
    });
  }

  document.getElementById('btnRunBench').onclick = async () => {
    if (benchRunning || !manifest) return;
    benchRunning = true;
    lastBenchRes = [];
    lastBenchFps = null;
    lastBenchText = '';
    renderBenchmarkTab();
    try {
      const out = await runCorBenchmarkSuite({
        manifest, state, switchModule, refreshAllVisuals,
        selectEntity, clearSelection, getEntityBox, applyClip,
        conductionOverlay, bloodFlowOverlay,
        camera, controls, renderer, viewport,
        onProgress: (res, fps) => {
          lastBenchRes = res;
          if (fps) lastBenchFps = fps;
          if (activeTab === 'benchmark') renderBenchmarkTab();
        }
      });
      lastBenchRes = out.results;
      lastBenchFps = out.fpsMetrics;
      lastBenchText = out.reportText;
    } catch (e) {
      lastBenchRes = [...(lastBenchRes || []), { name: 'Hata', status: 'FAIL', detail: String(e) }];
    }
    benchRunning = false;
    if (activeTab === 'benchmark') renderBenchmarkTab();
    toast('Benchmark tamamlandı');
  };

  document.getElementById('btnCopyBench').onclick = async () => {
    if (!lastBenchText) return;
    try {
      await navigator.clipboard.writeText(lastBenchText);
      toast('Rapor panoya kopyalandı');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = lastBenchText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      toast('Rapor kopyalandı');
    }
  };
}

async function init() {
  try {
    const res = await fetch('./models/manifest.json');
    if (!res.ok) throw new Error('manifest.json yok');
    manifest = await res.json();
  } catch {
    toast('Kalp modelleri bulunamadı');
    return;
  }
  try {
    const pr = await fetch('./models/surface_pins.json');
    if (pr.ok) state.surfacePins = await pr.json();
  } catch { state.surfacePins = {}; }

  if (manifest.modules && manifest.modules.length) {
    await switchModule(manifest.modules[0].id);
  }
}

window.addEventListener('resize', () => {
  camera.aspect = viewport.clientWidth / viewport.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(viewport.clientWidth, viewport.clientHeight);
});

const clock = new THREE.Clock();
let frame = 0;
function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  // Optional 70 bpm physiological heartbeat pulse
  if (state.heartbeatEnabled) {
    const phase = (t * 1.16) % 1.0;
    const systole = phase < 0.25 ? Math.sin((phase / 0.25) * Math.PI) : 0;
    const s = 1.0 - systole * 0.035;
    heartAssembly.scale.set(s, 1.0 + systole * 0.015, s);
  } else if (heartAssembly.scale.x !== 1) {
    heartAssembly.scale.set(1, 1, 1);
  }

  conductionOverlay.update(t);
  bloodFlowOverlay.update(t);

  controls.update();
  renderer.render(scene, camera);
  if ((++frame % 2) === 0) updatePins();
}
animate();
init();
