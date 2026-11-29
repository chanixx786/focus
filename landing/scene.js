/**
 * Orbi as a lit disc. Loaded only when WebGL is available and motion is allowed.
 * The loop pauses offscreen and when the tab is hidden.
 * three.module.min.js is Three.js r170 (MIT).
 */

import { BAKED, orbiSvg } from "./orbi.js";

export async function mountScene(root, { state, ink }) {
  const canvas = root.querySelector("canvas");
  if (!canvas) return null;
  let THREE;
  try {
    THREE = await import("./vendor/three.module.min.js");
  } catch {
    return null;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "default",
    });
  } catch {
    return null;
  }
  if (!renderer.getContext()) return null;

  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
  camera.position.set(0, 0.2, 4.6);
  camera.lookAt(0, 0, 0);

  scene.add(new THREE.AmbientLight(0xffffff, 0.85));
  const key = new THREE.DirectionalLight(0xfff8f2, 1.25);
  key.position.set(-2.4, 3.2, 4.2);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xd5def2, 0.28);
  fill.position.set(3.2, 0.4, 2.4);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffffff, 0.35);
  rim.position.set(0.2, 1.4, -3.2);
  scene.add(rim);

  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = 256;
  shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext("2d");
  const gradient = sctx.createRadialGradient(128, 64, 8, 128, 64, 100);
  gradient.addColorStop(0, "rgba(0,0,0,0.38)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  sctx.fillStyle = gradient;
  sctx.fillRect(0, 0, 256, 128);
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 1.6),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  );
  shadow.position.set(0.05, -1.22, -0.15);
  scene.add(shadow);

  const group = new THREE.Group();
  scene.add(group);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.24,
    metalness: 0,
    clearcoat: 0.35,
    clearcoatRoughness: 0.45,
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.08, 0.2, 64), bodyMat);
  body.rotation.x = Math.PI / 2;
  group.add(body);

  const faceMat = new THREE.MeshBasicMaterial({
    transparent: true,
  });
  const face = new THREE.Mesh(new THREE.CircleGeometry(1.02, 64), faceMat);
  face.position.z = 0.11;
  group.add(face);

  const restX = 0.22;
  const restY = -0.48;
  const tilt = { x: restX, y: restY, vx: 0, vy: 0, tx: restX, ty: restY };

  function spring(current, velocity, target, dt) {
    const response = 0.4;
    const damping = 1;
    const omega = (2 * Math.PI) / response;
    const k = omega * omega;
    const c = 2 * damping * omega;
    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / steps;
    let x = current;
    let v = velocity;
    for (let i = 0; i < steps; i += 1) {
      const a = -k * (x - target) - c * v;
      v += a * h;
      x += v * h;
    }
    return [x, v];
  }

  let textureToken = 0;
  async function paintFace(nextState, nextInk) {
    const token = ++textureToken;
    const svg = orbiSvg(nextState, `tex${token}`, BAKED[nextInk] || BAKED.dark);
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    try {
      const image = await loadImage(url);
      if (token !== textureToken) return;
      const texCanvas = document.createElement("canvas");
      texCanvas.width = 512;
      texCanvas.height = 512;
      texCanvas.getContext("2d").drawImage(image, 0, 0, 512, 512);
      const tex = new THREE.CanvasTexture(texCanvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      if (faceMat.map) faceMat.map.dispose();
      faceMat.map = tex;
      faceMat.needsUpdate = true;
      const palette = BAKED[nextInk] || BAKED.dark;
      bodyMat.color.set(palette.body);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  const visual = root.querySelector(".orbi-visual") || root;
  function onPointer(event) {
    const rect = visual.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    tilt.ty = restY + nx * 0.7;
    tilt.tx = restX + -ny * 0.45;
  }
  function onLeave() {
    tilt.tx = restX;
    tilt.ty = restY;
  }
  visual.addEventListener("pointermove", onPointer);
  visual.addEventListener("pointerleave", onLeave);

  let running = false;
  let raf = 0;
  let last = 0;
  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.032, last ? (now - last) / 1000 : 0.016);
    last = now;
    [tilt.x, tilt.vx] = spring(tilt.x, tilt.vx, tilt.tx, dt);
    [tilt.y, tilt.vy] = spring(tilt.y, tilt.vy, tilt.ty, dt);
    group.rotation.x = tilt.x;
    group.rotation.y = tilt.y;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  function startLoop() {
    if (running) return;
    running = true;
    last = 0;
    raf = requestAnimationFrame(frame);
  }
  function stopLoop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (!running) renderer.render(scene, camera);
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);

  let onScreen = false;
  const observer = new IntersectionObserver((entries) => {
    onScreen = entries.some((entry) => entry.isIntersecting);
    if (onScreen && !document.hidden) startLoop();
    else stopLoop();
  }, { rootMargin: "600px" });
  observer.observe(root);

  function onVisibility() {
    if (document.hidden || !onScreen) stopLoop();
    else startLoop();
  }
  document.addEventListener("visibilitychange", onVisibility);

  await paintFace(state, ink);
  resize();
  renderer.render(scene, camera);
  root.classList.add("is-live");
  root.dataset.scene = "live";
  if (onScreen && !document.hidden) startLoop();

  return {
    async setAppearance(nextState, nextInk) {
      await paintFace(nextState, nextInk);
      if (!running) renderer.render(scene, camera);
    },
    destroy() {
      stopLoop();
      observer.disconnect();
      resizeObserver.disconnect();
      visual.removeEventListener("pointermove", onPointer);
      visual.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      renderer.dispose();
    },
  };
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Orbi texture failed"));
    image.src = url;
  });
}
