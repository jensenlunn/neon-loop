import * as THREE from 'three';

/**
 * Procedural 3D Cyber-Fighter Ship Model.
 * Oriented with nose pointing along -Z (forward), +Y up, +X right.
 */
export function createPlayerShip() {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x10182b,
    metalness: 0.88,
    roughness: 0.22,
  });

  const trimCyan = new THREE.MeshStandardMaterial({
    color: 0x00f3ff,
    emissive: 0x00f3ff,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  const trimMagenta = new THREE.MeshStandardMaterial({
    color: 0xff00aa,
    emissive: 0xff00aa,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });

  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: 0x00e5ff,
    emissive: 0x004466,
    emissiveIntensity: 0.8,
    metalness: 0.1,
    roughness: 0.05,
    transmission: 0.5,
    transparent: true,
    opacity: 0.85,
  });

  // Main sleek fuselage (pointed nose along -Z)
  const noseGeo = new THREE.ConeGeometry(0.45, 2.5, 6);
  noseGeo.rotateX(-Math.PI / 2);
  const nose = new THREE.Mesh(noseGeo, hullMat);
  nose.position.set(0, 0.05, -0.55);
  group.add(nose);

  // Rear chassis
  const bodyGeo = new THREE.BoxGeometry(0.85, 0.34, 1.35);
  const body = new THREE.Mesh(bodyGeo, hullMat);
  body.position.set(0, 0.02, 0.65);
  group.add(body);

  // Glowing dorsal spine strip
  const spineGeo = new THREE.BoxGeometry(0.09, 0.09, 2.2);
  const spine = new THREE.Mesh(spineGeo, trimCyan);
  spine.position.set(0, 0.24, 0.1);
  group.add(spine);

  // Cockpit canopy
  const canopyGeo = new THREE.SphereGeometry(0.32, 12, 10);
  canopyGeo.scale(0.9, 0.58, 1.9);
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.position.set(0, 0.24, -0.15);
  group.add(canopy);

  // Swept Delta Wings (Extruded shape)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0.32, 0.2);
  wingShape.lineTo(1.75, 1.15);
  wingShape.lineTo(1.65, 1.35);
  wingShape.lineTo(0.35, 0.95);
  wingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.02,
  });
  wingGeo.rotateX(Math.PI / 2);

  const rightWing = new THREE.Mesh(wingGeo, hullMat);
  rightWing.position.set(0, 0.04, 0);
  group.add(rightWing);

  const leftWing = rightWing.clone();
  leftWing.scale.x = -1;
  group.add(leftWing);

  // Wingtip neon blades
  const bladeGeo = new THREE.BoxGeometry(0.07, 0.14, 0.72);
  const rightBlade = new THREE.Mesh(bladeGeo, trimCyan);
  rightBlade.position.set(1.68, 0.04, 1.12);
  group.add(rightBlade);

  const leftBlade = rightBlade.clone();
  leftBlade.position.x = -1.68;
  group.add(leftBlade);

  // Twin angled vertical stabilizers
  const finGeo = new THREE.BoxGeometry(0.07, 0.52, 0.65);
  const rightFin = new THREE.Mesh(finGeo, hullMat);
  rightFin.position.set(0.46, 0.3, 1.05);
  rightFin.rotation.z = -0.32;
  group.add(rightFin);

  const leftFin = rightFin.clone();
  leftFin.position.x = -0.46;
  leftFin.rotation.z = 0.32;
  group.add(leftFin);

  // Twin Ion Thrusters + Animated Plasma Cones
  const thrusterGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.45, 10);
  thrusterGeo.rotateX(Math.PI / 2);

  const flameGeo = new THREE.ConeGeometry(0.16, 1.25, 10);
  flameGeo.rotateX(Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x00f3ff,
    transparent: true,
    opacity: 0.88,
  });

  const flames = [];
  [-0.26, 0.26].forEach((x) => {
    const thruster = new THREE.Mesh(thrusterGeo, hullMat);
    thruster.position.set(x, 0.02, 1.38);
    group.add(thruster);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 16), trimMagenta);
    ring.position.set(x, 0.02, 1.6);
    group.add(ring);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(x, 0.02, 2.2);
    group.add(flame);
    flames.push(flame);
  });

  // Energy Shield Bubble
  const shieldGeo = new THREE.IcosahedronGeometry(1.75, 2);
  const shieldMat = new THREE.MeshBasicMaterial({
    color: 0x00f3ff,
    wireframe: true,
    transparent: true,
    opacity: 0.18,
  });
  const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
  shieldMesh.position.set(0, 0.08, 0.3);
  group.add(shieldMesh);

  // Underglow point light
  const engineLight = new THREE.PointLight(0x00f3ff, 5, 16);
  engineLight.position.set(0, 0.2, 1.9);
  group.add(engineLight);

  group.userData = { flames, shieldMesh, engineLight, trimCyan };
  return group;
}

/**
 * Holographic Ghost Echo of the player's ship from the previous loop.
 */
