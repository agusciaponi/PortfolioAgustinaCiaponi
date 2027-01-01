import * as THREE from 'three';
import { createMonitor } from './monitor.js';
import { createFoldersGroup } from './folders.js';
import { PORTFOLIO_DATA } from '../data/portfolio.js';
import { playBlup } from '../audio/sfx.js';

const windowsModules = import.meta.glob('../ui/windows.js');
let windowsApi;
const loadWindows = () => (windowsApi ??= windowsModules['../ui/windows.js']?.()
  .then((m) => { m.initWindows?.(); return m; }));

const MONITOR_SCALE = 0.7;
const RADIUS_X = 5.4;
const RADIUS_Z = 4.3;
const OUTER_RX = 6.35;
const OUTER_RZ = 5.15;
const FOLLOW = 0.8;        // giro del monitor respecto a la órbita
const MAX_LAG = 0.12;      // holgura suave (~0.12 rad)
const CAROUSEL_K = 10;     // respuesta de carouselAngle
const MONITOR_K = 3.2;     // retraso suave de monitorAngle
const TILT_CLAMP = 0.25;   // inclinación vertical máx al arrastrar
const DOCK = 104;          // px reservados abajo
const PAD = 24;

function createPostItTexture(title) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);

  // Sombra suave debajo del post-it
  g.save();
  g.fillStyle = 'rgba(41, 61, 67, 0.16)';
  g.beginPath();
  g.moveTo(24, 24);
  g.lineTo(238, 24);
  g.lineTo(238, 198);
  g.lineTo(194, 242);
  g.lineTo(24, 242);
  g.closePath();
  g.fill();
  g.restore();

  // Cuerpo rosa del post-it con esquina inferior derecha doblada
  const grad = g.createLinearGradient(16, 16, 232, 232);
  grad.addColorStop(0, '#FAD7DF');
  grad.addColorStop(1, '#F2B8C6');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(16, 16);
  g.lineTo(232, 16);
  g.lineTo(232, 188);
  g.quadraticCurveTo(222, 212, 188, 232);
  g.lineTo(16, 232);
  g.closePath();
  g.fill();

  g.strokeStyle = '#D99AA9';
  g.lineWidth = 3;
  g.stroke();

  // Esquina curvada
  g.fillStyle = '#FCE8ED';
  g.beginPath();
  g.moveTo(188, 232);
  g.quadraticCurveTo(198, 200, 232, 188);
  g.quadraticCurveTo(212, 216, 188, 232);
  g.closePath();
  g.fill();
  g.strokeStyle = '#D99AA9';
  g.lineWidth = 2;
  g.stroke();

  // Ajuste de línea para títulos largos en la nota
  g.fillStyle = '#5C2438';
  g.font = '700 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const words = String(title).split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (g.measureText(test).width > 176 && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  const startY = 114 - ((lines.length - 1) * 14);
  lines.slice(0, 3).forEach((ln, idx) => g.fillText(ln, 124, startY + idx * 28, 182));

  g.fillStyle = '#293D43';
  g.font = '600 16px ui-monospace, SFMono-Regular, Menlo, monospace';
  g.fillText('WIP · click', 124, 174, 180);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function initPortfolioApp(container, callbacks = {}) {
  loadWindows();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const canvas = renderer.domElement;
  container.appendChild(canvas);

  const ambientLight = new THREE.AmbientLight(0xffffff, 1.2);
  const dirLight = new THREE.DirectionalLight(0xffffff, 1.0);
  dirLight.position.set(5, 10, 7);
  const backLight = new THREE.DirectionalLight(0xe8d0d0, 0.6);
  backLight.position.set(-5, -5, -5);
  scene.add(ambientLight, dirLight, backLight);

  const monitor = createMonitor();
  monitor.scale.setScalar(MONITOR_SCALE);
  monitor.position.set(0, 0, 0);
  scene.add(monitor);
  const parts = monitor.userData?.parts ?? {};
  const { body, screenMesh, led, buttons = [], stand, cable } = parts;
  const box = new THREE.Box3().setFromObject(monitor);
  const orbitY = box.min.y + 0.6;

  const orbitSystem = new THREE.Group();
  scene.add(orbitSystem);

  const foldersGroup = createFoldersGroup();
  const folders = foldersGroup.userData?.folders ?? [];
  orbitSystem.add(foldersGroup);

  const postitsGroup = new THREE.Group();
  const postitGeo = new THREE.PlaneGeometry(0.95, 0.95);
  const upcomingItems = (PORTFOLIO_DATA.upcoming ?? []).slice(0, 2);
  const postits = upcomingItems.map((item, i) => {
    const mesh = new THREE.Mesh(
      postitGeo,
      new THREE.MeshBasicMaterial({
        map: createPostItTexture(item.title),
        transparent: true,
        alphaTest: 0.08,
        toneMapped: false,
      })
    );
    mesh.userData = {
      id: `wip:${item.id}`,
      title: item.title,
      baseAngle: 0.62 + i * Math.PI,
      tilt: i === 0 ? -0.06 : 0.07,
    };
    postitsGroup.add(mesh);
    return mesh;
  });
  orbitSystem.add(postitsGroup);

  const orbitGroup = new THREE.Group();
  const orbitYPos = orbitY - 0.56;
  const orbitMat = new THREE.LineDashedMaterial({
    color: 0xc2b9ae,
    dashSize: 0.24,
    gapSize: 0.1,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const orbit = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(Array.from({ length: 129 }, (_, i) => {
      const a = (i / 128) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * RADIUS_X, 0, Math.sin(a) * RADIUS_Z);
    })),
    orbitMat
  );
  orbit.computeLineDistances();
  orbit.renderOrder = 0;

  const sparkleTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 1, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.28, 'rgba(244,241,234,0.85)');
    grad.addColorStop(0.6, 'rgba(232,208,208,0.28)');
    grad.addColorStop(1, 'rgba(232,208,208,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();

  const SPARKLE_COUNT = 84;
  const sparkleMeta = Array.from({ length: SPARKLE_COUNT }, (_, i) => ({
    angle: (i / SPARKLE_COUNT) * Math.PI * 2 + Math.sin(i * 12.9898) * 0.12,
    radial: (((i * 7) % 11) - 5) * 0.032,
    yBase: (((i * 13) % 9) - 4) * 0.024,
    phase: i * 0.73,
    speed: 0.9 + (i % 5) * 0.18,
  }));
  const sparklePositions = new Float32Array(SPARKLE_COUNT * 3);
  const sparkleColors = new Float32Array(SPARKLE_COUNT * 3);
  const palette = [
    new THREE.Color('#F4F1EA'),
    new THREE.Color('#E8D0D0'),
    new THREE.Color('#D5D1C9'),
  ];
  sparkleMeta.forEach((m, i) => {
    const col = palette[i % palette.length];
    sparkleColors[i * 3] = col.r;
    sparkleColors[i * 3 + 1] = col.g;
    sparkleColors[i * 3 + 2] = col.b;
    sparklePositions[i * 3] = Math.cos(m.angle) * (RADIUS_X + m.radial);
    sparklePositions[i * 3 + 1] = m.yBase;
    sparklePositions[i * 3 + 2] = Math.sin(m.angle) * (RADIUS_Z + m.radial);
  });
  const sparkleGeo = new THREE.BufferGeometry();
  sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePositions, 3));
  sparkleGeo.setAttribute('color', new THREE.BufferAttribute(sparkleColors, 3));
  const sparkleMat = new THREE.PointsMaterial({
    size: 0.22,
    map: sparkleTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const sparkles = new THREE.Points(sparkleGeo, sparkleMat);
  sparkles.renderOrder = 0;

  orbitGroup.position.y = orbitYPos;
  orbitGroup.add(orbit, sparkles);
  orbitSystem.add(orbitGroup);

  const view = { distance: 10, camY: 1.2, lookY: 0 };
  function fit() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const top = box.max.y + 0.1;
    let d = 11;
    let bottom = box.min.y;
    for (let i = 0; i < 24; i++) {
      const perspective = d / (d - RADIUS_Z);
      const camY = d * 0.12;
      bottom = Math.min(box.min.y - 0.1, camY + (orbitYPos - camY) * perspective);
      const forHeight = (top - bottom) / ((h - DOCK - PAD) / h) / (2 * tan);
      const forWidth = (OUTER_RX + 0.5) / (tan * camera.aspect);
      d = (d + Math.max(forHeight, forWidth, OUTER_RZ + 2.8)) / 2;
    }
    view.distance = d;
    view.camY = d * 0.12;
    view.lookY = (top + bottom) / 2 - (2 * d * tan * (DOCK - PAD)) / (2 * h);
  }
  fit();

  let targetCarousel = 0;
  let carouselAngle = 0;
  let monitorAngle = 0;
  let cameraAngle = 0;
  let targetCameraAngle = 0;
  let targetTiltX = 0;
  let dragTiltX = 0;
  let sparkleDrift = 0;
  let powered = true;
  let nightMode = false;

  const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let reducedMotion = Boolean(motionQuery?.matches);

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const tooltip = container.querySelector('#ui-tooltip');
  let drag = null;
  let inside = false;
  let hovered = null;
  let client = { x: 0, y: 0 };

  function openWindow(id) {
    if (!id) return;
    callbacks.onOpenWindow?.(id);
    loadWindows()?.then((m) => m.openWindow?.(id));
  }

  function closeTopWindow() {
    loadWindows()?.then((m) => m.closeTopWindow?.());
  }

  function toggleNightMode(force) {
    nightMode = typeof force === 'boolean' ? force : !nightMode;
    ambientLight.intensity = nightMode ? 0.95 : 1.2;
    orbitMat.color.setHex(nightMode ? 0xe8d0d0 : 0xc2b9ae);
    orbitMat.opacity = nightMode ? 0.6 : 0.9;
    sparkleMat.opacity = nightMode ? 0.88 : 0.65;
    sparkleMat.size = nightMode ? 0.25 : 0.22;
    callbacks.onNightModeChange?.(nightMode);
    return nightMode;
  }

  function togglePower(force) {
    powered = typeof force === 'boolean' ? force : !powered;
    if (screenMesh?.material?.color) {
      screenMesh.material.color.setHex(powered ? 0xffffff : 0x161215);
    }
    if (led?.material?.color) {
      led.material.color.setHex(powered ? 0x6be37c : 0x2a332b);
      if (!powered) led.scale.setScalar(1);
    }
    callbacks.onPowerChange?.(powered);
    return powered;
  }

  function isDescendant(obj, ancestor) {
    for (let cur = obj; cur; cur = cur.parent) {
      if (cur === ancestor) return true;
    }
    return false;
  }

  function isAoOverlay(obj) {
    return (
      obj.geometry?.parameters?.width === 4 &&
      obj.geometry?.parameters?.height === 4 &&
      obj.material?.transparent === true &&
      obj.material?.depthWrite === false
    );
  }

  function resolveMonitorTarget(hit) {
    if (screenMesh && isDescendant(hit.object, screenMesh)) {
      return { kind: 'screen', id: 'cv', label: 'Open CV.pdf' };
    }
    const btn = Array.isArray(buttons)
      ? buttons.find((b) => b && isDescendant(hit.object, b))
      : null;
    if (btn) {
      if (btn.name === 'sun') return { kind: 'sun', label: nightMode ? 'Modo Día' : 'Modo Noche' };
      if (btn.name === 'power') return { kind: 'power', label: powered ? 'Power Off' : 'Power On' };
      if (btn.name === 'speaker') return { kind: 'speaker', label: 'Toggle Audio' };
    }
    if (cable && isDescendant(hit.object, cable)) {
      return { kind: 'cable', id: 'contact', label: 'Open Contact' };
    }
    if (stand && isDescendant(hit.object, stand)) {
      return null;
    }
    if (body && isDescendant(hit.object, body)) {
      const local = body.worldToLocal(hit.point.clone());
      if (Math.hypot(local.x + 1.45, local.y + 1.54) < 0.22 && local.z > 1.22) {
        return { kind: 'power', label: powered ? 'Power Off' : 'Power On' };
      }
      if (local.z < 0.75) {
        return { kind: 'rear', id: 'skills', label: 'Open Skills' };
      }
    }
    return null;
  }

  function pick() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pointer.set(
      ((client.x - rect.left) / rect.width) * 2 - 1,
      -((client.y - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects([...folders, ...postits, monitor], true);
    const hit = hits.find((h) => !isAoOverlay(h.object));
    if (!hit) return null;

    let object = hit.object;
    while (object && !object.userData?.id) object = object.parent;
    if (object?.userData?.id) {
      const isPostIt = object.userData.id.startsWith('wip:');
      return {
        kind: isPostIt ? 'postit' : 'folder',
        object,
        id: object.userData.id,
        label: isPostIt ? object.userData.title : `Open ${object.userData.title}`,
      };
    }
    return resolveMonitorTarget(hit);
  }

  const events = new AbortController();
  const on = (target, type, handler, options) =>
    target?.addEventListener(type, handler, { signal: events.signal, ...options });

  on(motionQuery, 'change', (e) => { reducedMotion = e.matches; });

  on(canvas, 'pointerdown', (e) => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, moved: false };
  });

  on(canvas, 'pointermove', (e) => {
    inside = true;
    client = { x: e.clientX, y: e.clientY };
    if (!drag) return;
    if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 6) drag.moved = true;
    if (drag.moved) {
      targetCarousel -= (e.clientX - drag.x) * 0.006 * Math.sign(Math.cos(cameraAngle) || 1);
      if (!reducedMotion) {
        targetTiltX = THREE.MathUtils.clamp(
          targetTiltX + (e.clientY - drag.y) * 0.0035,
          -TILT_CLAMP,
          TILT_CLAMP
        );
      }
    }
    drag.x = e.clientX;
    drag.y = e.clientY;
  });

  on(canvas, 'pointerup', (e) => {
    if (!drag) return;
    client = { x: e.clientX, y: e.clientY };
    const isClick = !drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) <= 6;
    const target = isClick ? pick() : null;
    drag = null;
    targetTiltX = 0;
    if (!target) return;

    playBlup(target.kind === 'folder' || target.kind === 'postit' ? 1.14 : 0.96);
    if (target.kind === 'sun') toggleNightMode();
    else if (target.kind === 'power') togglePower();
    else if (target.kind === 'speaker') callbacks.onToggleAudio?.();
    else if (target.id) openWindow(target.id);
  });

  on(canvas, 'pointercancel', () => {
    drag = null;
    targetTiltX = 0;
  });
  on(canvas, 'pointerleave', () => { inside = false; });
  on(canvas, 'wheel', (e) => { targetCarousel += e.deltaY * 0.0015; }, { passive: true });
  on(window, 'keydown', (e) => {
    if (e.key === 'Escape') closeTopWindow();
    else if (e.key === 'ArrowLeft') targetCarousel += 0.4;
    else if (e.key === 'ArrowRight') targetCarousel -= 0.4;
    else if (e.key === 'Home') front();
    else if (e.key === 'f' || e.key === 'F') flip();
  });
  on(window, 'resize', fit);

  function front() {
    targetCameraAngle = 0;
    const turn = (Math.PI * 2) / FOLLOW;
    targetCarousel = Math.round(targetCarousel / turn) * turn;
  }

  function flip() {
    targetCameraAngle = targetCameraAngle ? 0 : Math.PI;
  }

  function step(dir) {
    const count = Math.max(folders.length, 1);
    targetCarousel -= dir * ((Math.PI * 2) / count);
  }

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 1 / 30);
    const time = clock.elapsedTime;

    if (reducedMotion) {
      carouselAngle = targetCarousel;
      monitorAngle = carouselAngle;
      cameraAngle = targetCameraAngle;
      dragTiltX = 0;
    } else {
      carouselAngle += (targetCarousel - carouselAngle) * Math.min(dt * CAROUSEL_K, 1);
      monitorAngle += (carouselAngle - monitorAngle) * Math.min(dt * MONITOR_K, 1);
      monitorAngle = THREE.MathUtils.clamp(monitorAngle, carouselAngle - MAX_LAG, carouselAngle + MAX_LAG);
      cameraAngle += (targetCameraAngle - cameraAngle) * Math.min(dt * 4, 1);
      dragTiltX += (targetTiltX - dragTiltX) * Math.min(dt * 6, 1);
    }

    // Mismo sentido que la órbita (rotation.y negativo en Three.js)
    monitor.rotation.y = -monitorAngle * FOLLOW;
    monitor.position.y = reducedMotion ? 0 : 0.05 * Math.sin(time * 1.5);

    if (led?.material?.color && powered) {
      if (reducedMotion) {
        led.scale.setScalar(1);
        led.material.color.setHex(0x6be37c);
      } else {
        const pulse = 0.5 + 0.5 * Math.sin(time * 3);
        led.scale.setScalar(0.96 + 0.1 * pulse);
        led.material.color.setRGB(0.36 + 0.1 * pulse, 0.8 + 0.14 * pulse, 0.43 + 0.1 * pulse);
      }
    }

    if (reducedMotion) {
      orbitSystem.position.y = 0;
      orbitSystem.rotation.set(0, 0, 0);
    } else {
      sparkleDrift += dt * 0.09;
      orbitSystem.position.y = Math.sin(time * 0.78 + 1.1) * 0.055;
      orbitSystem.rotation.x = dragTiltX + Math.sin(time * 0.47 + 0.6) * 0.042;
      orbitSystem.rotation.z = Math.cos(time * 0.39 + 1.4) * 0.034;

      const posAttr = sparkleGeo.attributes.position;
      for (let i = 0; i < SPARKLE_COUNT; i++) {
        const m = sparkleMeta[i];
        const a = m.angle + sparkleDrift;
        const rx = RADIUS_X + m.radial;
        const rz = RADIUS_Z + m.radial;
        posAttr.setXYZ(
          i,
          Math.cos(a) * rx,
          m.yBase + Math.sin(time * m.speed + m.phase) * 0.045,
          Math.sin(a) * rz
        );
      }
      posAttr.needsUpdate = true;
    }

    camera.position.set(
      Math.sin(cameraAngle) * view.distance,
      view.camY,
      Math.cos(cameraAngle) * view.distance
    );
    camera.lookAt(0, view.lookY, 0);

    const orbitDrift = reducedMotion ? 0 : sparkleDrift * 0.25;
    const hoveredFolder = hovered?.kind === 'folder' ? hovered.object : null;
    folders.forEach((folder, i) => {
      const a = folder.userData.baseAngle + carouselAngle + orbitDrift;
      const bob = reducedMotion ? 0 : Math.sin(time * 1.9 + i * 1.2) * 0.05;
      folder.position.set(
        Math.cos(a) * RADIUS_X,
        orbitY + bob + (folder === hoveredFolder ? 0.08 : 0),
        Math.sin(a) * RADIUS_Z
      );
      folder.rotation.y = Math.atan2(camera.position.x - folder.position.x, camera.position.z - folder.position.z);
      const scale = folder === hoveredFolder ? 0.96 : 0.85;
      folder.scale.setScalar(
        reducedMotion ? scale : THREE.MathUtils.lerp(folder.scale.x, scale, Math.min(dt * 12, 1))
      );
    });

    const hoveredPostIt = hovered?.kind === 'postit' ? hovered.object : null;
    postits.forEach((note, i) => {
      const a = note.userData.baseAngle + carouselAngle * 0.85 + orbitDrift * 1.4;
      const bob = reducedMotion ? 0 : Math.sin(time * 1.4 + i * 1.7) * 0.07;
      note.position.set(
        Math.cos(a) * OUTER_RX,
        orbitY + 0.55 + bob + (note === hoveredPostIt ? 0.08 : 0),
        Math.sin(a) * OUTER_RZ
      );
      note.rotation.y = Math.atan2(camera.position.x - note.position.x, camera.position.z - note.position.z);
      note.rotation.z = note.userData.tilt;
      const scale = note === hoveredPostIt ? 1.08 : 0.95;
      note.scale.setScalar(
        reducedMotion ? scale : THREE.MathUtils.lerp(note.scale.x, scale, Math.min(dt * 12, 1))
      );
    });

    scene.updateMatrixWorld();
    hovered = inside && !drag?.moved ? pick() : null;
    canvas.style.cursor = drag?.moved ? 'grabbing' : hovered ? 'pointer' : 'grab';
    if (tooltip) {
      tooltip.classList.toggle('is-visible', Boolean(hovered));
      if (hovered) {
        tooltip.textContent = hovered.label;
        tooltip.style.transform = `translate(${client.x + 14}px, ${client.y + 16}px)`;
      }
    }

    renderer.render(scene, camera);
  });

  return {
    openWindow,
    toggleNightMode,
    togglePower,
    step,
    front,
    flip,
    dispose() {
      events.abort();
      renderer.setAnimationLoop(null);
      renderer.dispose();
      canvas.remove();
    },
  };
}
