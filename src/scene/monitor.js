import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const PORTFOLIO_DATA = {
  window: 'AGUSTINA CIAPONI — PORTFOLIO V1.0',
  name: 'AGUSTINA CIAPONI GONZÁLEZ',
  role: 'Computer Engineering Student · UPF',
  focus: 'Software Development & Emerging Technologies',
  education: ['B.Sc. Computer Engineering', 'UPF (2024 – Present)', 'CAE [C1]'],
  skills: ['Python · C · C++ · Java · SQL', 'MATLAB · Linux · Git · DevOps'],
  projects: ['FreshAI', 'BlauEdge', 'Caixa Enginyers-RuralBank'],
  contact: 'agusciaponi@gmail.com  |  github.com/agusciaponi  |  linkedin.com/in/agustinaciaponi/'
};

function dataTex(data, S, repeat=7){
  const c=document.createElement('canvas'); c.width=c.height=S;
  c.getContext('2d').putImageData(new ImageData(data,S,S),0,0);
  const t=new THREE.CanvasTexture(c);
  t.colorSpace=THREE.NoColorSpace; t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.repeat.set(repeat,repeat); t.anisotropy=16;
  return t;
}
function surface(count, r0, r1, grain, lo, hi){
  const S=512, H=new Float32Array(S*S), N=new Uint8ClampedArray(S*S*4), R=N.slice();
  let seed=11; const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  for(let b=0;b<count;b++){
    const cx=rnd()*S|0, cy=rnd()*S|0, r=r0+rnd()*(r1-r0), amp=.45+rnd()*.55, q=Math.ceil(r);
    for(let y=-q;y<=q;y++) for(let x=-q;x<=q;x++){
      const v=amp*(1-(x*x+y*y)/(r*r)), i=((cy+y)&511)*S+((cx+x)&511);
      if(v>H[i]) H[i]=v;
    }
  }
  for(let i=0;i<H.length;i++) H[i]+=rnd()*grain;
  const at=(x,y)=>H[(y&511)*S+(x&511)];
  for(let y=0;y<S;y++) for(let x=0;x<S;x++){
    const gx=at(x+1,y-1)+2*at(x+1,y)+at(x+1,y+1)-at(x-1,y-1)-2*at(x-1,y)-at(x-1,y+1);
    const gy=at(x-1,y+1)+2*at(x,y+1)+at(x+1,y+1)-at(x-1,y-1)-2*at(x-1,y-1)-at(x+1,y-1);
    const nx=-gx*.6, ny=gy*.6, l=Math.hypot(nx,ny,1), i=(y*S+x)*4;
    N.set([(nx/l+1)*127.5,(ny/l+1)*127.5,(1/l+1)*127.5,255],i);
    const v=(lo+(hi-lo)*Math.min(1,at(x,y)))*255;
    R.set([v,v,v,255],i);
  }
  return {normalMap:dataTex(N,S), roughnessMap:dataTex(R,S)};
}
const gameboy=surface(2800,4,10,.16,.72,.92), abs=surface(3200,3,6,.14,.45,.58),
      satin=surface(3600,2.5,5,.12,.48,.58), pvc=surface(500,8,26,.05,.40,.54);
for(const t of Object.values(gameboy)) t.repeat.set(9,9);
pvc.roughnessMap.repeat.set(24,1);
const knurl=dataTex(new Uint8ClampedArray(64*64*4).map((_,i)=>i%4===3||(i/4)%64<32?255:0),64,1);
knurl.repeat.set(16,1);

