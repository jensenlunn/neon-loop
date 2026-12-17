import * as THREE from 'three';

/**
 * Custom GLSL Shader for the giant glowing 3D Toroidal Loop Track.
 * Features anti-aliased procedural neon grid, travelling energy pulses, and Fresnel edge glow.
 */
export function createTrackMaterial(primaryColor = 0x00f3ff, secondaryColor = 0xff00aa) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPrimary: { value: new THREE.Color(primaryColor) },
      uSecondary: { value: new THREE.Color(secondaryColor) },
      uPulseSpeed: { value: 1.0 },
      uBoost: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;

      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform float uPulseSpeed;
      uniform float uBoost;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;

      void main() {
        // High-frequency neon circuit grid
        vec2 gridUv = vec2(vUv.x * 96.0, vUv.y * 16.0);
        vec2 grid = abs(fract(gridUv - 0.5) - 0.5) / fwidth(gridUv);
        float line = min(grid.x, grid.y);
        float gridMask = 1.0 - min(line, 1.0);

        // Major longitudinal energy rails
        float railUv = abs(fract(vUv.y * 4.0 - 0.5) - 0.5) / fwidth(vUv.y * 4.0);
        float railMask = 1.0 - smoothstep(0.0, 1.8, railUv);

        // Travelling synthwave energy pulse around the loop
        float wave = sin(vUv.x * 6.2831853 * 6.0 - uTime * 3.5 * uPulseSpeed) * 0.5 + 0.5;
        wave = pow(wave, 5.0);

        // Fresnel rim glow
        vec3 viewDir = normalize(vViewPos);
        float fresnel = pow(1.0 - abs(dot(normalize(vNormal), viewDir)), 2.6);

        // Dark obsidian base surface
        vec3 baseCol = vec3(0.018, 0.024, 0.055);
        vec3 gridCol = mix(uPrimary, uSecondary, wave * 0.85 + uBoost * 0.4);

        vec3 color = baseCol;
        color += gridCol * gridMask * (0.55 + wave * 0.9 + uBoost * 0.5);
        color += uSecondary * railMask * 0.95;
        color += uPrimary * fresnel * 0.65;

        gl_FragColor = vec4(color, 1.0);
      }
    `,
    side: THREE.FrontSide,
  });
}

/**
 * Custom GLSL Shader for the Central Dyson Singularity Core at (0, 0, 0).
 */
export function createCoreMaterial(primaryColor = 0x00f3ff, secondaryColor = 0xff00aa) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPrimary: { value: new THREE.Color(primaryColor) },
      uSecondary: { value: new THREE.Color(secondaryColor) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vPos;
      varying vec3 vViewPos;
      uniform float uTime;

      void main() {
        vPos = position;
        float disp = sin(position.x * 0.45 + uTime * 2.0) *
                     cos(position.y * 0.45 - uTime * 1.7) *
                     sin(position.z * 0.45 + uTime * 1.3) * 0.9;
        vec3 displaced = position + normal * disp;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
        vViewPos = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      varying vec3 vNormal;
      varying vec3 vPos;
      varying vec3 vViewPos;

      void main() {
        vec3 viewDir = normalize(vViewPos);
        float fresnel = pow(1.0 - abs(dot(normalize(vNormal), viewDir)), 2.2);
        float bands = sin(vPos.y * 0.6 + uTime * 3.0 + sin(vPos.x * 0.4) * 2.0) * 0.5 + 0.5;
        vec3 col = mix(vec3(0.02, 0.01, 0.06), uSecondary, bands * 0.7);
        col += uPrimary * fresnel * 2.2;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}
