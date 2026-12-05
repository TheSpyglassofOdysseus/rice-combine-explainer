import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
const { buildCombine } = require('../src/combine.js');
globalThis.FileReader = class {
  readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onload?.({ target: this }); this.onloadend?.({ target: this }); }); }
  readAsDataURL(b) { b.arrayBuffer().then(r => { this.result = `data:${b.type||'application/octet-stream'};base64,` + Buffer.from(r).toString('base64'); this.onload?.({ target: this }); this.onloadend?.({ target: this }); }); }
};
const c = buildCombine(THREE);
c.root.updateMatrixWorld(true);
let meshes = 0, tris = 0;
c.root.traverse(o => { if (o.isMesh) { meshes++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
const box = new THREE.Box3().setFromObject(c.root);
console.log('meshes', meshes, 'tris', Math.round(tris), 'size', box.getSize(new THREE.Vector3()).toArray().map(v => v.toFixed(2)), 'min', box.min.toArray().map(v=>v.toFixed(2)));
const ex = new GLTFExporter();
const glb = await ex.parseAsync(c.root, { binary: true, animations: c.clips });
fs.writeFileSync(process.argv[2] || 'dist/Rice_Combine_Harvester.glb', Buffer.from(glb));
console.log('wrote', (glb.byteLength / 1024).toFixed(0), 'KB');
