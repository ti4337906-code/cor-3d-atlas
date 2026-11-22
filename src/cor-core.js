/**
 * Pure Cardiology Atlas State & Visual Engine (Node-testable, zero DOM dependency)
 * Cycle 1 Upgrade: Universal Subtype Dissection works across ALL heart modules
 * (including 89-part bp3d_89_cor, tuwien_heart, sculpted heart & Z-Anatomy 6-layer),
 * plus clickable branch resolution for hierarchical coronary navigation.
 */

export const COR_ATLAS_PALETTE = {
  artery: 0xdc2626,
  vein:   0x2563eb,
  valve:  0x93c5fd,
  vessel: 0xb91c1c,
  nerve:  0xeab308,
  heart:  0x9f2b2b
};

export const SUBTYPE_CATEGORIES = [
  { id: 'artery', name: 'Arteriae coronariae',   tr: 'Koroner Arterler (LMCA, LAD, LCX, RCA)', color: '#dc2626' },
  { id: 'vein',   name: 'Venae cardiacae',       tr: 'Kardiyak Venler & Sinus Coronarius',     color: '#2563eb' },
  { id: 'heart',  name: 'Myocardium & Odacıklar',tr: 'Atriyumlar, Ventriküller, Aurikulalar',  color: '#991b1b' },
  { id: 'valve',  name: 'Valvae & İç Yapılar',   tr: 'Kapakçıklar, Papiller Kaslar, Chordae',  color: '#e2d5c3' },
  { id: 'vessel', name: 'Vasa Magna',            tr: 'Aorta, Truncus Pulmonalis, Vv. Cavae',   color: '#b91c1c' },
  { id: 'nerve',  name: 'Plexus Cardiacus',      tr: 'Kardiyak Sinirler & Otonom Dallar',      color: '#eab308' }
];

export const COR_PRESETS = {
  full_cor: {
    label: 'Tam Kalp & Koronerler',
    ghostMyocardium: false,
    colorMode: 'natural',
    subtypes: ['artery', 'vein', 'heart', 'valve', 'vessel']
  },
  coronary_glass: {
    label: 'Şeffaf Miyokard + Koroner',
    ghostMyocardium: true,
    colorMode: 'atlas',
    subtypes: ['artery', 'vein', 'heart', 'vessel']
  },
  coronary_only: {
    label: 'Sadece Koroner Ağacı',
    ghostMyocardium: false,
    colorMode: 'atlas',
    subtypes: ['artery', 'vein']
  },
  valves_only: {
    label: 'Kapakçıklar & İç Yapılar',
    ghostMyocardium: true,
    colorMode: 'natural',
    subtypes: ['valve', 'heart']
  }
};

export const MEDICAL_CUT_PRESETS = {
  four_chamber: { label: '4-Odacık (Coronalis)', axis: 'coronal',  value: 0.02 },
  psax:         { label: 'Kısa Eksen (PSAX)',    axis: 'axial',    value: -0.02 },
  plax:         { label: 'Uzun Eksen (PLAX)',    axis: 'sagittal', value: 0.0 }
};

export function createCorState() {
  const subtypes = {};
  for (const c of SUBTYPE_CATEGORIES) {
    subtypes[c.id] = { visible: true, opacity: 1.0 };
  }
  return {
    activeModuleId: null,
    layers: {},
    subtypes,          // Universal per-anatomy-category visibility & opacity!
    entities: new Map(),
    surfacePins: {},
    selectedId: null,
    isolateMode: false,
    ghostMyocardium: false,
    colorMode: 'natural',
    pinMode: 'coronaries',
    conductionEnabled: false,
    bloodFlowEnabled: false,
    heartbeatEnabled: true, // Alive 70 bpm cardiac cycle synced with live ECG!
    ecgVisible: true,
    auscultationProfile: 'normal',
    activeOcclusionKeywords: null,
    activeOcclusionId: null,
    sliceEnabled: false,
    sliceAxis: 'coronal',
    sliceValue: 0
  };
}

export function clearAllEntities(state) {
  const count = state.entities.size;
  state.entities.clear();
  state.selectedId = null;
  state.isolateMode = false;
  state.activeOcclusionKeywords = null;
  state.activeOcclusionId = null;
  for (const c of SUBTYPE_CATEGORIES) {
    state.subtypes[c.id] = { visible: true, opacity: 1.0 };
  }
  return count;
}

