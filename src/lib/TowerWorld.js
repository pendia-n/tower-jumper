import {installTraversalWorld} from './traversal-world.js';
import * as THREE from 'three';
import { installParkour } from './parkour.js';
import { installPaintedCity } from './paintedCity.js';
import { installVerifiedParkour } from './verified-parkour.js';

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

export class TowerWorld {
  constructor(canvas, { endless = false, onUpdate = () => {}, onEnd = () => {}, onFrames = () => {} } = {}) {
    this.canvas = canvas;
    this.endless = endless;
    this.onUpdate = onUpdate;
    this.onEnd = onEnd;
    this.onFrames=onFrames;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#8a9ca0');
    this.scene.fog = new THREE.Fog('#82969a', 65, 260);
    this.camera = new THREE.PerspectiveCamera(48, 1, .1, 400);
    this.camera.position.set(0, 9, 22);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.platforms = [];
    this.keys = new Set();
    this.player = new THREE.Group();
    this.velocity = new THREE.Vector3();
    this.level = 1;
    this.distance = 0;
    this.paused = false;
    this.ended = false;
    this.elapsed = 0;
    this.seedWorld();
    this.seedPlayer();
    this.resize = this.resize.bind(this);
    this.keyDown = e => { this.keys.add(e.code); if (e.code === 'Space') { e.preventDefault(); this.jump(); } if(e.code==='KeyF'||e.code==='KeyJ')this.dash(); };
    this.keyUp = e => this.keys.delete(e.code);
    this.pointerMove = e => { if (e.buttons) this.steer((e.clientX / window.innerWidth - .5) * 2); };
    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', this.keyDown);
    window.addEventListener('keyup', this.keyUp);
    canvas.addEventListener('pointermove', this.pointerMove);
    this.resize();
    this.frame = this.frame.bind(this);
    this.raf = requestAnimationFrame(this.frame);
  }

  seedWorld() {
    this.scene.add(new THREE.HemisphereLight('#e4f0e9', '#27343a', 2.1));
    const sun = new THREE.DirectionalLight('#ffe3bf', 3.2);
    sun.position.set(-20, 38, 17); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.left = -80; sun.shadow.camera.right = 80;
    sun.shadow.camera.top = 80; sun.shadow.camera.bottom = -80;
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight('#83b7ca', 1.25); fill.position.set(22, 16, -24); this.scene.add(fill);
    const haze = new THREE.Mesh(new THREE.SphereGeometry(160, 24, 16), new THREE.MeshBasicMaterial({ color: '#b2c1bb', side: THREE.BackSide, transparent: true, opacity: .16 }));
    this.scene.add(haze);
    this.makeSkyline();
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: '#73898a', roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -10; ground.receiveShadow = true; this.scene.add(ground);
    for (let i = 0; i < 10; i++) this.addPlatform(i, true);
  }

