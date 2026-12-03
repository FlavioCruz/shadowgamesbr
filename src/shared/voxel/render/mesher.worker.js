/* Worker que monta as malhas dos pedaços do mundo fora da linha principal (o jogo não engasga). */
import { meshChunk } from './mesher.js';

self.onmessage = e => {
  const { id, ci, version, vox } = e.data;
  const out = meshChunk(new Uint8Array(vox));
  const transfer = [vox];
  for (const part of [out.solid, out.water]) if (part) transfer.push(part.pos.buffer, part.nor.buffer, part.col.buffer, part.mat.buffer, part.idx.buffer);
  self.postMessage({ id, ci, version, solid: out.solid, water: out.water, vox }, transfer);
};
