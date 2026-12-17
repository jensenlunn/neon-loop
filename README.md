# NEON LOOP // 3D Infinite Cyber-Runner

A 3D WebGL space-circuit runner built with **Three.js**, **UnrealBloomPass HDR post-processing**, **custom GLSL shaders**, **procedural 3D models**, **Time-Echo Ghost replays**, and a **zero-asset Web Audio synthwave engine**.

Zero build step required — designed for instant free deployment on **Cloudflare Pages**.

## Core Features
- **3D Toroidal Loop Circuit**: Fly along a colossal glowing 3D torus suspended around a pulsing Dyson Singularity Core. Roll 360° freely around the tube to dodge monoliths and laser walls.
- **Time-Loop Ghost Echo**: Completing each 360° orbit shifts the visual color palette, accelerates the tempo, mutates the obstacles, and spawns a holographic **Ghost Echo** replaying your exact previous loop. Fly near your Ghost Echo for an **ECHO SYNC** bonus!
- **Chrono Phase (Bullet-Time)**: Hold `SPACE` or `SHIFT` to bend time, accompanied by a live Web Audio low-pass filter sweep.
- **Procedural 3D Models & GLSL Shaders**: Multi-part 3D cyber-fighter with glowing ion thrusters, energy shield bubble, custom Fresnel neon grid shader, and particle explosions.

## Controls
| Input | Action |
|---|---|
| `A` / `D` or `←` / `→` | Orbit 360° around the loop tube |
| `W` / `↑` | Overdrive Boost |
| `SPACE` / `SHIFT` | Chrono Slow-Mo |
| Mouse / Touch Drag | Steer smoothly on desktop or mobile |
| `P` / `M` | Pause / Mute Audio |

## Deploy to Cloudflare Pages (Free)

### Option 1: Git Integration (Recommended)
1. Go to **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
2. Select the `neon-loop` repository.
3. Configure build settings:
   - **Framework preset**: `None`
   - **Build command**: *(leave empty)*
   - **Build output directory**: `/`
4. Click **Save and Deploy** — live in ~15 seconds.

### Option 2: Wrangler CLI
```bash
npx wrangler pages deploy . --project-name=neon-loop
```