const std=(color,roughness=.45,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const textured=(color,maps,n)=>new THREE.MeshStandardMaterial({color,metalness:0,roughness:1,...maps,
  normalScale:new THREE.Vector2(n,n)});
const porcelain=o=>new THREE.MeshPhysicalMaterial({color:'#CFA4AA',transparent:true,opacity:.88,metalness:0,
  clearcoat:0,sheen:0,side:THREE.FrontSide,depthWrite:false,...o});
const smooth=o=>porcelain({roughness:.78,normalMap:gameboy.normalMap,normalScale:new THREE.Vector2(.08,.08),...o});
const M = {
  cream:textured('#F4F1EA',abs,.18), wine:textured('#5C2438',satin,.1), wineHi:textured('#74324A',satin,.1),
  vent:Object.assign(textured('#F4F1EA',abs,.18),{polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),
  petrol:new THREE.MeshPhysicalMaterial({color:0x293D43,metalness:0,roughness:1,roughnessMap:pvc.roughnessMap,
    clearcoat:.25,clearcoatRoughness:.45}),
  pink:porcelain({...gameboy,roughness:1,normalScale:new THREE.Vector2(.88,.88)}),
  pinkBase:smooth(), chassis:smooth({depthWrite:true}),
  stone:std('#D5D1C9',.55), screw:std('#D5D1C9',.36,.72), dark:std('#1D1A1D',.6), seam:std('#6E585D',.8),
  thumb:new THREE.MeshStandardMaterial({color:'#D5D1C9',metalness:.78,roughness:.34,bumpMap:knurl,bumpScale:2}),
  tube:std('#323034',.3,.15), copper:std('#A65F3A',.42,.5), pcb:std('#3B6648',.6), metal:std('#C9CCD0',.28,.9),
  pin:std('#8496AD',.35,.7), red:std('#9E463E',.55), grey:std('#5E5A58',.55)
};

M.pink.onBeforeCompile=sh=>{
  sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`
    float rim=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.5);
    diffuseColor.a=mix(diffuseColor.a,0.95,rim);
    outgoingLight*=mix(vec3(1.0),vec3(0.77,0.64,0.67),rim);
    #include <opaque_fragment>`);
};

function boxUV(geo){
  const g=geo.index?geo.toNonIndexed():geo, p=g.attributes.position, n=g.attributes.normal;
  const uv=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i+=3){
    const a=[0,0,0];
    for(let k=i;k<i+3;k++){ a[0]+=Math.abs(n.getX(k)); a[1]+=Math.abs(n.getY(k)); a[2]+=Math.abs(n.getZ(k)); }
    const m=a.indexOf(Math.max(...a));
    for(let k=i;k<i+3;k++){
      uv[k*2]=(m===0?p.getZ(k):p.getX(k))/4.2;
      uv[k*2+1]=(m===1?p.getZ(k):p.getY(k))/4.2;
    }
  }
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  return g;
}
function ringTube(w,h,cy,n,r){
  const pw=v=>Math.sign(v)*Math.abs(v)**(2/n);
  const pts=Array.from({length:96},(_,i)=>{ const a=i/96*Math.PI*2;
    return new THREE.Vector3(w*pw(Math.cos(a)),cy+h*pw(Math.sin(a)),0); });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts,true),192,r,10,true);
}
function add(parent, geo, mat, x=0, y=0, z=0){
  if(mat.normalMap) geo = boxUV(geo);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x,y,z);
  if(mat === M.pink || mat === M.pinkBase) m.renderOrder = 3;
  parent.add(m);
  return m;
}
const box = (w,h,d,r=.02) => new RoundedBoxGeometry(w,h,d,3,Math.min(r, w/2.05, h/2.05, d/2.05));
function disc(r, depth, seg=40){ return new THREE.CylinderGeometry(r,r,depth,seg).rotateX(Math.PI/2); }

function poly(pts, r, path=new THREE.Shape()){
  const v = pts.map(p => new THREE.Vector2(...p));
  v.forEach((p,i) => {
    const toward = q => q.clone().sub(p).setLength(r).add(p);
    const a = toward(v.at(i-1)), b = toward(v[(i+1)%v.length]);
    i ? path.lineTo(a.x,a.y) : path.moveTo(a.x,a.y);
    path.quadraticCurveTo(p.x,p.y,b.x,b.y);
  });
  path.closePath();
  return path;
}
const rect = (w,h,r,cy=0,path) => poly([[-w/2,cy+h/2],[w/2,cy+h/2],[w/2,cy-h/2],[-w/2,cy-h/2]], r, path);
const extrude = (shape, depth, b) => new THREE.ExtrudeGeometry(shape, {
  depth:depth-2*b, bevelThickness:b, bevelSize:b, bevelOffset:-b, bevelSegments:6, curveSegments:20
}).translate(0,0,b);

