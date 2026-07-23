/**
 * Young wizard on a broom — readable silhouette from chase camera.
 */
import * as THREE from "three";

export function createBroomRider(materials) {
  const group = new THREE.Group();
  group.name = "BroomRider";

  // ——— Broom stick ———
  const stickGeo = new THREE.CylinderGeometry(0.04, 0.055, 2.4, 8);
  stickGeo.rotateZ(Math.PI / 2);
  const stick = new THREE.Mesh(stickGeo, materials.wood);
  stick.castShadow = true;
  group.add(stick);

  // Twigs / bristles at back
  const bristleMat = materials.woodDark;
  for (let i = 0; i < 14; i++) {
    const len = 0.45 + (i % 3) * 0.08;
    const br = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.028, len, 5),
      bristleMat
    );
    br.position.set(-1.15 - len * 0.35, (i % 5) * 0.03 - 0.06, ((i * 0.7) % 1) * 0.12 - 0.06);
    br.rotation.z = Math.PI / 2 + (i - 7) * 0.04;
    br.rotation.y = (i - 7) * 0.08;
    br.castShadow = true;
    group.add(br);
  }

  // Handle grip
  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.2, 8),
    materials.woodDark
  );
  grip.rotation.z = Math.PI / 2;
  grip.position.set(0.55, 0.02, 0);
  group.add(grip);

  // ——— Rider body ———
  const rider = new THREE.Group();
  rider.position.set(0.15, 0.28, 0);
  group.add(rider);

  // Torso / cloak bulk
  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.18, 0.35, 4, 8),
    materials.cloak
  );
  torso.position.y = 0.15;
  torso.castShadow = true;
  rider.add(torso);

  // Cloak flare
  const cloakFlare = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.55, 8, 1, true),
    materials.cloak
  );
  cloakFlare.position.set(-0.05, -0.1, 0);
  cloakFlare.rotation.z = Math.PI / 2 + 0.35;
  cloakFlare.castShadow = true;
  rider.add(cloakFlare);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), materials.skin);
  head.position.set(0.02, 0.48, 0);
  head.castShadow = true;
  rider.add(head);

  // Hair / hat
  const hat = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.38, 8),
    materials.cloak
  );
  hat.position.set(0.0, 0.68, 0);
  hat.rotation.z = -0.15;
  hat.castShadow = true;
  rider.add(hat);

  const brim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.03, 10),
    materials.cloak
  );
  brim.position.set(0.0, 0.55, 0);
  rider.add(brim);

  // Scarf trailing
  const scarf = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.06, 0.1),
    materials.scarf
  );
  scarf.position.set(-0.25, 0.35, 0.05);
  scarf.rotation.z = 0.3;
  scarf.castShadow = true;
  rider.add(scarf);

  // Arms on broom
  const armL = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.04, 0.22, 3, 6),
    materials.cloak
  );
  armL.position.set(0.2, 0.2, 0.14);
  armL.rotation.z = 1.1;
  armL.rotation.x = 0.3;
  rider.add(armL);

  const armR = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.04, 0.22, 3, 6),
    materials.cloak
  );
  armR.position.set(0.2, 0.2, -0.14);
  armR.rotation.z = 1.1;
  armR.rotation.x = -0.3;
  rider.add(armR);

  // Legs
  const legL = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.05, 0.28, 3, 6),
    materials.cloak
  );
  legL.position.set(-0.05, -0.15, 0.1);
  legL.rotation.z = 0.9;
  rider.add(legL);

  const legR = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.05, 0.28, 3, 6),
    materials.cloak
  );
  legR.position.set(-0.05, -0.15, -0.1);
  legR.rotation.z = 0.9;
  rider.add(legR);

  // Soft magical trail (points as small spheres parented for motion)
  const trail = new THREE.Group();
  trail.name = "Trail";
  group.add(trail);

  const trailMeshes = [];
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.04 + i * 0.008, 6, 4),
      materials.spark.clone()
    );
    m.material.opacity = 0.35 - i * 0.02;
    m.material.transparent = true;
    m.position.set(-1.3 - i * 0.15, 0, 0);
    trail.add(m);
    trailMeshes.push(m);
  }

  // State for animation
  const state = {
    bank: 0,
    pitch: 0,
    scarfPhase: 0,
  };

  /**
   * Update rider orientation and secondary motion.
   * @param {THREE.Vector3} tangent - unit forward
   * @param {number} bank - roll amount
   * @param {number} pitch - pitch amount
   * @param {number} dt
   * @param {boolean} reducedMotion
   */
  const _fwd = new THREE.Vector3();
  const _right = new THREE.Vector3();
  const _zAxis = new THREE.Vector3();
  const _worldUp = new THREE.Vector3(0, 1, 0);
  const _look = new THREE.Matrix4();
  const _quat = new THREE.Quaternion();
  const _bankQ = new THREE.Quaternion();
  const _pitchQ = new THREE.Quaternion();
  const _tmpUp = new THREE.Vector3();

  function update(tangent, bank, pitch, dt, reducedMotion) {
    state.bank = THREE.MathUtils.lerp(state.bank, bank, 1 - Math.exp(-8 * dt));
    state.pitch = THREE.MathUtils.lerp(state.pitch, pitch, 1 - Math.exp(-7 * dt));
    state.scarfPhase += dt * (reducedMotion ? 2 : 6);

    // Orient broom: local +X along flight tangent (stick length axis)
    _fwd.set(tangent.x, tangent.y, tangent.z).normalize();
    _right.crossVectors(_worldUp, _fwd);
    if (_right.lengthSq() < 1e-6) {
      _right.set(1, 0, 0);
    } else {
      _right.normalize();
    }
    _tmpUp.crossVectors(_fwd, _right).normalize();
    _zAxis.crossVectors(_fwd, _tmpUp).normalize(); // right-handed Z = X × Y

    // Basis: X=forward, Y=up, Z=side
    _look.makeBasis(_fwd, _tmpUp, _zAxis);
    _quat.setFromRotationMatrix(_look);
    _bankQ.setFromAxisAngle(_fwd, -state.bank);
    _pitchQ.setFromAxisAngle(_zAxis, state.pitch * 0.45);
    _quat.multiply(_bankQ);
    _quat.multiply(_pitchQ);
    group.quaternion.slerp(_quat, 1 - Math.exp(-12 * dt));

    // Scarf flutter
    if (scarf) {
      const amp = reducedMotion ? 0.05 : 0.18;
      scarf.rotation.z = 0.3 + Math.sin(state.scarfPhase) * amp;
      scarf.rotation.x = Math.sin(state.scarfPhase * 1.3) * amp * 0.5;
    }

    // Trail shimmer
    if (!reducedMotion) {
      for (let i = 0; i < trailMeshes.length; i++) {
        const m = trailMeshes[i];
        m.position.y = Math.sin(state.scarfPhase + i * 0.5) * 0.06;
        m.position.z = Math.cos(state.scarfPhase * 0.8 + i) * 0.04;
        m.material.opacity = 0.15 + 0.2 * Math.sin(state.scarfPhase + i);
      }
    }
  }

  function setTrailVisible(v) {
    trail.visible = v;
  }

  return { group, update, setTrailVisible, state };
}
