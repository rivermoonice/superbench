/**
 * Always-visible HUD + keyboard controls wiring.
 */

export function createHUD(options = {}) {
  const els = {
    fps: document.getElementById("hud-fps"),
    route: document.getElementById("hud-route"),
    speed: document.getElementById("hud-speed"),
    camera: document.getElementById("hud-camera"),
    hint: document.getElementById("hud-hint"),
    paused: document.getElementById("hud-paused"),
  };

  let frames = 0;
  let fpsTimer = 0;
  let fps = 0;

  // Fade controls hint after 6s
  if (els.hint) {
    window.setTimeout(() => {
      els.hint.classList.add("faded");
    }, options.hintMs ?? 6000);
  }

  function updateFPS(dt) {
    frames++;
    fpsTimer += dt;
    if (fpsTimer >= 0.5) {
      fps = Math.round(frames / fpsTimer);
      frames = 0;
      fpsTimer = 0;
      if (els.fps) els.fps.textContent = String(fps);
    }
  }

  function setRoute(name) {
    if (els.route) els.route.textContent = name;
  }

  function setSpeed(fast) {
    if (els.speed) els.speed.textContent = fast ? "Fast" : "Normal";
  }

  function setCamera(mode) {
    if (els.camera) {
      els.camera.textContent =
        mode === "cinematic" ? "Cinematic" : "Tight Chase";
    }
  }

  function setPaused(paused) {
    if (els.paused) {
      els.paused.classList.toggle("visible", paused);
      els.paused.setAttribute("aria-hidden", paused ? "false" : "true");
    }
  }

  function tick(dt, state) {
    updateFPS(dt);
    if (state) {
      setRoute(state.routeName);
      setSpeed(state.fast);
      setPaused(state.paused);
    }
  }

  return {
    tick,
    setRoute,
    setSpeed,
    setCamera,
    setPaused,
    get fps() {
      return fps;
    },
  };
}

/**
 * Bind keyboard controls. Returns a disposer.
 */
export function bindControls({
  onTogglePause,
  onPrevRoute,
  onNextRoute,
  onToggleCamera,
  onToggleFast,
}) {
  function handler(e) {
    // Ignore if typing in an input (none expected, but safe)
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    switch (e.code) {
      case "Space":
        e.preventDefault();
        onTogglePause?.();
        break;
      case "ArrowLeft":
        e.preventDefault();
        onPrevRoute?.();
        break;
      case "ArrowRight":
        e.preventDefault();
        onNextRoute?.();
        break;
      case "KeyM":
        e.preventDefault();
        onToggleCamera?.();
        break;
      case "KeyF":
        e.preventDefault();
        onToggleFast?.();
        break;
      default:
        break;
    }
  }

  window.addEventListener("keydown", handler);
  return () => window.removeEventListener("keydown", handler);
}
