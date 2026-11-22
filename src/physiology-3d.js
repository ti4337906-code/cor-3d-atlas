import * as THREE from 'three';

/**
 * 3D Cardiac Conduction System (SA -> Internodal -> AV -> His -> RBB/LBB -> Purkinje)
 * + 3D Hemodynamic Blood Flow (Blue Deoxygenated & Red Oxygenated animated particles)
 * Automatically scaled in normalized heart space ([-0.42 .. +0.42] around origin).
 */

function makeTube(points, radius, colorHex, emissiveHex) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const geom = new THREE.TubeGeometry(curve, 28, radius, 8, false);
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: emissiveHex,
    emissiveIntensity: 0.75,
    roughness: 0.35,
    metalness: 0.05
  });
  return { mesh: new THREE.Mesh(geom, mat), curve };
}

function makeNode(pos, radius, colorHex, name) {
  const geom = new THREE.SphereGeometry(radius, 18, 18);
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.9,
    roughness: 0.25
  });
  const m = new THREE.Mesh(geom, mat);
  m.position.set(...pos);
  m.name = name;
  return m;
}

export function createConductionOverlay() {
  const group = new THREE.Group();
  group.name = 'ConductionSystem3D';
  group.visible = false;

  const gold = 0xfacc15;
  const amber = 0xf59e0b;

  // Anatomical positions in normalized heart coordinates (Right = -X, Left = +X, Sup = +Y, Ant = +Z)
  const saPos = [-0.15, 0.20, 0.02];
  const avPos = [-0.04, 0.04, -0.01];
  const hisPos = [-0.01, -0.01, 0.01];

  group.add(makeNode(saPos, 0.024, 0xfef08a, 'Nodus sinuatrialis (SA)'));
  group.add(makeNode(avPos, 0.020, 0xfde047, 'Nodus atrioventricularis (AV)'));

  const paths = [
    // Anterior, middle, posterior internodal tracts (SA -> AV)
    makeTube([saPos, [-0.12, 0.16, 0.08], [-0.07, 0.10, 0.05], avPos], 0.0055, gold, amber),
    makeTube([saPos, [-0.14, 0.12, -0.04], [-0.09, 0.07, -0.04], avPos], 0.005, gold, amber),
    // Bachmann's bundle (to Left Atrium)
    makeTube([saPos, [-0.02, 0.19, 0.06], [0.11, 0.16, 0.04]], 0.005, gold, amber),
    // Bundle of His
    makeTube([avPos, hisPos], 0.008, gold, amber),
    // Right Bundle Branch (Crus dextrum -> Moderator band -> RV Purkinje)
    makeTube([hisPos, [-0.04, -0.10, 0.04], [-0.09, -0.20, 0.07], [-0.17, -0.17, 0.08], [-0.19, -0.08, 0.06]], 0.006, gold, amber),
    // Left Bundle Branch -> Anterior & Posterior Fascicles -> LV Purkinje
    makeTube([hisPos, [0.04, -0.08, 0.03], [0.11, -0.18, 0.07], [0.19, -0.15, 0.06], [0.22, -0.04, 0.04]], 0.0065, gold, amber),
    makeTube([hisPos, [0.05, -0.10, -0.03], [0.13, -0.22, -0.04], [0.20, -0.14, -0.05], [0.21, -0.03, -0.04]], 0.006, gold, amber)
  ];

  paths.forEach(p => group.add(p.mesh));

  // Animated electrical impulse sparks traveling along the conduction pathways
  const sparkGeom = new THREE.SphereGeometry(0.014, 12, 12);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const sparks = paths.map((p, idx) => {
    const s = new THREE.Mesh(sparkGeom, sparkMat);
    group.add(s);
    return { mesh: s, curve: p.curve, phaseOffset: idx < 3 ? 0 : (idx === 3 ? 0.35 : 0.5) };
  });

  function update(timeSec) {
    if (!group.visible) return;
    const cycle = (timeSec * 1.15) % 1.0; // ~69 bpm
    sparks.forEach(sp => {
      const t = (cycle - sp.phaseOffset + 1.0) % 1.0;
      const clamped = Math.min(1, t * 2.1);
      sp.curve.getPointAt(clamped, sp.mesh.position);
      sp.mesh.visible = t < 0.48;
    });
  }

  return { group, update };
}

export function createBloodFlowOverlay() {
  const group = new THREE.Group();
  group.name = 'BloodFlow3D';
  group.visible = false;

  // Deoxygenated Blue Path: VCS -> Right Atrium -> Tricuspid -> Right Ventricle -> Pulmonary Trunk
  const blueCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.14, 0.38, 0.01),
    new THREE.Vector3(-0.15, 0.16, 0.03),
    new THREE.Vector3(-0.12, -0.04, 0.06),
    new THREE.Vector3(-0.08, -0.18, 0.09),
    new THREE.Vector3(-0.02, 0.02, 0.11),
    new THREE.Vector3(0.03, 0.24, 0.06),
    new THREE.Vector3(0.14, 0.28, -0.02)
  ]);

  // Oxygenated Red Path: Pulmonary Veins -> Left Atrium -> Mitral -> Left Ventricle -> Aorta
  const redCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.22, 0.16, -0.10),
    new THREE.Vector3(0.10, 0.12, -0.05),
    new THREE.Vector3(0.11, -0.05, 0.01),
    new THREE.Vector3(0.10, -0.22, 0.04),
    new THREE.Vector3(0.03, -0.02, 0.02),
    new THREE.Vector3(0.01, 0.22, 0.01),
    new THREE.Vector3(-0.03, 0.36, -0.04)
  ]);

  const makeRibbon = (curve, col) => {
    const m = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 44, 0.008, 8, false),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35 })
    );
    group.add(m);
  };
  makeRibbon(blueCurve, 0x3b82f6);
  makeRibbon(redCurve, 0xef4444);

  const beadGeom = new THREE.SphereGeometry(0.016, 12, 12);
  const blueMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa });
  const redMat = new THREE.MeshBasicMaterial({ color: 0xf87171 });

  const beads = [];
  for (let i = 0; i < 10; i++) {
    const bm = new THREE.Mesh(beadGeom, blueMat);
    const rm = new THREE.Mesh(beadGeom, redMat);
    group.add(bm, rm);
    beads.push({ mesh: bm, curve: blueCurve, offset: i / 10 });
    beads.push({ mesh: rm, curve: redCurve, offset: i / 10 });
  }

  function update(timeSec) {
    if (!group.visible) return;
    const base = (timeSec * 0.42) % 1.0;
    beads.forEach(b => {
      const t = (base + b.offset) % 1.0;
      b.curve.getPointAt(t, b.mesh.position);
    });
  }

  return { group, update };
}
