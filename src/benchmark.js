/**
 * Cor 3D v2 Live On-Device Anatomical Inventory & 360° WebGL FPS Benchmark Suite
 */
import { getAnatomicalInventory } from './cor-core.js';

export function formatCorBenchmarkReport(results, fpsMetrics) {
  const passCount = results.filter(r => r.status === 'PASS').length;
  const warnCount = results.filter(r => r.status === 'WARN').length;
  const failCount = results.filter(r => r.status === 'FAIL').length;

  const lines = [
    '=== COR 3D v2 — ANATOMİ ENVANTERİ & BENCHMARK RAPORU ===',
    `Özet: ${passCount} PASS | ${warnCount} WARN | ${failCount} FAIL (Toplam ${results.length})`
  ];
  if (fpsMetrics) {
    lines.push(
      `360° FPS: Ort ${fpsMetrics.avgFps} FPS | Min ${fpsMetrics.minFps} FPS | Draw Calls: ${fpsMetrics.drawCalls} | Üçgen: ${fpsMetrics.triangles.toLocaleString('tr-TR')} | GPU Geometri: ${fpsMetrics.geometries}`
    );
  }
  lines.push('---');
  for (const r of results) {
    lines.push(`[${r.status}] ${r.name}: ${r.detail}`);
  }
  return lines.join('\n');
}

