import * as THREE from 'three';
import { portfolioData } from '../data/portfolio.js';

const COLORS = {
  projects: '#8A2E4B',
  education: '#E6A8B2',
  skills: '#2F6673',
  experience: '#F7EFE2',
  contact: '#C9B8C4',
};

// polígono con esquinas redondeadas, extruido en una sola pieza
function slab(points) {
  const pts = points.map((p) => new THREE.Vector2(...p));
  const shape = new THREE.Shape();
  pts.forEach((p, i) => {
    const toward = (q) => q.clone().sub(p).setLength(0.06).add(p);
    const a = toward(pts.at(i - 1));
    const b = toward(pts[(i + 1) % pts.length]);
    if (i) shape.lineTo(a.x, a.y);
    else shape.moveTo(a.x, a.y);
    shape.quadraticCurveTo(p.x, p.y, b.x, b.y);
  });
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.03, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2,
  });
}

function labelTexture(title) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 176;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 176);

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(8, 8, 496, 160, 36);
  ctx.fill();

  ctx.lineWidth = 6;
  ctx.strokeStyle = '#D5D1C9';
  ctx.stroke();

  ctx.fillStyle = '#293D43';
  ctx.font = '700 68px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 90, 444);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function createFoldersGroup() {
  const group = new THREE.Group();

  // Capas separadas en Z: tapa trasera < hoja < tapa frontal < etiqueta blanca
  const backGeo = slab([[-0.7, -0.5], [0.7, -0.5], [0.7, 0.42], [-0.04, 0.42], [-0.16, 0.56], [-0.7, 0.56]]);
  const frontGeo = slab([[-0.7, 0], [0.7, 0], [0.7, 0.78], [-0.7, 0.78]]);
  const sheetGeo = new THREE.PlaneGeometry(1.22, 0.84);
  const labelGeo = new THREE.PlaneGeometry(0.98, 0.336);

  const entries = Object.entries(portfolioData);
  group.userData.folders = entries.map(([key, data], index) => {
    const color = COLORS[key.toLowerCase()] ?? '#F7EFE2';
    const title = data.title ?? key;
    const folder = new THREE.Group();
    folder.userData = { id: key, index, color, title };

    const material = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.52 });

    const back = new THREE.Mesh(backGeo, material(new THREE.Color(color).multiplyScalar(0.84)));
    back.position.z = -0.07;

    const sheet = new THREE.Mesh(sheetGeo, material(color === '#F7EFE2' ? '#D5D1C9' : '#F4F1EA'));
    sheet.position.y = -0.02;

    const front = new THREE.Mesh(frontGeo, material(color));
    front.position.set(0, -0.5, 0.045);
    front.rotation.x = 0.08;

    // Placa blanca separada limpiamente en +Z para evitar z-fighting o recortes
    const label = new THREE.Mesh(
      labelGeo,
      new THREE.MeshBasicMaterial({
        map: labelTexture(title),
        alphaTest: 0.5,
        toneMapped: false,
      })
    );
    label.position.set(0, -0.1, 0.24);
    label.renderOrder = 1;

    folder.add(back, sheet, front, label);
    folder.scale.setScalar(0.85);
    folder.userData.baseAngle = (index / entries.length) * Math.PI * 2;
    group.add(folder);
    return folder;
  });

  return group;
}
