import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { createTrackMaterial, createCoreMaterial } from './Shaders.js';
import {
  createPlayerShip,
  createGhostShip,
  createLoopPortal,
  createMonolith,
  createLaserWall,
  createEnergyCrystal,
  createBoostRing,
} from './Models.js';
import { AudioEngine } from './AudioEngine.js';

const MAJOR_RADIUS = 68;
const TUBE_RADIUS = 7.6;
const SHIP_ALTITUDE = 1.65;

const THEMES = [
  { name: 'CYBER CYAN', primary: 0x00f3ff, secondary: 0xff00aa, hazard: 0xff2266 },
  { name: 'SOLAR FLARE', primary: 0xffb700, secondary: 0xff2a55, hazard: 0xff0044 },
  { name: 'EMERALD MATRIX', primary: 0x00ff99, secondary: 0x7700ff, hazard: 0xff3388 },
  { name: 'HYPER PLASMA', primary: 0x7b5cff, secondary: 0x00f3ff, hazard: 0xff5500 },
  { name: 'CRIMSON OVERDRIVE', primary: 0xff2a6d, secondary: 0x05d9e8, hazard: 0xffcc00 },
];

export class NeonLoopGame {
  constructor(container, callbacks) {
    this.container = container;
    this.cb = callbacks;
    this.audio = new AudioEngine();

    // Game state
    this.state = 'MENU'; // MENU | PLAYING | PAUSED | GAMEOVER
    this.time = 0;
    this.loopCount = 1;
    this.score = 0;
    this.combo = 1;
    this.crystalsCollected = 0;
    this.bestScore = Number(localStorage.getItem('neon_loop_best') || 0);
    this.maxLoop = Number(localStorage.getItem('neon_loop_max_loop') || 1);

    // Player coordinates on torus: u in [0, 2PI), v in (-inf, +inf)
    this.u = 0.08;
    this.v = Math.PI * 0.5;
    this.vVelocity = 0;
    this.bankAngle = 0;
    this.baseAngularSpeed = 0.24; // radians/sec around major loop
    this.boostTimer = 0;
    this.shieldActive = true;
    this.invulnTimer = 0;
    this.chronoEnergy = 100;
    this.chronoActive = false;
    this.shakeIntensity = 0;

    // Ghost Echo recording & playback
    this.currentRecording = [];
    this.ghostRecording = [];
    this.ghostSyncCooldown = 0;

    // Input flags
    this.keys = { left: false, right: false, boost: false, chrono: false };
    this.pointerSteer = 0;

    // Dynamic world entities
    this.obstacles = [];
    this.crystals = [];
    this.boostRings = [];
    this.particles = [];

    // Reusable vectors/matrices to avoid GC spikes
    this._tmpPos = new THREE.Vector3();
    this._tmpT = new THREE.Vector3();
    this._tmpN = new THREE.Vector3();
    this._tmpB = new THREE.Vector3();
    this._tmpMat = new THREE.Matrix4();
    this._camTargetPos = new THREE.Vector3();
    this._camLookPos = new THREE.Vector3();
    this._camUp = new THREE.Vector3(0, 1, 0);

    this._initScene();
    this._buildWorld();
    this._populateLoopEntities(1);

    this.clock = new THREE.Clock();
    this._animate = this._animate.bind(this);
    requestAnimationFrame(this._animate);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x02030a);
    this.scene.fog = new THREE.FogExp2(0x030510, 0.0052);

    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(68, w / h, 0.2, 600);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.container.appendChild(this.renderer.domElement);