function loft(sections, n=5, seg=96){
  const pos=[], idx=[], pow = v => Math.sign(v)*Math.abs(v)**(2/n);
  for(const [z,w,h,cy=0] of sections) for(let j=0;j<seg;j++){
    const a = j/seg*Math.PI*2;
    pos.push(w*pow(Math.cos(a)), cy+h*pow(Math.sin(a)), z);
  }
  for(let k=0;k<sections.length-1;k++) for(let j=0;j<seg;j++){
    const a=k*seg+j, c=k*seg+(j+1)%seg, b=a+seg, d=c+seg;
    idx.push(a,b,c, b,d,c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const tubeThrough = (pts, r, seg=80) => new THREE.TubeGeometry(
  new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p))), seg, r, 10);

function canvasTex(w,h,draw){
  const c = document.createElement('canvas');
  c.width=w; c.height=h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}
const flat = map => new THREE.MeshBasicMaterial({map, toneMapped:false, transparent:true});

function screenTexture(){
  return canvasTex(1280,960, g => {
    const D = PORTFOLIO_DATA, wine='#5C2438', ink='#293D43', cream='#F4F1EA';
    const text = (s,x,y,size,color=ink,weight=500,max) => {
      g.fillStyle=color; g.font=`${weight} ${size}px "Helvetica Neue", Arial, sans-serif`;
      g.fillText(s,x,y,max);
    };
    const fill = (c,x,y,w,h) => { g.fillStyle=c; g.fillRect(x,y,w,h); };
    g.textBaseline='middle';
    fill(cream,0,0,1280,960);
    fill(wine,0,0,1280,86);
    text(D.window,92,45,31,cream,700);
    g.strokeStyle=cream; g.lineWidth=3;
    [1044,1104,1164].forEach((x,i) => {
      g.strokeRect(x,23,40,40);
      g.beginPath();
      if(i===0){ g.moveTo(x+10,52); g.lineTo(x+30,52); }
      if(i===1) g.rect(x+10,33,20,20);
      if(i===2){ g.moveTo(x+11,34); g.lineTo(x+29,52); g.moveTo(x+29,34); g.lineTo(x+11,52); }
      g.stroke();
    });
    g.textAlign='center';
    text(D.name,640,178,62,wine,800,1050);
    text(D.role,640,252,38,ink,700);
    text(D.focus,640,308,31);
    g.textAlign='left';
    fill('#D5D1C9',120,362,1040,3);
    fill('#D5D1C9',645,400,3,420);
    text('EDUCATION',120,422,34,wine,800);
    D.education.forEach((s,i) => text(s,120,480+i*48,31,ink,i?500:700,500));
    text('SKILLS',120,668,34,wine,800);
    D.skills.forEach((s,i) => text(s,120,728+i*52,31,ink,500,500));
    text('PROJECTS',700,422,34,wine,800);
    D.projects.forEach((s,i) => {
      fill(wine,702,516+i*100,14,14);
      text(s,740,523+i*100,38,ink,700,430);
    });
    fill(ink,0,866,1280,94);
    g.textAlign='center';
    text(D.contact,640,914,26,cream,500,1050);
  });
}

function iconTexture(kind){
  return canvasTex(128,128, g => {
    g.strokeStyle='#F4F1EA'; g.lineWidth=7; g.lineCap=g.lineJoin='round';
    g.beginPath();
    if(kind==='power'){ g.arc(64,68,30,-1.05,4.19); g.moveTo(64,26); g.lineTo(64,62); }
    if(kind==='speaker'){
      g.moveTo(30,52); g.lineTo(46,52); g.lineTo(66,34); g.lineTo(66,94); g.lineTo(46,76); g.lineTo(30,76); g.closePath();
      g.moveTo(80,48); g.quadraticCurveTo(95,64,80,80);
    }
    if(kind==='sun'){
      g.arc(64,64,17,0,7);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4, c=Math.cos(a), s=Math.sin(a);
        g.moveTo(64+c*29,64+s*29); g.lineTo(64+c*40,64+s*40);
      }
    }
    g.stroke();
  });
}