export function inferCardiacSubtype(layerId, latin = '', name = '') {
  const t = `${latin} ${name}`.toLowerCase();
  if (layerId === 'cardiac_veins' || t.includes('vein') || t.includes('vena') || t.includes('sinus coronarius') || t.includes('great cardiac') || t.includes('middle cardiac') || t.includes('small cardiac')) {
    return 'vein';
  }
  if (layerId === 'coronary_arteries' || t.includes('coronar') || t.includes('interventricular') || t.includes('circumflex') || t.includes('diagonal') || t.includes('marginal') || t.includes('nodal') || t.includes('conus')) {
    return 'artery';
  }
  if (layerId === 'valves_interior' || t.includes('valv') || t.includes('cusp') || t.includes('chordae') || t.includes('mitral') || t.includes('tricuspid')) {
    return 'valve';
  }
  if (layerId === 'cardiac_nerves' || t.includes('nerv') || t.includes('plexus') || t.includes('vagus')) {
    return 'nerve';
  }
  if (layerId === 'great_vessels' || t.includes('aort') || t.includes('pulmonary') || t.includes('cava')) {
    return 'vessel';
  }
  return 'heart';
}

export function registerCardiacMesh(state, { layerId, meshName, latin, name, ta2, subtype, region, meshRef }) {
  const cleanLat = (latin || name || meshName || 'Structura').trim();
  const baseKey = cleanLat.replace(/(_\d+|\.\d{3})$/, '').trim().toLowerCase();
  const id = `${layerId}::${baseKey}`;
  const finalSub = subtype || inferCardiacSubtype(layerId, cleanLat, name);

  let ent = state.entities.get(id);
  if (!ent) {
    ent = {
      id,
      layerId,
      latin: cleanLat,
      name: (name || cleanLat).trim(),
      ta2: ta2 || '',
      subtype: finalSub,
      region: region || 'Cor',
      meshes: [],
      cachedCenter: null,
      hidden: false,
      faded: false
    };
    state.entities.set(id, ent);
  }
  if (meshRef) ent.meshes.push(meshRef);
  return ent;
}

export function applyCorPreset(state, presetKey) {
  const preset = COR_PRESETS[presetKey];
  if (!preset) return [];
  state.ghostMyocardium = !!preset.ghostMyocardium;
  state.colorMode = preset.colorMode;
  state.isolateMode = false;
  state.selectedId = null;
  state.activeOcclusionKeywords = null;
  state.activeOcclusionId = null;

  const enabled = [];
  for (const [sid, cfg] of Object.entries(state.subtypes)) {
    const on = preset.subtypes.includes(sid);
    cfg.visible = on;
    cfg.opacity = 1.0;
    if (on) enabled.push(sid);
  }
  for (const cfg of Object.values(state.layers)) {
    cfg.visible = true;
    cfg.opacity = 1.0;
  }
  for (const ent of state.entities.values()) {
    ent.hidden = false;
    ent.faded = false;
  }
  return enabled;
}

export function isEntityOccluded(state, ent) {
  if (!state.activeOcclusionKeywords || !state.activeOcclusionKeywords.length) return false;
  const hay = `${ent.latin} ${ent.name}`.toLowerCase();
  return state.activeOcclusionKeywords.some(kw => hay.includes(kw));
}

export function computeCardiacVisual(state, ent) {
  const layerCfg = state.layers[ent.layerId] || { visible: true, opacity: 1.0 };
  const subCfg = state.subtypes[ent.subtype] || { visible: true, opacity: 1.0 };
  const isSelected = ent.id === state.selectedId;
  const isOccluded = isEntityOccluded(state, ent);
  const visible = layerCfg.visible && subCfg.visible && !ent.hidden && (!state.isolateMode || isSelected);

  let opacity = Math.min(layerCfg.opacity, subCfg.opacity);
  if (state.ghostMyocardium && (ent.layerId === 'chambers_myocardium' || ent.subtype === 'heart') && !isSelected && !isOccluded) {
    opacity = Math.min(opacity, 0.16);
  }
  if (ent.faded) opacity = Math.min(opacity, 0.22);

  const transparent = opacity < 0.99;
  let colorHex = state.colorMode === 'atlas'
    ? (COR_ATLAS_PALETTE[ent.subtype] ?? COR_ATLAS_PALETTE.heart)
    : null;
  if (isOccluded) colorHex = 0xf97316;

  return {
    visible,
    opacity,
    transparent,
    depthWrite: !transparent,
    isSelected,
    isOccluded,
    colorHex
  };
}

