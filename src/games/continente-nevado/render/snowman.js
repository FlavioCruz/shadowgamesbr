/** Modelo de boneco de neve; o nível de decoração comprado acrescenta peças. */
import { mat, mesh, B, SP, CY, CO } from './materials.js';

export function snowman(l) {
  const g = new THREE.Group(),
    w = l >= 9 ? mat.crys : l >= 7 ? mat.ice : mat.snow;
  g.add(
    mesh(SP(0.45), w, 0, 0.4, 0),
    mesh(SP(0.33), w, 0, 1, 0),
    mesh(SP(0.24), w, 0, 1.45, 0),
    mesh(SP(0.035, 6, 4), mat.black, -0.08, 1.5, 0.21),
    mesh(SP(0.035, 6, 4), mat.black, 0.08, 1.5, 0.21)
  );
  if (l >= 1) {
    const n = mesh(CO(0.05, 0.28, 8), mat.orange, 0, 1.44, 0.34);
    n.rotation.x = Math.PI / 2;
    g.add(n);
  }
  if (l >= 2) [0.88, 1.02, 1.16].forEach(y => g.add(mesh(SP(0.04, 6, 4), mat.black, 0, y, 0.32)));
  if (l >= 3) {
    const s = mesh(new THREE.TorusGeometry(0.22, 0.06, 6, 14), mat.red, 0, 1.25, 0);
    s.rotation.x = Math.PI / 2;
    g.add(s, mesh(B(0.1, 0.3, 0.06), mat.red, 0.12, 1.1, 0.22));
  }
  if (l >= 4)
    g.add(
      mesh(CY(0.3, 0.3, 0.04, 14), mat.black, 0, 1.66, 0),
      mesh(CY(0.18, 0.18, 0.32, 14), mat.black, 0, 1.84, 0),
      mesh(CY(0.185, 0.185, 0.07, 14), mat.red, 0, 1.72, 0)
    );
  if (l >= 5) {
    const b = mesh(CY(0.03, 0.03, 1.5, 6), mat.wood, 0.5, 0.9, 0);
    b.rotation.z = -0.3;
    g.add(b, mesh(CO(0.15, 0.35, 8), mat.yellow, 0.72, 0.18, 0));
  }
  if (l >= 6) {
    const k = new THREE.Group();
    k.add(mesh(SP(0.22), w, 0, 0.2, 0), mesh(SP(0.15), w, 0, 0.5, 0));
    k.position.set(-0.65, 0, 0.1);
    g.add(k);
  }
  if (l >= 8)
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      g.add(mesh(CO(0.05, 0.16, 5), mat.gold, Math.cos(a) * 0.16, 2.07, Math.sin(a) * 0.16));
    }
  for (const sd of [-1, 1]) {
    const arm = mesh(CY(0.02, 0.03, 0.7, 5), mat.wood, sd * 0.55, 1.15, 0);
    arm.rotation.z = -sd * 1.0;
    g.add(arm);
    const f = mesh(CY(0.012, 0.016, 0.2, 4), mat.wood, sd * 0.84, 1.36, 0);
    f.rotation.z = -sd * 0.3;
    g.add(f);
  }
  for (let k = -2; k <= 2; k++)
    g.add(mesh(SP(0.022, 5, 4), mat.black, k * 0.045, 1.38 + k * k * 0.006, 0.22));
  return g;
}