export function createMonitor(){
  const monitor = new THREE.Group(), root = new THREE.Group();
  const body = new THREE.Group(), stand = new THREE.Group(), cable = new THREE.Group();
  monitor.add(root);
  root.add(body, stand, cable);

  const frameShape = rect(3.95,3.75,.46);
  const opening = [[-1.76,1.62],[1.76,1.62],[1.76,-1.3],[1.02,-1.3],[.92,-1.72],[-.92,-1.72],[-1.02,-1.3],[-1.76,-1.3]];
  frameShape.holes.push(poly(opening,.2,new THREE.Path()));
  add(body, extrude(frameShape,.65,.06), M.cream, 0,0,.75);

  const inner = poly(opening,.2);
  inner.holes.push(rect(2.78,2.09,.12,.232,new THREE.Path()));
  add(body, extrude(inner,.2,.035), M.wine, 0,0,1.14).scale.set(1.035,1.035,1);
  add(body, new THREE.ShapeGeometry(rect(3,2.3,.14,.24)), M.dark, 0,0,1.18);

  const sg = new THREE.PlaneGeometry(2.9,2.175,28,20), p = sg.attributes.position;
  for(let i=0;i<p.count;i++){
    const u=p.getX(i)/1.45, v=p.getY(i)/1.0875;
    p.setZ(i, .09*(1-(u*u+v*v)/2));
  }
  const screenMesh = add(body, sg, new THREE.MeshBasicMaterial({map:screenTexture(), toneMapped:false}), 0,.24,1.23);

  add(body, new THREE.PlaneGeometry(1.8,.45), flat(canvasTex(1024,256, g => {
    g.textAlign='center'; g.textBaseline='middle';
    g.font='italic 900 108px "Arial Black", Arial, sans-serif';
    ['AGUSTINATRON','2000'].forEach((s,i) => {
      g.fillStyle='#2b0f19'; g.fillText(s,516,72+i*112,990);
      g.fillStyle='#F4F1EA'; g.fillText(s,512,67+i*112,990);
    });
  })), 0,-1.175,1.346);

  const buttons = ['power','speaker','sun'].map((kind,i) => {
    const b = new THREE.Group();
    b.name = kind;
    b.position.set((i-1)*.45,-1.545,1.35);
    body.add(b);
    add(b, new THREE.TorusGeometry(.178,.017,12,48), M.wineHi);
    add(b, new THREE.CircleGeometry(.16,40), M.dark, 0,0,-.004);
    add(b, new THREE.TorusGeometry(.145,.022,12,40), M.dark);
    add(b, disc(.125,.11), M.wine, 0,0,.03);
    add(b, new THREE.CircleGeometry(.1,32), flat(iconTexture(kind)), 0,0,.087);
    return b;
  });
  add(body, new THREE.TorusGeometry(.14,.028,12,40), M.stone, -1.45,-1.54,1.4);
  add(body, disc(.11,.08), M.wine, -1.45,-1.54,1.4);
  add(body, new THREE.CircleGeometry(.07,32), flat(iconTexture('power')), -1.45,-1.54,1.442);
  const led = add(body, new THREE.SphereGeometry(.033,16,12),
    new THREE.MeshBasicMaterial({color:'#6BE37C', toneMapped:false}), -1.18,-1.54,1.41);
  add(body, disc(.04,.04), M.stone, 1.25,-1.54,1.4);
  add(body, disc(.08,.05), M.stone, 1.49,-1.54,1.4);
  for(const [x,r] of [[-1.45,.183],[-1.18,.058],[1.25,.066],[1.49,.108]])
    add(body, new THREE.TorusGeometry(r,.014,10,48), M.stone, x,-1.54,1.402);

  const ao=(z,paths)=>{
    const m=flat(canvasTex(1024,1024,g=>{
      g.translate(512,512); g.scale(256,-256); g.strokeStyle='rgba(35,8,18,.075)';
      for(const w of [.13,.09,.055,.028]){ g.lineWidth=w; paths.forEach(p=>{ g.beginPath(); p(g); g.stroke(); }); }
    }));
    m.depthWrite=false;
    add(body,new THREE.PlaneGeometry(4,4),m,0,0,z);
  };
  const circle=(x,y,r)=>g=>g.arc(x,y,r,0,7);
  ao(1.404,[g=>{ [[-1.82,1.68],[1.82,1.68],[1.82,-1.36],[1.07,-1.36],[.98,-1.77],[-.98,-1.77],[-1.07,-1.36],[-1.82,-1.36]]
      .forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p)); g.closePath(); },
    circle(-1.45,-1.54,.2), circle(1.49,-1.54,.12)]);
  ao(1.343,[g=>g.rect(-1.49,-.89,2.98,2.26), ...[-.45,0,.45].map(x=>circle(x,-1.545,.2))]);

  const SHELL=[[.78,1.94,1.82,.02],[.55,1.93,1.81,.02],[.2,1.86,1.77,.03],[-.6,1.74,1.49,.16],
    [-1,1.6,1.34,.11],[-1.2,1.45,1.17,-.03],[-1.6,1.41,1.12,-.06],[-2.3,1.36,1.06,-.1],
    [-2.45,1.3,1,-.12],[-2.5,1.17,.88,-.12],[-2.5,.001,.001,-.12]];
  add(body, loft(SHELL), M.pink).renderOrder = 2;
  add(body, ringTube(1.945,1.825,.02,5,.028), M.seam, 0,0,.765);
  for(const s of [-1,1]) for(const y of [-.8,.85])
    add(body, box(.07,.09,.34), M.cream, s*1.9,y,.56);

  const sect=z=>{
    let k=0; while(k<SHELL.length-3 && z<SHELL[k+1][0]) k++;
    const a=SHELL[k], b=SHELL[k+1], t=THREE.MathUtils.clamp((z-a[0])/(b[0]-a[0]),0,1);
    return a.slice(1).map((v,i)=>v+(b[i+1]-v)*t);
  };
  const shellTop=(x,z)=>{
    const [w,h,cy]=sect(z);
    return cy+h*(1-Math.min(.99,Math.abs(x/w))**5)**.2;
  };
  const slab=(x0,x1,z0,z1,y0,y1,mat)=>{
    const g=new THREE.BoxGeometry(x1-x0,y1-y0,z1-z0,Math.ceil((x1-x0)*14),1,Math.ceil((z1-z0)*30))
      .translate((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++) p.setY(i,p.getY(i)+shellTop(p.getX(i),p.getZ(i)));
    g.computeVertexNormals();
    add(body,g,mat);
  };
  slab(-1.12,1.12,-.95,.25,.03,.038,M.dark);
  for(const [a,b] of [[-.98,-.86],[-.42,-.28],[.16,.28]]) slab(-1.15,1.15,a,b,.02,.1,M.vent);
  for(const [a,b] of [[-.86,-.42],[-.28,.16]]) for(let i=0;i<20;i++)
    slab(i?-1.007+(i-1)*.115:-1.15, i<19?-1.063+i*.115:1.15, a,b,.02,.1,M.vent);

  for(let i=0;i<23;i++) add(body, box(.035,.17,.025,.01), M.dark, -.88+i*.08,.6,-2.5);
  for(const x of [-1,1]) for(const y of [-.75,.4]){
    add(body, new THREE.TorusGeometry(.11,.035,12,40), M.pink, x,y,-2.53);
    add(body, disc(.095,.012), M.seam, x,y,-2.502);
    add(body, disc(.064,.03), M.screw, x,y,-2.516);
    for(const r of [0,Math.PI/2]) add(body, box(.08,.018,.008,.003), M.dark, x,y,-2.533).rotation.z=r+Math.PI/4;
  }

  const n0=body.children.length;
  add(body, loft([[1.15,1.55,1.18,.24],[.75,1.52,1.16,.22],[.2,1.3,1,.18],[-.25,.85,.75,.08],
    [-.6,.48,.46,0],[-.95,.27,.27,0]], 3.6), M.tube);
  add(body, disc(.25,.95), M.tube, 0,0,-1.3);
  add(body, new THREE.CylinderGeometry(.62,.38,.55,48,1,true).rotateX(Math.PI/2),
    new THREE.MeshStandardMaterial({color:'#A65F3A', roughness:.45, metalness:.45, side:THREE.DoubleSide}), 0,0,-.9);
  for(let i=0;i<9;i++)
    add(body, new THREE.TorusGeometry(.62-i*.028,.028,10,56), i%4===0?M.stone:M.copper, 0,0,-.63-i*.067);
  add(body, disc(.4,.1), M.cream, 0,0,-1.25);
  add(body, disc(.33,.18), M.grey, 0,0,-1.75);

  let seed = 7;
  const rnd = () => (seed = seed*16807 % 2147483647) / 2147483647;
  const board = (w,h,x,y,z,rx,n,top) => {
    const b = new THREE.Group();
    b.position.set(x,y,z); b.rotation.x = rx; body.add(b);
    add(b, box(w,h,.05), M.pcb);
    for(let i=0;i<n;i++){
      const px=(rnd()-.5)*(w-.2), py=(rnd()-.5)*(h-.2), s = top||i%2 ? 1 : -1;
      if(i%3===0) add(b, disc(.045+rnd()*.03,.12,16), i%2?M.metal:M.dark, px,py,s*.085);
      else add(b, box(.07+rnd()*.18,.05+rnd()*.11,.07), M.dark, px,py,s*.055);
    }
    for(let i=0;i<12;i++) add(b, box(.025,.06,.14,.005), M.metal, -w/2+.08,-h/2+.1+i*(h-.2)/11,0);
  };
  board(.92,1.5,-.56,-.12,-2.12,0,30);
  board(2.05,1.56,0,-.95,-.6,-Math.PI/2,36,true);

  [[M.red,[[-.56,.5,-2.08],[-.95,.66,-1.45],[-.75,.65,-.8],[-.3,.52,-.8]]],
   [M.grey,[[-.8,-.5,-2.08],[-1.1,0,-1.45],[-.95,.4,-.5],[-.8,.75,.3]]],
   [M.cream,[[.1,-.75,-1.7],[.9,-.6,-1.5],[1,.25,-.9],[.45,.42,-.85]]],
   [M.red,[[.5,-.82,-.2],[1.25,-.35,-.1],[1.15,.6,-.4],[.3,.62,-1]]]
  ].forEach(([mat,pts]) => add(body, tubeThrough(pts,.032), mat));

  body.updateMatrixWorld(true);
  for(const part of body.children.slice(n0)) part.traverse(o=>{
    if(!o.isMesh) return;
    const p=o.geometry.attributes.position, v=new THREE.Vector3(), inv=o.matrixWorld.clone().invert();
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
      if(v.z>.75) continue;
      v.z=Math.max(v.z,-2.43);
      const [w,h,cy]=sect(v.z), dy=v.y-cy;
      const k=(Math.abs(v.x/(w-.07))**5+Math.abs(dy/(h-.07))**5)**.2;
      if(k>1){ v.x/=k; v.y=cy+dy/k; }
      v.applyMatrix4(inv); p.setXYZ(i,v.x,v.y,v.z);
    }
  });
  for(const x of [-.88,.88]) for(const z of [-1.22,.02])
    add(body, new THREE.CylinderGeometry(.05,.065,.2,20), M.stone, x,-1.075,z);

  add(body, box(2.82,.55,3,.12), M.chassis, 0,-1.45,-.75).renderOrder = 1;
  add(body, box(.62,.26,.05,.08), M.metal, -.12,-1.45,-2.265);
  add(body, box(.4,.14,.05,.05), M.dark, -.12,-1.45,-2.285);
  for(const x of [-.38,.14]) add(body, disc(.04,.07), M.stone, x,-1.45,-2.28);
  add(body, box(.95,.36,.04,.03), M.stone, .77,-1.45,-2.255);
  add(body, new THREE.PlaneGeometry(.87,.29), flat(canvasTex(512,170,g=>{
    g.fillStyle='#F4F1EA'; g.fillRect(0,0,512,170);
    g.fillStyle='#293D43'; g.fillRect(24,22,230,14);
    [[58,464],[82,390],[106,430]].forEach(([y,w])=>g.fillRect(24,y,w,6));
    g.fillStyle='#5C2438'; g.fillRect(24,134,120,14); g.fillRect(392,134,96,14);
  })), .77,-1.45,-2.278).rotation.y=Math.PI;
  add(body, box(.28,.3,.08,.06), M.stone, -.9,-1.45,-2.27);

  add(stand, disc(.86,.2,64).rotateX(Math.PI/2), M.cream, 0,-1.81,0);
  add(stand, new THREE.CylinderGeometry(.66,.72,.32,64), M.pinkBase, 0,-2.05,0);
  add(stand, new THREE.TorusGeometry(.7,.045,12,64).rotateX(Math.PI/2), M.pinkBase, 0,-2.17,0);
  add(stand, loft([[.02,.001,.001],[0,1.32,1.12],[-.06,1.42,1.22],[-.16,1.4,1.2],[-.25,1.22,1.04],
    [-.36,.92,.8],[-.45,.76,.68],[-.47,.001,.001]],4), M.pinkBase, 0,-2.65,0).rotation.x = Math.PI/2;
  add(stand, ringTube(1.37,1.17,0,4,.04), M.pinkBase, 0,-2.655,0).rotation.x = Math.PI/2;
  add(stand, new THREE.TorusGeometry(.855,.035,12,72).rotateX(Math.PI/2), M.stone, 0,-1.905,0);
  add(stand, new THREE.TorusGeometry(.69,.05,12,72).rotateX(Math.PI/2), M.pinkBase, 0,-1.96,0);

  const path = new THREE.CatmullRomCurve3([[-.9,-1.45,-2.3],[-.95,-1.6,-2.7],[-1.35,-2.25,-2.6],
    [-1.9,-2.5,-1.55],[-2.05,-2.52,-.25],[-2.3,-2.5,.8],[-2.15,-2.48,1.45],[-1.85,-2.48,1.8]]
    .map(v=>new THREE.Vector3(...v)));
  const N=1200, f=path.computeFrenetFrames(N), ss=THREE.MathUtils.smoothstep, coil=[];
  for(let i=0;i<=N;i++){
    const t=i/N, env=ss(t,.15,.2)*(1-ss(t,.85,.9));
    const a=THREE.MathUtils.clamp((t-.15)/.75,0,1)*Math.PI*36;
    coil.push(path.getPointAt(t).addScaledVector(f.normals[i],Math.cos(a)*.14*env)
      .addScaledVector(f.binormals[i],Math.sin(a)*.14*env));
  }
  add(cable, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil),1800,.058,16), M.petrol);
  const Z=new THREE.Vector3(0,0,1);
  const boot=(pos,dir)=>{
    const g=new THREE.Group(); g.position.copy(pos); g.quaternion.setFromUnitVectors(Z,dir); cable.add(g);
    add(g, new THREE.CylinderGeometry(.068,.115,.34,32).rotateX(Math.PI/2), M.petrol, 0,0,.17);
    for(let i=0;i<5;i++) add(g, new THREE.TorusGeometry(.115-i*.011,.015,10,32), M.petrol, 0,0,.03+i*.066);
  };
  const end=path.getPointAt(1), dir=path.getTangentAt(1);
  boot(path.getPointAt(0), path.getTangentAt(0));
  boot(end.clone().addScaledVector(dir,.05), dir.clone().negate());

  const vga=new THREE.Group();
  vga.position.copy(end).addScaledVector(dir,.24);
  vga.quaternion.setFromUnitVectors(Z,dir);
  cable.add(vga);
  add(vga, box(.64,.29,.4,.08), M.petrol);
  for(const y of [-.147,.147]) for(let i=0;i<4;i++) add(vga, box(.42,.028,.028,.012), M.petrol, 0,y,-.11+i*.065);
  add(vga, box(.56,.22,.05,.02), M.metal, 0,0,.21);
  const collar=rect(.45,.21,.075);
  collar.holes.push(rect(.35,.14,.045,0,new THREE.Path()));
  add(vga, extrude(collar,.09,.018), M.metal, 0,0,.21);
  add(vga, box(.36,.15,.07,.05), M.pin, 0,0,.24);
  for(let r=0;r<3;r++) for(let i=0;i<5;i++){
    const x=-.11+i*.052+(r%2)*.012, y=.04-r*.04;
    add(vga, disc(.014,.012,12), M.dark, x,y,.277);
    add(vga, disc(.007,.012,10), r===1?M.pin:M.metal, x,y,.282);
  }
  for(const x of [-.375,.375]){
    add(vga, disc(.062,.2,32), M.thumb, x,0,-.01);
    add(vga, disc(.045,.04,24), M.screw, x,0,.105);
    add(vga, disc(.024,.18,16), M.screw, x,0,.2);
  }

  root.position.sub(new THREE.Box3().setFromObject(root).getCenter(new THREE.Vector3()));
  monitor.userData.parts = {body, screenMesh, led, buttons, stand, cable};
  return monitor;
}
