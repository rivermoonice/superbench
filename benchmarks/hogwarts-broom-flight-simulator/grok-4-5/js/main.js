/**
 * Hogwarts Broom Flight Simulator — entry point.
 * Full-screen cinematic auto-flight with optional keyboard controls.
 */
import * as THREE from "three";
import { prefersReducedMotion } from "./utils.js";
import { createMaterials } from "./materials.js";
import { buildWorld } from "./world.js";
import { createBroomRider } from "./player.js";
import { createRoutes, createFlightController } from "./flight.js";
import { createCameraRig } from "./camera.js";
import { createHUD, bindControls } from "./hud.js";

const reducedMotion = prefersReducedMotion();

async function main() {
  const container = document.getElementById("canvas-container");
  const loading = document.getElementById("loading");

  // ——— Renderer ———
  if (!window.WebGLRenderingContext) {
    throw new Error("WebGL is not available in this browser.");
  }

  const renderer = new THREE.WebGLRenderer({
    antialias: !reducedMotion,
    powerPreference: "high-performance",
    alpha: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, reducedMotion ? 1.25 : 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.55;
  container.appendChild(renderer.domElement);
  renderer.domElement.setAttribute("tabindex", "0");
  renderer.domElement.setAttribute("aria-label", "Hogwarts broom flight canvas");
  renderer.domElement.focus({ preventScroll: true });
  if (loading) loading.classList.add("hidden");

  // ——— Scene & camera ———
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    55,
    window.innerWidth / window.innerHeight,
    0.5,
    600
  );

  const materials = createMaterials();
  const world = buildWorld(scene, materials, reducedMotion);
  const rider = createBroomRider(materials);
  if (reducedMotion) rider.setTrailVisible(false);
  scene.add(rider.group);

  const routes = createRoutes();
  const flight = createFlightController(routes);
  const camRig = createCameraRig(camera, reducedMotion);
  const hud = createHUD();

  // Snap camera to start
  const initial = flight.getState();
  rider.group.position.copy(initial.position);
  camRig.snapTo(initial);
  hud.setRoute(initial.routeName);
  hud.setCamera(camRig.getMode());
  hud.setSpeed(false);

  bindControls({
    onTogglePause: () => {
      const p = flight.togglePause();
      hud.setPaused(p);
    },
    onPrevRoute: () => {
      const r = flight.prevRoute();
      hud.setRoute(r.name);
      const s = flight.getState();
      rider.group.position.copy(s.position);
      camRig.snapTo(s);
    },
    onNextRoute: () => {
      const r = flight.nextRoute();
      hud.setRoute(r.name);
      const s = flight.getState();
      rider.group.position.copy(s.position);
      camRig.snapTo(s);
    },
    onToggleCamera: () => {
      const m = camRig.toggleMode();
      hud.setCamera(m);
    },
    onToggleFast: () => {
      const f = flight.toggleFast();
      hud.setSpeed(f);
    },
  });

  // Resize
  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener("resize", onResize);

  // ——— Loop ———
  const clock = new THREE.Clock();
  let elapsed = 0;

  // Quality adapt: if FPS stays low, drop pixel ratio slightly
  let adaptTimer = 0;
  let lowFrames = 0;

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;

    const state = flight.update(dt);

    rider.group.position.copy(state.position);
    rider.update(
      state.tangent,
      state.bank,
      state.pitch,
      dt,
      reducedMotion
    );

    camRig.update(state, dt, elapsed);
    world.update(elapsed, reducedMotion);
    hud.tick(dt, state);

    // Adaptive quality
    adaptTimer += dt;
    if (adaptTimer > 1) {
      const fps = hud.fps;
      if (fps > 0 && fps < 28) lowFrames++;
      else lowFrames = Math.max(0, lowFrames - 1);
      if (lowFrames >= 3) {
        const pr = renderer.getPixelRatio();
        if (pr > 1) {
          renderer.setPixelRatio(Math.max(1, pr - 0.25));
        }
        // Soften shadows if still struggling
        if (pr <= 1.1 && renderer.shadowMap.enabled) {
          renderer.shadowMap.type = THREE.BasicShadowMap;
        }
        lowFrames = 0;
      }
      adaptTimer = 0;
    }

    renderer.render(scene, camera);
  }

  animate();
}

main().catch((err) => {
  console.error(err);
  const loading = document.getElementById("loading");
  if (loading) {
    loading.innerHTML =
      "<h1>Unable to start WebGL scene</h1><p style='color:#aaa;margin-top:1rem;text-align:center;max-width:20rem'>Check that your browser supports WebGL and that the Three.js CDN is reachable.</p>";
  }
});
