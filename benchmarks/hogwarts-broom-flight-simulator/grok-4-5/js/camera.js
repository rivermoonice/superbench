/**
 * Chase / cinematic camera with lag, sway, and reduced-motion support.
 */
import * as THREE from "three";

export function createCameraRig(camera, reducedMotion) {
  /** @type {'cinematic' | 'tight'} */
  let mode = "cinematic";

  const idealPos = new THREE.Vector3();
  const idealLook = new THREE.Vector3();
  const currentPos = new THREE.Vector3();
  const currentLook = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3();
  const back = new THREE.Vector3();

  let shakeTime = 0;
  let initialized = false;

  function setMode(m) {
    mode = m === "tight" ? "tight" : "cinematic";
    return mode;
  }

  function toggleMode() {
    mode = mode === "cinematic" ? "tight" : "cinematic";
    return mode;
  }

  function getMode() {
    return mode;
  }

  /**
   * @param {object} flightState
   * @param {number} dt
   * @param {number} time
   */
  function update(flightState, dt, time) {
    const { position, tangent, bank, speed } = flightState;

    // Offset behind and above broom
    const dist = mode === "cinematic" ? 9.5 : 5.5;
    const height = mode === "cinematic" ? 3.2 : 2.0;
    const lookAhead = mode === "cinematic" ? 12 : 6;

    back.set(-tangent.x, -tangent.y, -tangent.z).normalize();
    right.crossVectors(up, back).normalize();
    // If degenerate (vertical), rebuild
    if (right.lengthSq() < 0.001) {
      right.set(1, 0, 0);
    }
    const trueUp = new THREE.Vector3().crossVectors(back, right).normalize();

    // Bank-influenced camera offset
    const bankAmt = reducedMotion ? bank * 0.25 : bank * 0.55;
    idealPos
      .copy(position)
      .addScaledVector(back, dist)
      .addScaledVector(trueUp, height)
      .addScaledVector(right, bankAmt * 2.5);

    idealLook
      .copy(position)
      .addScaledVector(tangent, lookAhead)
      .addScaledVector(trueUp, 0.6);

    // Cinematic sway
    if (mode === "cinematic" && !reducedMotion) {
      const sway = Math.sin(time * 0.7) * 0.35 + Math.sin(time * 1.3) * 0.15;
      idealPos.addScaledVector(right, sway);
      idealPos.y += Math.sin(time * 0.9) * 0.2;
    }

    // Slight speed shake (disabled / reduced for a11y)
    if (!reducedMotion && speed > 20) {
      shakeTime += dt;
      const amp = mode === "cinematic" ? 0.08 : 0.04;
      idealPos.x += Math.sin(shakeTime * 28) * amp;
      idealPos.y += Math.cos(shakeTime * 33) * amp * 0.6;
    }

    // Lag: cinematic smoother / slower follow
    const posLambda = mode === "cinematic" ? (reducedMotion ? 2.2 : 3.5) : 8;
    const lookLambda = mode === "cinematic" ? (reducedMotion ? 2.8 : 4.5) : 10;
    const posAlpha = 1 - Math.exp(-posLambda * dt);
    const lookAlpha = 1 - Math.exp(-lookLambda * dt);

    if (!initialized) {
      currentPos.copy(idealPos);
      currentLook.copy(idealLook);
      initialized = true;
    } else {
      currentPos.lerp(idealPos, posAlpha);
      currentLook.lerp(idealLook, lookAlpha);
    }

    camera.position.copy(currentPos);
    camera.lookAt(currentLook);

    // Subtle roll with bank
    const roll = reducedMotion ? bank * 0.12 : bank * (mode === "cinematic" ? 0.28 : 0.18);
    camera.rotateZ(roll);
  }

  function snapTo(flightState) {
    initialized = false;
    update(flightState, 1 / 60, 0);
  }

  return {
    update,
    snapTo,
    setMode,
    toggleMode,
    getMode,
    get mode() {
      return mode;
    },
  };
}
