/**
 * Pure Cardiology Atlas State & Visual Engine (Node-testable, zero DOM dependency)
 */

export const COR_ATLAS_PALETTE = {
  artery: 0xdc2626,
  vein:   0x2563eb,
  valve:  0x93c5fd,
  vessel: 0xb91c1c,
  nerve:  0xeab308,
  heart:  0x9f2b2b
};

export const COR_PRESETS = {
  full_cor: {
    label: 'Tam Kalp & Koronerler',
    ghostMyocardium: false,
    colorMode: 'natural',
    layers: ['coronary_arteries', 'cardiac_veins', 'chambers_myocardium', 'valves_interior', 'great_vessels']
  },
  coronary_glass: {
    label: 'Şeffaf Miyokard + Koroner',
    ghostMyocardium: true,
    colorMode: 'atlas',
    layers: ['coronary_arteries', 'cardiac_veins', 'chambers_myocardium', 'great_vessels']
  },
  coronary_only: {
    label: 'Sadece Koroner Ağacı',
    ghostMyocardium: false,
    colorMode: 'atlas',
    layers: ['coronary_arteries', 'cardiac_veins']
  },
  valves_only: {
    label: 'Kapakçıklar & İç Yapılar',
    ghostMyocardium: true,
    colorMode: 'natural',
    layers: ['valves_interior', 'chambers_myocardium']
  }
};

export const MEDICAL_CUT_PRESETS = {
  four_chamber: { label: '4-Odacık (Coronalis)', axis: 'coronal', value: 0.02 },
  psax:         { label: 'Kısa Eksen (PSAX)',    axis: 'axial',   value: -0.02 },
  plax:         { label: 'Uzun Eksen (PLAX)',    axis: 'sagittal', value: 0.0 }
};

export function createCorState() {
  return {
    activeModuleId: null,
    layers: {},
    entities: new Map(),
    surfacePins: {},
    selectedId: null,
    isolateMode: false,
    ghostMyocardium: false,
    colorMode: 'natural',
    pinMode: 'coronaries', // 'selected' | 'coronaries'
    conductionEnabled: false,
    bloodFlowEnabled: false,
    heartbeatEnabled: false,
    activeOcclusionKeywords: null, // array of keywords when MI Simulator is active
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

  const enabled = [];
  for (const [lid, cfg] of Object.entries(state.layers)) {
    const on = preset.layers.includes(lid);
    cfg.visible = on;
    if (on) enabled.push(lid);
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
  const isSelected = ent.id === state.selectedId;
  const isOccluded = isEntityOccluded(state, ent);
  const visible = layerCfg.visible && !ent.hidden && (!state.isolateMode || isSelected);

  let opacity = layerCfg.opacity;
  if (state.ghostMyocardium && (ent.layerId === 'chambers_myocardium' || ent.subtype === 'heart') && !isSelected && !isOccluded) {
    opacity = Math.min(opacity, 0.16);
  }
  if (ent.faded) opacity = Math.min(opacity, 0.22);

  const transparent = opacity < 0.99;
  let colorHex = state.colorMode === 'atlas'
    ? (COR_ATLAS_PALETTE[ent.subtype] ?? COR_ATLAS_PALETTE.heart)
    : null;
  if (isOccluded) colorHex = 0xf97316; // Bright clinical warning orange for occluded coronary branch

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
    if (lcfg && !lcfg.visible) continue;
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