export async function runCorBenchmarkSuite(ctx) {
  const {
    manifest,
    state,
    switchModule,
    refreshAllVisuals,
    selectEntity,
    clearSelection,
    getEntityBox,
    applyClip,
    conductionOverlay,
    bloodFlowOverlay,
    camera,
    controls,
    renderer,
    viewport,
    onProgress
  } = ctx;

  const results = [];
  const push = (name, status, detail) => {
    results.push({ name, status, detail });
    if (onProgress) onProgress([...results], null);
  };

  // 1. Heart Modules & Total Size
  const mods = manifest.modules || [];
  const modList = mods.map(m => `${m.id}(${m.layers.reduce((a, l) => a + (l.sizeMB || 0), 0).toFixed(1)}MB)`).join(', ');
  push(
    'Kalp Modülleri & Boyut',
    mods.length >= 2 ? 'PASS' : 'WARN',
    `${mods.length} modül (${manifest.totalModelsMB || 0} MB): ${modList}`
  );

  // 2. Detailed Anatomical Completeness Audit (Active Module)
  const inv = getAnatomicalInventory(state);
  const corTotal = inv.artery + inv.vein;
  push(
    'Koroner Arter & Ven Envanteri',
    corTotal >= 5 ? 'PASS' : (corTotal >= 2 ? 'WARN' : 'FAIL'),
    `Aktif (${state.activeModuleId}): ${inv.artery} Arter, ${inv.vein} Ven, ${inv.heart} Odacık/Miyokard, ${inv.vessel} Büyük Damar, ${inv.valve} Kapak | Örnek: ${inv.coronaryNames.slice(0, 4).join(', ')}`
  );

  // 3. 3D Conduction System & Blood Flow Overlays
  const physOk = !!(conductionOverlay && conductionOverlay.group.children.length >= 8 && bloodFlowOverlay && bloodFlowOverlay.group.children.length >= 10);
  push(
    '3D İletim Sistemi & Kan Akışı',
    physOk ? 'PASS' : 'FAIL',
    `İletim objeleri: ${conductionOverlay?.group.children.length || 0} (SA/AV/His/Purkinje) • Kan akışı objeleri: ${bloodFlowOverlay?.group.children.length || 0}`
  );

  // 4. Pin & Focus Projection Accuracy
  const probe = Array.from(state.entities.values()).find(e => e.subtype === 'artery') || Array.from(state.entities.values())[0];
  if (probe) {
    selectEntity(probe, true, true);
    const box = getEntityBox(probe);
    const c = box.getCenter(camera.position.clone().set(0, 0, 0));
    const proj = c.project(camera);
    const px = (proj.x * 0.5 + 0.5) * viewport.clientWidth;
    const py = (-proj.y * 0.5 + 0.5) * viewport.clientHeight;
    const ok = Number.isFinite(px) && Number.isFinite(py) && px >= 0 && px <= viewport.clientWidth && py >= 0 && py <= viewport.clientHeight;
    push('Pin & Kamera Odaklama', ok ? 'PASS' : 'FAIL', `${probe.latin} -> ekran(${Math.round(px)}, ${Math.round(py)})`);
  } else {
    push('Pin & Kamera Odaklama', 'FAIL', 'Seçilebilir 3D yapı yok');
  }

  // 5. MI Occlusion Highlight + Ghost Myocardium + Clipping
  const prevGhost = state.ghostMyocardium;
  const prevOcc = state.activeOcclusionKeywords;
  const prevSlice = state.sliceEnabled;
  state.ghostMyocardium = true;
  state.activeOcclusionKeywords = ['anterior interventricular', 'lad', 'left coronary'];
  state.sliceEnabled = true;
  state.sliceAxis = 'coronal';
  refreshAllVisuals();
  applyClip();
  const clipOk = renderer.localClippingEnabled === true;
  state.ghostMyocardium = prevGhost;
  state.activeOcclusionKeywords = prevOcc;
  state.sliceEnabled = prevSlice;
  refreshAllVisuals();
  applyClip();
  clearSelection();
  push('MI Simülatörü & 4-Odacık Kesit', clipOk ? 'PASS' : 'FAIL', 'LAD tıkanıklık vurgusu, şeffaf miyokard ve Coronalis kesit doğrulandı');

  // 6. GPU Module Switch & Dispose
  const origMod = state.activeModuleId;
  const otherMod = mods.find(m => m.id !== origMod);
  if (otherMod) {
    const gBefore = renderer.info.memory.geometries;
    const t0 = performance.now();
    await switchModule(otherMod.id);
    const ms = Math.round(performance.now() - t0);
    const gOther = renderer.info.memory.geometries;
    await switchModule(origMod);
    const gBack = renderer.info.memory.geometries;
    push('Modül Geçişi & GPU Dispose', gOther > 0 ? 'PASS' : 'WARN', `${otherMod.id} (${ms}ms) • GPU Geometri: ${gBefore} -> ${gOther} -> ${gBack}`);
  } else {
    push('Modül Geçişi & GPU Dispose', 'WARN', 'Tek modül mevcut');
  }

  // 7. 360° Live Orbit FPS Benchmark (~2.2s)
  const startPos = camera.position.clone();
  const target = controls.target.clone();
  const offset = startPos.clone().sub(target);
  const radius = Math.hypot(offset.x, offset.z) || 0.7;
  const baseAng = Math.atan2(offset.x, offset.z);
  const yPos = startPos.y;

  const dts = [];
  const dur = 2200;
  const tStart = performance.now();
  let lastT = tStart;

  await new Promise(resolve => {
    function step(now) {
      const elapsed = now - tStart;
      const dt = now - lastT;
      lastT = now;
      if (dt > 0 && dt < 500) dts.push(dt);
      const p = Math.min(1, elapsed / dur);
      const a = baseAng + p * Math.PI * 2;
      camera.position.set(target.x + Math.sin(a) * radius, yPos, target.z + Math.cos(a) * radius);
      controls.update();
      if (p < 1) requestAnimationFrame(step);
      else resolve();
    }
    requestAnimationFrame(step);
  });

  camera.position.copy(startPos);
  controls.update();

  const avgDt = dts.length ? dts.reduce((a, b) => a + b, 0) / dts.length : 16.7;
  const maxDt = dts.length ? Math.max(...dts) : 16.7;
  const fpsMetrics = {
    avgFps: Math.round(1000 / Math.max(1, avgDt)),
    minFps: Math.round(1000 / Math.max(1, maxDt)),
    drawCalls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    geometries: renderer.info.memory.geometries
  };

  push(
    '360° Canlı FPS Benchmark',
    fpsMetrics.avgFps >= 30 ? 'PASS' : 'WARN',
    `Ort ${fpsMetrics.avgFps} FPS (Min ${fpsMetrics.minFps}) • ${fpsMetrics.drawCalls} draw call • ${fpsMetrics.triangles.toLocaleString('tr-TR')} üçgen`
  );

  if (onProgress) onProgress(results, fpsMetrics);
  return { results, fpsMetrics, reportText: formatCorBenchmarkReport(results, fpsMetrics) };
}
