// Style dessin anime : lumiere en aplats, contours a l'encre. Bien plus leger que les materiaux realistes.
import * as THREE from 'three';
export const CEL = { on: true };
const ramp = (() => { const a = new Uint8Array([118, 118, 205, 255, 255, 255].flatMap(v => [v, v, v, 255])), t = new THREE.DataTexture(a, 6, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; })();
// jumeau « dessine » d'un materiau
export function toon(m) {
  if (m.userData.twin) return m.userData.twin; if (!(m.isMeshStandardMaterial || m.isMeshLambertMaterial) || m.userData.keep) return m;
  const o = { color: m.color, map: m.map, vertexColors: m.vertexColors, side: m.side, transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite, polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, gradientMap: ramp }; if (m.emissive && m.emissive.getHex()) { o.emissive = m.emissive; o.emissiveMap = m.emissiveMap; o.emissiveIntensity = m.emissiveIntensity; }
  const t = new THREE.MeshToonMaterial(o); t.color = m.color; if (m.userData.u) { t.onBeforeCompile = m.onBeforeCompile; const k = m.customProgramCacheKey(); t.customProgramCacheKey = () => k + 'cel'; } t.userData = { u: m.userData.u, real: m }; m.userData.twin = t; return t;
}
export const skin = m => CEL.on ? toon(m) : m;
// remplace tous les materiaux d'une scene, aller et retour
export function restyle(root) { root.traverse(o => { if (!o.isMesh || !o.material) return; const f = m => CEL.on ? toon(m) : m.userData.real || m; o.material = Array.isArray(o.material) ? o.material.map(f) : f(o.material); }); }
// contour : la meme forme, un peu gonflee, vue par l'arriere
const inks = {}; export function ink(w = .011, col = '#1a1630') { return inks[w + col] ||= (() => { const m = new THREE.MeshBasicMaterial({ color: col, side: THREE.BackSide, fog: true }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position+normalize(normal)*${w.toFixed(4)};`).replace('#include <project_vertex>', `#include <project_vertex>\ngl_Position.z+=.00002*gl_Position.w;`); }; m.customProgramCacheKey = () => 'ink' + w; return m; })(); }