    // Post-processing with UnrealBloomPass for authentic neon HDR glow
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 1.15, 0.45, 0.22);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Lighting
    const ambient = new THREE.AmbientLight(0x4466aa, 1.1);
    this.scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.4);
    dirLight.position.set(40, 80, 40);
    this.scene.add(dirLight);

    window.addEventListener('resize', () => this._onResize());
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  /**
   * Computes exact position and right-handed orthonormal basis on the Torus at (u, v, altitude).
   * Basis: X = +B (right around tube), Y = +N (surface normal), Z = -T (backward; -Z is forward).
   */
  _computeTorusFrame(u, v, altitude, outPos, outMat, outN) {
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    const cosV = Math.cos(v);
    const sinV = Math.sin(v);

    // Normal outward from tube surface
    const nx = cosV * cosU;
    const ny = sinV;
    const nz = cosV * sinU;

    // Forward tangent along +u
    const tx = -sinU;
    const ty = 0;
    const tz = cosU;

    // Right binormal (T x N = dN/dv)
    const bx = -sinV * cosU;
    const by = cosV;
    const bz = -sinV * sinU;

    const rho = TUBE_RADIUS + altitude;
    outPos.set(
      MAJOR_RADIUS * cosU + rho * nx,
      rho * ny,
      MAJOR_RADIUS * sinU + rho * nz
    );

    if (outN) outN.set(nx, ny, nz);

    if (outMat) {
      this._tmpB.set(bx, by, bz);
      this._tmpN.set(nx, ny, nz);
      this._tmpT.set(-tx, -ty, -tz); // +Z = -T so ship nose (-Z) points forward
      outMat.makeBasis(this._tmpB, this._tmpN, this._tmpT);
    }
  }

  _buildWorld() {
    // 1. Giant 3D Toroidal Loop Track (aligned to XZ plane by rotating TorusGeometry around X)
    const torusGeo = new THREE.TorusGeometry(MAJOR_RADIUS, TUBE_RADIUS, 36, 160);
    torusGeo.rotateX(Math.PI / 2);
    this.trackMaterial = createTrackMaterial(THEMES[0].primary, THEMES[0].secondary);
    this.trackMesh = new THREE.Mesh(torusGeo, this.trackMaterial);
    this.scene.add(this.trackMesh);

    // 2. Central Dyson Singularity Core at (0, 0, 0)
    this.coreGroup = new THREE.Group();
    this.coreMaterial = createCoreMaterial(THEMES[0].primary, THEMES[0].secondary);
    const coreSphere = new THREE.Mesh(new THREE.IcosahedronGeometry(11.5, 4), this.coreMaterial);
    this.coreGroup.add(coreSphere);

    this.coreRings = [];
    const ringConfigs = [
      { r: 17, tube: 0.25, color: 0x00f3ff, rot: [0.6, 0.2, 0] },
      { r: 22, tube: 0.2, color: 0xff00aa, rot: [-0.8, 0.5, 0.3] },
      { r: 28, tube: 0.16, color: 0x7b5cff, rot: [1.1, -0.4, 0.6] },
    ];
    ringConfigs.forEach((cfg) => {
      const mesh = new THREE.Mesh(
        new THREE.TorusGeometry(cfg.r, cfg.tube, 10, 64),
        new THREE.MeshStandardMaterial({
          color: cfg.color,
          emissive: cfg.color,
          emissiveIntensity: 2.2,
        })
      );
      mesh.rotation.set(...cfg.rot);
      this.coreGroup.add(mesh);
      this.coreRings.push(mesh);
    });
    this.scene.add(this.coreGroup);

    // 3. Colossal Loop Portal Gate at u = 0
    this.portal = createLoopPortal(TUBE_RADIUS);
    this.portal.position.set(MAJOR_RADIUS, 0, 0);
    this.portal.rotation.y = Math.PI / 2;
    this.scene.add(this.portal);

    // 4. Deep Space Starfield
    const starCount = 2600;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const palette = [new THREE.Color(0x00f3ff), new THREE.Color(0xff00aa), new THREE.Color(0xffffff), new THREE.Color(0x88aaff)];
    for (let i = 0; i < starCount; i++) {
      const r = 135 + Math.random() * 240;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const c = palette[i % palette.length];
      starColors[i * 3] = c.r;
      starColors[i * 3 + 1] = c.g;
      starColors[i * 3 + 2] = c.b;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 1.35,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
    });
    this.starfield = new THREE.Points(starGeo, starMat);
    this.scene.add(this.starfield);

    // 5. Player Ship & Ghost Echo Ship
    this.playerShip = createPlayerShip();
    this.scene.add(this.playerShip);

    this.ghostShip = createGhostShip();
    this.ghostShip.visible = false;
    this.scene.add(this.ghostShip);

    // Entity container
    this.entityGroup = new THREE.Group();
    this.scene.add(this.entityGroup);
  }

  _clearEntities() {
    while (this.entityGroup.children.length > 0) {
      this.entityGroup.remove(this.entityGroup.children[0]);
    }
    this.obstacles = [];
    this.crystals = [];
    this.boostRings = [];
  }

  _populateLoopEntities(loopNum) {
    this._clearEntities();
    const theme = THEMES[(loopNum - 1) % THEMES.length];

    // Obstacles scale gracefully with loop count
    const obstacleCount = Math.min(44, 18 + loopNum * 4);
    for (let i = 0; i < obstacleCount; i++) {
      // Leave a safe zone right around the Loop Portal (u = 0)
      const u = 0.24 + (i / obstacleCount) * (Math.PI * 2 - 0.44) + (Math.random() - 0.5) * 0.04;
      const v = Math.random() * Math.PI * 2;
      const isWall = loopNum >= 2 && Math.random() < 0.35;

      const mesh = isWall ? createLaserWall(theme.hazard) : createMonolith(theme.hazard);
      this._placeOnTorus(mesh, u, v, 0);
      this.entityGroup.add(mesh);
      this.obstacles.push({
        mesh,
        u,
        v,
        radiusV: isWall ? 0.33 : 0.19,
        radiusU: 0.032,
        isWall,
        spinSpeed: loopNum >= 3 && Math.random() < 0.35 ? (Math.random() > 0.5 ? 0.45 : -0.45) : 0,
      });
    }

    // Energy Crystals (arranged in graceful arcs)
    const crystalArcs = 9;
    for (let a = 0; a < crystalArcs; a++) {
      const baseU = 0.32 + (a / crystalArcs) * (Math.PI * 2 - 0.55);
      const baseV = Math.random() * Math.PI * 2;
      const vStep = (Math.random() > 0.5 ? 1 : -1) * 0.14;
      for (let k = 0; k < 3; k++) {
        const u = baseU + k * 0.042;
        const v = baseV + k * vStep;
        const mesh = createEnergyCrystal();
        this._placeOnTorus(mesh, u, v, 1.7);
        this.entityGroup.add(mesh);
        this.crystals.push({ mesh, u, v, collected: false });
      }
    }

    // Boost Hyper-Rings
    const ringCount = 5;
    for (let r = 0; r < ringCount; r++) {
      const u = 0.55 + (r / ringCount) * (Math.PI * 2 - 0.9);
      const v = Math.random() * Math.PI * 2;
      const mesh = createBoostRing();
      this._placeOnTorus(mesh, u, v, 0);
      this.entityGroup.add(mesh);
      this.boostRings.push({ mesh, u, v, triggered: false });
    }
  }

  _placeOnTorus(obj, u, v, altitude) {
    this._computeTorusFrame(u, v, altitude, this._tmpPos, this._tmpMat);
    obj.position.copy(this._tmpPos);
    obj.quaternion.setFromRotationMatrix(this._tmpMat);
  }

  _applyTheme(loopNum) {
    const theme = THEMES[(loopNum - 1) % THEMES.length];
    this.trackMaterial.uniforms.uPrimary.value.setHex(theme.primary);
    this.trackMaterial.uniforms.uSecondary.value.setHex(theme.secondary);
    this.coreMaterial.uniforms.uPrimary.value.setHex(theme.primary);
    this.coreMaterial.uniforms.uSecondary.value.setHex(theme.secondary);
    this.portal.userData.outerRingMat.color.setHex(theme.primary);
    this.portal.userData.outerRingMat.emissive.setHex(theme.primary);
    this.portal.userData.innerRingMat.color.setHex(theme.secondary);
    this.portal.userData.innerRingMat.emissive.setHex(theme.secondary);
  }

  _spawnBurst(pos, colorHex, count = 24, speed = 16) {
    const geo = new THREE.OctahedronGeometry(0.24, 0);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2
      )
        .normalize()
        .multiplyScalar(speed * (0.4 + Math.random() * 0.8));
      this.scene.add(m);
      this.particles.push({ mesh: m, vel, life: 0.75 + Math.random() * 0.45 });
    }
  }

  startGame() {
    this.audio.startMusic();
    this.state = 'PLAYING';
    this.loopCount = 1;
    this.score = 0;
    this.combo = 1;
    this.crystalsCollected = 0;
    this.u = 0.08;
    this.v = Math.PI * 0.5;
    this.vVelocity = 0;
    this.bankAngle = 0;
    this.boostTimer = 0;
    this.shieldActive = true;
    this.invulnTimer = 0;
    this.chronoEnergy = 100;
    this.chronoActive = false;
    this.currentRecording = [];
    this.ghostRecording = [];
    this.ghostShip.visible = false;
    this.playerShip.visible = true;

    this._applyTheme(1);
    this._populateLoopEntities(1);
    this.audio.setTempo(128);
    this.cb.onBanner('LOOP 01 // ENGAGED');
    this._emitHUD();
  }

  togglePause() {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
      this.audio.setChronoFilter(true);
      this.cb.onPauseChange(true);
    } else if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.audio.setChronoFilter(false);
      this.cb.onPauseChange(false);
    }
  }

  setMute(muted) {
    this.audio.setMuted(muted);
  }

  _triggerGameOver() {
    this.state = 'GAMEOVER';
    this.playerShip.visible = false;
    this.audio.playCrash();
    this.audio.stopMusic();
    this.shakeIntensity = 1.6;
    this._spawnBurst(this.playerShip.position, 0xff2266, 48, 26);
    this._spawnBurst(this.playerShip.position, 0x00f3ff, 28, 20);

    const finalScore = Math.floor(this.score);
    if (finalScore > this.bestScore) {
      this.bestScore = finalScore;
      localStorage.setItem('neon_loop_best', String(this.bestScore));
    }
    if (this.loopCount > this.maxLoop) {
      this.maxLoop = this.loopCount;
      localStorage.setItem('neon_loop_max_loop', String(this.maxLoop));
    }

    this.cb.onGameOver({
      score: finalScore,
      loops: this.loopCount - 1,
      crystals: this.crystalsCollected,
      best: this.bestScore,
    });
  }

  _angleDiff(a, b) {
    let d = (a - b) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d);
  }

  _updatePlaying(rawDt) {
    // Chrono Slow-Mo
    const wantsChrono = this.keys.chrono && this.chronoEnergy > 2;
    this.chronoActive = wantsChrono;
    if (this.chronoActive) {
      this.chronoEnergy = Math.max(0, this.chronoEnergy - rawDt * 34);
    } else {
      this.chronoEnergy = Math.min(100, this.chronoEnergy + rawDt * 12);
    }
    this.audio.setChronoFilter(this.chronoActive);
    this.cb.onChronoChange(this.chronoActive);

    const timeScale = this.chronoActive ? 0.42 : 1.0;
    const dt = rawDt * timeScale;

    // Speed calculation
    const loopSpeedScale = 1 + (this.loopCount - 1) * 0.14;
    const manualBoost = this.keys.boost ? 1.32 : 1.0;
    const ringBoost = this.boostTimer > 0 ? 1.55 : 1.0;
    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - rawDt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - rawDt);
    if (this.ghostSyncCooldown > 0) this.ghostSyncCooldown = Math.max(0, this.ghostSyncCooldown - rawDt);

    const totalSpeedMult = loopSpeedScale * manualBoost * ringBoost;
    const angularSpeed = this.baseAngularSpeed * totalSpeedMult;

    // Advance along the loop
    const prevU = this.u;
    this.u += angularSpeed * dt;
    this.score += angularSpeed * dt * 220 * this.combo * (this.keys.boost ? 1.5 : 1);

    // Steering around the tube (v)
    let steerInput = this.pointerSteer;
    if (this.keys.left) steerInput -= 1;
    if (this.keys.right) steerInput += 1;
    steerInput = THREE.MathUtils.clamp(steerInput, -1.35, 1.35);

    const targetVVel = steerInput * 3.1;
    this.vVelocity = THREE.MathUtils.lerp(this.vVelocity, targetVVel, 1 - Math.exp(-12 * rawDt));
    this.v += this.vVelocity * dt;

    // Smooth visual banking
    const targetBank = -this.vVelocity * 0.24;
    this.bankAngle = THREE.MathUtils.lerp(this.bankAngle, targetBank, 1 - Math.exp(-10 * rawDt));

    // Record player's path for next loop's Ghost Echo
    this.currentRecording.push({ u: this.u % (Math.PI * 2), v: this.v });

    // Check Loop Completion (crossing 2*PI -> 0)
    if (this.u >= Math.PI * 2) {
      this.u -= Math.PI * 2;
      this.loopCount += 1;
      this.score += 1000 * this.loopCount;
      this.shieldActive = true;
      this.chronoEnergy = Math.min(100, this.chronoEnergy + 35);

      // Promote current recording to Ghost Echo
      this.ghostRecording = this.currentRecording;
      this.currentRecording = [];
      this.ghostShip.visible = this.ghostRecording.length > 10;

      const theme = THEMES[(this.loopCount - 1) % THEMES.length];
      this._applyTheme(this.loopCount);
      this._populateLoopEntities(this.loopCount);
      this.audio.setTempo(128 + (this.loopCount - 1) * 7);
      this.audio.playLoopComplete();
      this.cb.onBanner(`LOOP ${String(this.loopCount).padStart(2, '0')} // ${theme.name}`);
    }

    // Position Player Ship
    this._computeTorusFrame(this.u, this.v, SHIP_ALTITUDE, this._tmpPos, this._tmpMat, this._tmpN);
    this.playerShip.position.copy(this._tmpPos);
    this.playerShip.quaternion.setFromRotationMatrix(this._tmpMat);
    this.playerShip.rotateZ(this.bankAngle);

    // Animate thrusters & shield
    const flameScale = 0.8 + totalSpeedMult * 0.45 + Math.sin(this.time * 45) * 0.15;
    this.playerShip.userData.flames.forEach((f) => {
      f.scale.set(1, 1, flameScale);
    });
    this.playerShip.userData.shieldMesh.visible = this.shieldActive;
    this.playerShip.userData.shieldMesh.rotation.y += rawDt * 1.4;
    this.playerShip.userData.shieldMesh.rotation.x += rawDt * 0.9;

    // Update Ghost Echo Ship
    if (this.ghostShip.visible && this.ghostRecording.length > 0) {
      const idx = Math.floor((this.u / (Math.PI * 2)) * (this.ghostRecording.length - 1));
      const sample = this.ghostRecording[THREE.MathUtils.clamp(idx, 0, this.ghostRecording.length - 1)];
      this._placeOnTorus(this.ghostShip, sample.u, sample.v, SHIP_ALTITUDE + 0.35);
      this.ghostShip.userData.aura.rotation.z += rawDt * 4;

      // Ghost Echo Sync Bonus when flying close to your past self!
      if (
        this.ghostSyncCooldown <= 0 &&
        this._angleDiff(this.u, sample.u) < 0.04 &&
        this._angleDiff(this.v, sample.v) < 0.25
      ) {
        this.ghostSyncCooldown = 4.0;
        this.score += 350 * this.combo;
        this.chronoEnergy = Math.min(100, this.chronoEnergy + 25);
        this.audio.playCrystal(this.combo + 3);
        this._spawnBurst(this.ghostShip.position, 0x00ffaa, 16, 12);
        this.cb.onBanner('ECHO SYNC +350');
      }
    }

    // Update dynamic obstacles & check collisions
    for (const obs of this.obstacles) {
      if (obs.spinSpeed !== 0) {
        obs.v += obs.spinSpeed * dt;
        this._placeOnTorus(obs.mesh, obs.u, obs.v, 0);
      }
      if (obs.mesh.userData.cap) {
        obs.mesh.userData.cap.rotation.y += rawDt * 2.4;
      }

      if (
        this.invulnTimer <= 0 &&
        this._angleDiff(this.u, obs.u) < obs.radiusU &&
        this._angleDiff(this.v, obs.v) < obs.radiusV
      ) {
        if (this.shieldActive) {
          this.shieldActive = false;
          this.invulnTimer = 1.4;
          this.combo = 1;
          this.shakeIntensity = 0.9;
          this.audio.playShieldHit();
          this._spawnBurst(this.playerShip.position, 0x00f3ff, 26, 18);
          this.cb.onDamageFlash();
          this.cb.onBanner('SHIELD ABSORBED');
        } else {
          this.cb.onDamageFlash();
          this._triggerGameOver();
          return;
        }
      }
    }

    // Update Crystals & Pickup
    for (const c of this.crystals) {
      if (c.collected) continue;
      c.mesh.userData.crystal.rotation.y += rawDt * 2.8;
      c.mesh.userData.halo.rotation.x += rawDt * 3.2;

      if (this._angleDiff(this.u, c.u) < 0.04 && this._angleDiff(this.v, c.v) < 0.24) {
        c.collected = true;
        c.mesh.visible = false;
        this.crystalsCollected += 1;
        this.combo = Math.min(10, Number((this.combo + 0.5).toFixed(1)));
        this.score += 150 * this.combo;
        this.chronoEnergy = Math.min(100, this.chronoEnergy + 10);
        this.audio.playCrystal(this.combo);
        this._spawnBurst(c.mesh.position, 0x00ffcc, 14, 14);
      }
    }

    // Update Boost Rings
    for (const ring of this.boostRings) {
      ring.mesh.userData.ring.rotation.z += rawDt * 2.5;
      ring.mesh.userData.inner.rotation.z -= rawDt * 4.0;

      if (!ring.triggered && this._angleDiff(this.u, ring.u) < 0.045 && this._angleDiff(this.v, ring.v) < 0.28) {
        ring.triggered = true;
        this.boostTimer = 2.2;
        this.score += 300 * this.combo;
        this.shakeIntensity = 0.35;
        this.audio.playBoost();
        this._spawnBurst(ring.mesh.position, 0xffcc00, 18, 16);
        this.cb.onBanner('HYPER BOOST!');
      }
    }

    // Dynamic FOV & Track Shader Boost
    const targetFov = this.chronoActive ? 60 : Math.min(96, 68 + (totalSpeedMult - 1) * 18);
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-6 * rawDt));
    this.camera.updateProjectionMatrix();

    this.trackMaterial.uniforms.uPulseSpeed.value = totalSpeedMult * timeScale;
    this.trackMaterial.uniforms.uBoost.value = THREE.MathUtils.lerp(
      this.trackMaterial.uniforms.uBoost.value,
      this.boostTimer > 0 || this.keys.boost ? 1.0 : 0.0,
      0.1
    );

    // Chase Camera smoothly orbiting behind player
    this._computeTorusFrame(this.u - 0.145, this.v, SHIP_ALTITUDE + 4.3, this._camTargetPos, null, this._tmpN);
    this._computeTorusFrame(this.u + 0.14, this.v, SHIP_ALTITUDE + 0.8, this._camLookPos, null, null);

    if (this.shakeIntensity > 0.01) {
      this._camTargetPos.x += (Math.random() - 0.5) * this.shakeIntensity;
      this._camTargetPos.y += (Math.random() - 0.5) * this.shakeIntensity;
      this._camTargetPos.z += (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.exp(-8 * rawDt);
    }

    this.camera.position.lerp(this._camTargetPos, 1 - Math.exp(-10 * rawDt));
    this._camUp.lerp(this._tmpN, 1 - Math.exp(-8 * rawDt)).normalize();
    this.camera.up.copy(this._camUp);
    this.camera.lookAt(this._camLookPos);

    this._emitHUD(totalSpeedMult);
  }

  _emitHUD(speedMult = 1) {
    this.cb.onHUDUpdate({
      score: Math.floor(this.score),
      best: Math.max(this.bestScore, Math.floor(this.score)),
      combo: this.combo,
      loop: this.loopCount,
      loopProgress: (this.u / (Math.PI * 2)) * 100,
      speed: speedMult,
      shield: this.shieldActive,
      chrono: this.chronoEnergy,
    });
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      } else {
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += dt * 6;
        p.mesh.rotation.y += dt * 6;
        const s = Math.max(0.01, p.life);
        p.mesh.scale.setScalar(s);
      }
    }
  }

  _animate() {
    requestAnimationFrame(this._animate);
    const rawDt = Math.min(this.clock.getDelta(), 0.05);
    this.time += rawDt;

    // Always animate ambient shaders, Dyson Core, Portal, and Stars
    this.trackMaterial.uniforms.uTime.value = this.time;
    this.coreMaterial.uniforms.uTime.value = this.time;
    this.coreRings.forEach((ring, idx) => {
      ring.rotation.x += rawDt * (0.25 + idx * 0.12);
      ring.rotation.y += rawDt * (0.35 - idx * 0.08);
    });
    this.portal.userData.outerRing.rotation.z += rawDt * 0.5;
    this.portal.userData.innerRing.rotation.z -= rawDt * 0.8;
    this.starfield.rotation.y += rawDt * 0.012;

    if (this.state === 'PLAYING') {
      this._updatePlaying(rawDt);
    } else if (this.state === 'MENU' || this.state === 'GAMEOVER') {
      // Dramatic cinematic orbit around the glowing 3D Torus & Dyson Core
      const camAngle = this.time * 0.16;
      const radius = MAJOR_RADIUS + 26;
      this.camera.position.set(
        Math.cos(camAngle) * radius,
        24 + Math.sin(this.time * 0.4) * 8,
        Math.sin(camAngle) * radius
      );
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(0, 0, 0);

      // Keep ship cruising along the track during menu attract mode
      if (this.state === 'MENU') {
        this.u = (this.u + rawDt * 0.25) % (Math.PI * 2);
        this._placeOnTorus(this.playerShip, this.u, Math.PI * 0.5, SHIP_ALTITUDE);
      }
    }

    this._updateParticles(rawDt);
    this.composer.render();
  }
}