export function toggleIsolate(state) {
  if (!state.selectedId) return false;
  state.isolateMode = !state.isolateMode;
  const ent = state.entities.get(state.selectedId);
  if (state.isolateMode && ent) {
    ent.hidden = false;
    ent.faded = false;
  }
  return state.isolateMode;
}

export function getActiveSurfacePins(state) {
  if (!state.isolateMode || !state.selectedId) return [];
  return state.surfacePins[state.selectedId] || [];
}

export function getAnatomicalInventory(state) {
  const counts = { artery: 0, vein: 0, valve: 0, vessel: 0, heart: 0, nerve: 0, coronaryNames: [] };
  for (const ent of state.entities.values()) {
    if (counts[ent.subtype] !== undefined) counts[ent.subtype]++;
    if (ent.subtype === 'artery' || ent.subtype === 'vein') counts.coronaryNames.push(ent.latin);
  }
  return counts;
}

export function findEntityByBranchName(state, branchText) {
  if (!branchText) return null;
  const tokens = branchText
    .toLowerCase()
    .replace(/[()/,]/g, ' ')
    .split(/\s+/)
    .filter(t => t.length >= 3 && !['ramus', 'rr.', 've', 'ile', 'dal'].includes(t));
  let best = null;
  let bestScore = 0;
  for (const ent of state.entities.values()) {
    const hay = `${ent.latin} ${ent.name}`.toLowerCase();
    let score = 0;
    for (const tk of tokens) {
      if (hay.includes(tk)) score++;
    }
    if (score > bestScore) {
      bestScore = score;
      best = ent;
    }
  }
  return bestScore > 0 ? best : null;
}

export function checkQuizAnswer(question, ent) {
  if (!question || !ent) return false;
  const hay = `${ent.latin} ${ent.name}`.toLowerCase();
  return question.matchKeywords.some(k => hay.includes(k));
}

export function searchCardiacAtlas(state, query, limit = 60) {
  const q = (query || '').trim().toLowerCase();
  const out = [];
  for (const ent of state.entities.values()) {
    const lcfg = state.layers[ent.layerId];
    const scfg = state.subtypes[ent.subtype];
    if ((lcfg && !lcfg.visible) || (scfg && !scfg.visible)) continue;
    if (!q || ent.latin.toLowerCase().includes(q) || ent.name.toLowerCase().includes(q) || (ent.ta2 && ent.ta2.includes(q))) {
      out.push(ent);
    }
  }
  out.sort((a, b) => {
    const aCor = a.subtype === 'artery' || a.subtype === 'vein' ? 0 : 1;
    const bCor = b.subtype === 'artery' || b.subtype === 'vein' ? 0 : 1;
    if (aCor !== bCor) return aCor - bCor;
    return a.latin.localeCompare(b.latin);
  });
  return out.slice(0, limit);
}

export function computeSafeFocusPose(camPos, targetPos, boxCenter, boxDiag) {
  let dx = camPos.x - targetPos.x;
  let dy = camPos.y - targetPos.y;
  let dz = camPos.z - targetPos.z;
  let len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) { dx = 0; dy = 0.08; dz = 1; len = Math.hypot(dx, dy, dz); }
  const dist = Math.max(0.14, Math.min(2.2, (boxDiag || 0.25) * 1.85));
  return {
    target: { x: boxCenter.x, y: boxCenter.y, z: boxCenter.z },
    position: {
      x: boxCenter.x + (dx / len) * dist,
      y: boxCenter.y + (dy / len) * dist,
      z: boxCenter.z + (dz / len) * dist
    }
  };
}

export function computeClipPlaneConfig(enabled, axis, value) {
  if (!enabled) return { normal: [0, -1, 0], constant: 100 };
  if (axis === 'axial') return { normal: [0, -1, 0], constant: value };
  if (axis === 'sagittal') return { normal: [-1, 0, 0], constant: value };
  return { normal: [0, 0, -1], constant: value };
}
