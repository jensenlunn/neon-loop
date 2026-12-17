# NEON LOOP // 3D Infinite Cyber-Runner

A 3D WebGL space-circuit runner built with **Three.js**, **UnrealBloomPass HDR post-processing**, **custom GLSL shaders**, **procedural 3D models**, **Time-Echo Ghost replays**, and a **zero-asset Web Audio synthwave engine**.

Configured out-of-the-box for free **Cloudflare Workers (Static Assets)** deployment with zero build step.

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

## Deploy to Cloudflare Workers (Free)

### Option 1: Git Integration in Dashboard (Recommended)
1. Go to **Cloudflare Dashboard → Workers & Pages → Create → Workers → Import a repository**.
2. Select the `neon-loop` repository.
3. Keep the defaults (Wrangler auto-detects `wrangler.jsonc`):
   - **Build command**: *(leave empty)*
   - **Deploy command**: `npx wrangler deploy`
4. Click **Deploy** — live on `https://neon-loop.<your-subdomain>.workers.dev` in ~15 seconds.

### Option 2: Wrangler CLI
```bash
npx wrangler deploy
```

### Local Preview
```bash
npx wrangler dev
```