  makeSkyline() {
    const colors = ['#56666a', '#777b76', '#5c6e71', '#8a7770', '#48585c'];
    for (let side of [-1, 1]) for (let i = 0; i < 28; i++) {
      const h = 12 + Math.random() * 40, w = 5 + Math.random() * 8, d = 7 + Math.random() * 12;
      const building = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: .88 }));
      building.position.set(side * (18 + Math.random() * 65), h / 2 - 7, -i * 13 + 35);
      building.castShadow = true; building.receiveShadow = true; this.scene.add(building);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, .38, d * 1.02), new THREE.MeshStandardMaterial({ color: '#d3b38d', roughness: .8 }));
      roof.position.set(building.position.x, h - 7, building.position.z); roof.castShadow = true; this.scene.add(roof);
      for (let y = 0; y < Math.floor(h / 5); y++) for (let x = 0; x < 3; x++) {
        const window = new THREE.Mesh(new THREE.PlaneGeometry(.72, 1.15), new THREE.MeshStandardMaterial({ color: Math.random() > .5 ? '#e5c992' : '#587277', emissive: '#b4864a', emissiveIntensity: Math.random() > .55 ? .18 : .01 }));
        window.position.set(building.position.x + (x - 1) * w / 3, -5 + y * 4.4, building.position.z + d / 2 + .02); this.scene.add(window);
      }
    }
    const sun = new THREE.Mesh(new THREE.SphereGeometry(7, 24, 16), new THREE.MeshBasicMaterial({ color: '#f3d9ae' }));
    sun.position.set(-44, 37, -96); this.scene.add(sun);
  }

  addPlatform(index, initial = false) {
    const z = initial ? 18 - index * 10.5 : Math.min(...this.platforms.map(p => p.position.z)) - 10.5;
    const width = 8.5 + Math.sin(index * 2.3) * .8;
    const hue = ['#b68869', '#c59e78', '#778580', '#ae8c72'][index % 4];
    const group = new THREE.Group();
    const roof = new THREE.Mesh(new THREE.BoxGeometry(width, .9, 8.5), new THREE.MeshStandardMaterial({ color: hue, roughness: .8 }));
    roof.castShadow = true; roof.receiveShadow = true; group.add(roof);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(width + .36, .22, 8.85), new THREE.MeshStandardMaterial({ color: '#e0bd8e', roughness: .7 }));
    rim.position.y = .48; group.add(rim);
    const access = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.6, .16), new THREE.MeshStandardMaterial({ color: '#314b50', roughness: .42 }));
    access.position.set(width * .32, 1.15, 2.4); group.add(access);
    const light = new THREE.PointLight('#f0b879', 5, 14); light.position.set(-width * .36, 2.4, 1); group.add(light);
    for (let k = 0; k < 4; k++) {
      const vent = new THREE.Mesh(new THREE.CylinderGeometry(.4, .55, .8 + Math.random(), 8), new THREE.MeshStandardMaterial({ color: '#606767', roughness: .7 }));
      vent.position.set((Math.random() - .5) * width * .7, .75, (Math.random() - .5) * 5); group.add(vent);
    }
    group.position.set(Math.sin(index * 1.7) * 3.1, -index * 1.65, z);
    this.scene.add(group); this.platforms.push(group);
  }

  seedPlayer() {
    const coat = new THREE.MeshStandardMaterial({ color: '#e3a06f', roughness: .7 });
    const dark = new THREE.MeshStandardMaterial({ color: '#263239', roughness: .9 });
    const skin = new THREE.MeshStandardMaterial({ color: '#c88d68', roughness: .9 });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.43, .85, 5, 10), coat); torso.position.y = 1.7; torso.castShadow = true; this.player.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.31, 16, 12), skin); head.position.y = 2.48; head.castShadow = true; this.player.add(head);
    const hood = new THREE.Mesh(new THREE.SphereGeometry(.34, 16, 12, 0, Math.PI * 2, 0, Math.PI * .56), dark); hood.position.y = 2.56; this.player.add(hood);
    for (let side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(.13, .52, 4, 8), dark); leg.position.set(side * .18, .64, 0); leg.castShadow = true; leg.name='runner-leg';this.player.add(leg);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(.3, .18, .48), new THREE.MeshStandardMaterial({ color: '#b68a60' })); boot.position.set(side * .18, .28, .12); this.player.add(boot);
    }
    this.runnerArms = [];
    for (const side of [-1, 1]) {
      const arm = new THREE.Group(); arm.position.set(side * .48, 2.0, 0);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(.14, .35, 8, 16), coat); upper.position.y = -.22; arm.add(upper);
      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(.11, .33, 8, 16), coat); forearm.position.set(0, -.62, .06); arm.add(forearm);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(.12, 16, 12), skin); hand.scale.set(.85, 1.15, .8); hand.position.set(0, -.87, .08); arm.add(hand);
      arm.traverse(o => { if (o.isMesh) o.castShadow = true; }); this.player.add(arm); this.runnerArms.push(arm);
    }
    this.player.position.set(0, .59, 18); this.grounded = true; this.scene.add(this.player);
    this.cameraTarget = new THREE.Vector3(0, 5, 20);
  }

  start() { this.elapsed = 0; this.ended = false; this.level = 1; this.distance = 0; this.velocity.set(0, 0, 0); this.onUpdate({ level: this.level, distance: 0 }); }
  steer(amount) { this.player.position.x = clamp(this.player.position.x + clamp(amount, -1, 1) * .9, -5.8, 5.8); }
  jump() { if (this.ended || this.paused || !this.grounded) return; this.grounded = false; this.velocity.y = 10.4; }
  pause() { this.paused = true; }
  resume() { this.paused = false; this.last = performance.now(); }
  resize() { const r = this.canvas.getBoundingClientRect(); const w = Math.max(2, r.width), h = Math.max(2, r.height); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }

  frame(now) {
    this.raf = requestAnimationFrame(this.frame);
    if (this.paused || this.ended) { this.renderer.render(this.scene, this.camera); return; }
    const dt = Math.min(.035, (now - (this.last || now)) / 1000 || .016); this.last = now; this.elapsed += dt;
    const sideways = (this.keys.has('ArrowRight') || this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('ArrowLeft') || this.keys.has('KeyA') ? 1 : 0);
    this.player.position.x = clamp(this.player.position.x + sideways * dt * 7.2, -5.9, 5.9);
    this.player.position.z -= dt * (this.endless ? 7.8 : 7.1);
    this.velocity.y -= 24 * dt; this.player.position.y += this.velocity.y * dt; this.grounded = false;
    const landing = this.platforms.find(p => Math.abs(this.player.position.z - p.position.z) < 4.4 && Math.abs(this.player.position.x - p.position.x) < 4.7 && this.velocity.y <= 0 && this.player.position.y <= p.position.y + .72 && this.player.position.y >= p.position.y - 2.2);
    if (landing) { this.player.position.y = landing.position.y + .59; this.velocity.y = 0; this.grounded = true; }
    if (this.player.position.y < -7) this.finish('fall');
    if (!this.endless && this.player.position.z < -74) this.finish('destination');
    while (this.platforms.at(-1)?.position.z > this.player.position.z - 65) this.addPlatform(this.level++, false);
    for (const p of this.platforms) if (p.position.z - this.player.position.z > 65) { this.scene.remove(p); this.platforms.splice(this.platforms.indexOf(p), 1); }
    this.distance = Math.max(0, Math.floor((10 - this.player.position.z) * 2.4));
    this.level = Math.max(this.level, Math.floor(this.distance / 38) + 1);
    this.player.rotation.z = THREE.MathUtils.damp(this.player.rotation.z, -sideways * .12, 5, dt);
    this.player.children[0].rotation.x = Math.sin(this.elapsed * 8) * .035;
    this.cameraTarget.set(this.player.position.x * .62, this.player.position.y + 5.6, this.player.position.z + 17);
    this.camera.position.lerp(this.cameraTarget, 1 - Math.exp(-dt * 2.6));
    this.camera.lookAt(this.player.position.x * .4, this.player.position.y + 1.3, this.player.position.z - 12);
    this.onUpdate({ level: this.level, distance: this.distance });
    this.renderer.render(this.scene, this.camera);
  }

  finish(result) { if (this.ended) return; this.ended = true; this.onEnd(result); }
  dispose() { cancelAnimationFrame(this.raf); window.removeEventListener('resize', this.resize); window.removeEventListener('keydown', this.keyDown); window.removeEventListener('keyup', this.keyUp); this.canvas.removeEventListener('pointermove', this.pointerMove); this.renderer.dispose(); }
}

installParkour(TowerWorld);

installPaintedCity(TowerWorld);

installTraversalWorld(TowerWorld)
installVerifiedParkour(TowerWorld);
