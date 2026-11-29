/**
 * Origem flutuante: o mundo tem 1.000 km, mas a placa de vídeo só tem precisão boa perto de zero.
 * Tudo é desenhado relativo a esta origem, que acompanha o jogador em saltos de 1.024 m.
 */
export const origin = { x: 0, z: 0 };
export const place = (o, x, y, z) => o.position.set(x - origin.x, y, z - origin.z);
export function recenterOrigin(x, z, force = false) {
  if (force || Math.abs(x - origin.x) > 1536 || Math.abs(z - origin.z) > 1536) {
    origin.x = Math.round(x / 1024) * 1024;
    origin.z = Math.round(z / 1024) * 1024;
  }
}