export function createGhostShip() {
  const group = new THREE.Group();
  const holoMat = new THREE.MeshBasicMaterial({
    color: 0x00ffaa,
    wireframe: true,
    transparent: true,
    opacity: 0.55,
  });

  const noseGeo = new THREE.ConeGeometry(0.48, 2.6, 6);
  noseGeo.rotateX(-Math.PI / 2);
  const nose = new THREE.Mesh(noseGeo, holoMat);
  nose.position.set(0, 0.05, -0.5);
  group.add(nose);

  const wingGeo = new THREE.BoxGeometry(3.2, 0.1, 0.85);
  const wing = new THREE.Mesh(wingGeo, holoMat);
  wing.position.set(0, 0.02, 0.8);
  group.add(wing);

  const aura = new THREE.Mesh(
    new THREE.TorusGeometry(1.35, 0.04, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0x00ffaa, transparent: true, opacity: 0.65 })
  );
  aura.position.set(0, 0.05, 0.3);
  group.add(aura);

  group.userData = { aura };
  return group;
}

/**
 * Colossal 3D Loop Portal Gate positioned at u = 0.
 */
export function createLoopPortal(tubeRadius) {
  const group = new THREE.Group();

  const outerRingMat = new THREE.MeshStandardMaterial({
    color: 0x00f3ff,
    emissive: 0x00f3ff,
    emissiveIntensity: 2.4,
    metalness: 0.7,
    roughness: 0.2,
  });

  const innerRingMat = new THREE.MeshStandardMaterial({
    color: 0xff00aa,
    emissive: 0xff00aa,
    emissiveIntensity: 2.6,
    metalness: 0.6,
    roughness: 0.2,
  });

  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(tubeRadius + 4.4, 0.32, 12, 48),
    outerRingMat
  );
  group.add(outerRing);

  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(tubeRadius + 3.4, 0.16, 10, 48),
    innerRingMat
  );
  group.add(innerRing);

  // Decorative floating pylon segments around the portal
  const segGeo = new THREE.BoxGeometry(0.65, 1.9, 0.85);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const seg = new THREE.Mesh(segGeo, i % 2 === 0 ? outerRingMat : innerRingMat);
    const rad = tubeRadius + 5.2;
    seg.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0);
    seg.rotation.z = a + Math.PI / 2;
    group.add(seg);
  }

  group.userData = { outerRing, innerRing, outerRingMat, innerRingMat };
  return group;
}

/**
 * Obstacle: Glowing Cyber-Monolith Pillar protruding from the torus surface.
 */
export function createMonolith(accentColor = 0xff2266) {
  const group = new THREE.Group();

  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x160a1f,
    metalness: 0.85,
    roughness: 0.25,
  });

  const glowMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 2.6,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.55, 4.4, 1.55), pillarMat);
  body.position.y = 2.0;
  group.add(body);

  // Glowing edge rings
  [0.8, 2.2, 3.6].forEach((y) => {
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.16, 1.68), glowMat);
    band.position.y = y;
    group.add(band);
  });

  // Floating crystal cap
  const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), glowMat);
  cap.position.y = 4.75;
  group.add(cap);

  group.userData = { cap };
  return group;
}

/**
 * Obstacle: Wide Plasma Barrier Wall requiring the player to orbit around the tube.
 */
export function createLaserWall(accentColor = 0xff3355) {
  const group = new THREE.Group();

  const postMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d2e,
    metalness: 0.8,
    roughness: 0.3,
  });

  const beamMat = new THREE.MeshBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0.85,
  });

  [-1.9, 1.9].forEach((x) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 3.3, 8), postMat);
    post.position.set(x, 1.55, 0);
    group.add(post);
  });

  [0.9, 1.8, 2.7].forEach((y) => {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3.8, 8), beamMat);
    beam.rotation.z = Math.PI / 2;
    beam.position.set(0, y, 0);
    group.add(beam);
  });

  return group;
}

/**
 * Collectible: Floating Rotating Energy Crystal.
 */
export function createEnergyCrystal() {
  const group = new THREE.Group();

  const outerMat = new THREE.MeshStandardMaterial({
    color: 0x00ffcc,
    emissive: 0x00ffcc,
    emissiveIntensity: 2.2,
    metalness: 0.3,
    roughness: 0.1,
  });

  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), outerMat);
  crystal.scale.set(0.85, 1.35, 0.85);
  group.add(crystal);

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(1.15, 0.04, 8, 20),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65 })
  );
  group.add(halo);

  group.userData = { crystal, halo };
  return group;
}

/**
 * Interactive Boost Gate: Hyper-Ring hovering over the track surface.
 */
export function createBoostRing() {
  const group = new THREE.Group();

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffcc00,
    emissive: 0xffaa00,
    emissiveIntensity: 2.8,
  });

  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.14, 10, 28), mat);
  ring.position.y = 2.1;
  group.add(ring);

  const inner = new THREE.Mesh(
    new THREE.TorusGeometry(1.75, 0.05, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  inner.position.y = 2.1;
  group.add(inner);

  group.userData = { ring, inner };
  return group;
}
