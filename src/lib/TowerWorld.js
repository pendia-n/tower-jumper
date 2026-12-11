import { installTraversalWorld } from './traversal-world.js';
import * as THREE from 'three';
import { installParkour } from './parkour.js';
import { installPaintedCity } from './paintedCity.js';
import { installVerifiedParkour } from './verified-parkour.js';

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

export class TowerWorld {
	constructor(
		canvas,
		{ endless = false, onUpdate = () => {}, onEnd = () => {}, onFrames = () => {} } = {}
	) {
		this.canvas = canvas;
		this.endless = endless;
		this.onUpdate = onUpdate;
		this.onEnd = onEnd;
		this.onFrames = onFrames;
		this.scene = new THREE.Scene();
		this.scene.background = new THREE.Color('#8a9ca0');
		this.scene.fog = new THREE.Fog('#82969a', 65, 260);
		this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 400);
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
		this.keyDown = (e) => {
			this.keys.add(e.code);
			if (e.code === 'Space') {
				e.preventDefault();
				if (!e.repeat) this.jump();
			}
			if (e.code === 'KeyF' || e.code === 'KeyJ') this.dash();
		};
		this.keyUp = (e) => this.keys.delete(e.code);
		this.pointerMove = (e) => {
			if (e.buttons) this.steer((e.clientX / window.innerWidth - 0.5) * 2);
		};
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
		sun.position.set(-20, 38, 17);
		sun.castShadow = true;
		sun.shadow.mapSize.set(2048, 2048);
		sun.shadow.camera.left = -80;
		sun.shadow.camera.right = 80;
		sun.shadow.camera.top = 80;
		sun.shadow.camera.bottom = -80;
		this.scene.add(sun);
		const fill = new THREE.DirectionalLight('#83b7ca', 1.25);
		fill.position.set(22, 16, -24);
		this.scene.add(fill);
		const haze = new THREE.Mesh(
			new THREE.SphereGeometry(160, 24, 16),
			new THREE.MeshBasicMaterial({
				color: '#b2c1bb',
				side: THREE.BackSide,
				transparent: true,
				opacity: 0.16
			})
		);
		this.scene.add(haze);
		this.makeSkyline();
		const ground = new THREE.Mesh(
			new THREE.PlaneGeometry(600, 600),
			new THREE.MeshStandardMaterial({ color: '#73898a', roughness: 1 })
		);
		ground.rotation.x = -Math.PI / 2;
		ground.position.y = -10;
		ground.receiveShadow = true;
		this.scene.add(ground);
		for (let i = 0; i < 10; i++) this.addPlatform(i, true);
	}

	makeSkyline() {
		const colors = ['#56666a', '#777b76', '#5c6e71', '#8a7770', '#48585c'];
		for (let side of [-1, 1])
			for (let i = 0; i < 28; i++) {
				const h = 12 + Math.random() * 40,
					w = 5 + Math.random() * 8,
					d = 7 + Math.random() * 12;
				const building = new THREE.Mesh(
					new THREE.BoxGeometry(w, h, d),
					new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.88 })
				);
				building.position.set(side * (18 + Math.random() * 65), h / 2 - 7, -i * 13 + 35);
				building.castShadow = true;
				building.receiveShadow = true;
				this.scene.add(building);
				const roof = new THREE.Mesh(
					new THREE.BoxGeometry(w * 1.02, 0.38, d * 1.02),
					new THREE.MeshStandardMaterial({ color: '#d3b38d', roughness: 0.8 })
				);
				roof.position.set(building.position.x, h - 7, building.position.z);
				roof.castShadow = true;
				this.scene.add(roof);
				for (let y = 0; y < Math.floor(h / 5); y++)
					for (let x = 0; x < 3; x++) {
						const window = new THREE.Mesh(
							new THREE.PlaneGeometry(0.72, 1.15),
							new THREE.MeshStandardMaterial({
								color: Math.random() > 0.5 ? '#e5c992' : '#587277',
								emissive: '#b4864a',
								emissiveIntensity: Math.random() > 0.55 ? 0.18 : 0.01
							})
						);
						window.position.set(
							building.position.x + ((x - 1) * w) / 3,
							-5 + y * 4.4,
							building.position.z + d / 2 + 0.02
						);
						this.scene.add(window);
					}
			}
		const sun = new THREE.Mesh(
			new THREE.SphereGeometry(7, 24, 16),
			new THREE.MeshBasicMaterial({ color: '#f3d9ae' })
		);
		sun.position.set(-44, 37, -96);
		this.scene.add(sun);
	}

	addPlatform(index, initial = false) {
		const z = initial
			? 18 - index * 10.5
			: Math.min(...this.platforms.map((p) => p.position.z)) - 10.5;
		const width = 8.5 + Math.sin(index * 2.3) * 0.8;
		const hue = ['#b68869', '#c59e78', '#778580', '#ae8c72'][index % 4];
		const group = new THREE.Group();
		const roof = new THREE.Mesh(
			new THREE.BoxGeometry(width, 0.9, 8.5),
			new THREE.MeshStandardMaterial({ color: hue, roughness: 0.8 })
		);
		roof.castShadow = true;
		roof.receiveShadow = true;
		group.add(roof);
		const rim = new THREE.Mesh(
			new THREE.BoxGeometry(width + 0.36, 0.22, 8.85),
			new THREE.MeshStandardMaterial({ color: '#e0bd8e', roughness: 0.7 })
		);
		rim.position.y = 0.48;
		group.add(rim);
		const access = new THREE.Mesh(
			new THREE.BoxGeometry(1.45, 1.6, 0.16),
			new THREE.MeshStandardMaterial({ color: '#314b50', roughness: 0.42 })
		);
		access.position.set(width * 0.32, 1.15, 2.4);
		group.add(access);
		const light = new THREE.PointLight('#f0b879', 5, 14);
		light.position.set(-width * 0.36, 2.4, 1);
		group.add(light);
		for (let k = 0; k < 4; k++) {
			const vent = new THREE.Mesh(
				new THREE.CylinderGeometry(0.4, 0.55, 0.8 + Math.random(), 8),
				new THREE.MeshStandardMaterial({ color: '#606767', roughness: 0.7 })
			);
			vent.position.set((Math.random() - 0.5) * width * 0.7, 0.75, (Math.random() - 0.5) * 5);
			group.add(vent);
		}
		group.position.set(Math.sin(index * 1.7) * 3.1, -index * 1.65, z);
		this.scene.add(group);
		this.platforms.push(group);
	}

	seedPlayer() {
		const coat = new THREE.MeshToonMaterial({ color: '#c97852' }),
			dark = new THREE.MeshToonMaterial({ color: '#26343e' }),
			skin = new THREE.MeshToonMaterial({ color: '#d9a482' }),
			bootMat = new THREE.MeshToonMaterial({ color: '#6c5042' });
		const mesh = (geometry, mat, x, y, z, parent = this.player) => {
			const m = new THREE.Mesh(geometry, mat);
			m.position.set(x, y, z);
			m.castShadow = true;
			parent.add(m);
			return m;
		};
		const torso = mesh(new THREE.CylinderGeometry(0.31, 0.25, 0.68, 16), coat, 0, 1.42, 0);
		torso.scale.z = 0.65;
		mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.17, 12), skin, 0, 1.83, 0);
		const head = mesh(new THREE.SphereGeometry(0.235, 20, 16), skin, 0, 2.06, 0);
		head.scale.set(0.9, 1.12, 0.95);
		mesh(
			new THREE.SphereGeometry(0.242, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
			dark,
			0,
			2.12,
			0
		);
		for (const side of [-1, 1])
			mesh(new THREE.SphereGeometry(0.022, 8, 6), dark, side * 0.075, 2.07, -0.203);
		mesh(new THREE.ConeGeometry(0.047, 0.1, 8), skin, 0, 2.02, -0.23).rotation.x = -Math.PI / 2;
		const scarf = mesh(
			new THREE.TorusGeometry(0.15, 0.065, 8, 16),
			new THREE.MeshToonMaterial({ color: '#e4c49c' }),
			0,
			1.8,
			0
		);
		scarf.rotation.x = Math.PI / 2;
		mesh(new THREE.BoxGeometry(0.29, 0.45, 0.16), dark, 0, 1.48, 0.21);
		this.runnerArms = [];
		this.runnerLegs = [];
		for (const side of [-1, 1]) {
			const arm = { side, shoulder: new THREE.Vector3(side * 0.34, 1.68, 0) };
			arm.upper = mesh(new THREE.CylinderGeometry(0.09, 0.08, 1, 12), coat, 0, 0, 0);
			arm.lower = mesh(new THREE.CylinderGeometry(0.078, 0.06, 1, 12), coat, 0, 0, 0);
			arm.hand = mesh(new THREE.SphereGeometry(0.085, 12, 10), skin, 0, 0, 0);
			this.runnerArms.push(arm);
			const leg = { side };
			leg.upper = mesh(new THREE.CylinderGeometry(0.12, 0.095, 1, 12), dark, 0, 0, 0);
			leg.lower = mesh(new THREE.CylinderGeometry(0.095, 0.075, 1, 12), dark, 0, 0, 0);
			leg.boot = mesh(new THREE.BoxGeometry(0.2, 0.15, 0.36), bootMat, 0, 0, 0);
			this.runnerLegs.push(leg);
		}
		this.zipGrip = new THREE.Group();
		const steel = new THREE.MeshToonMaterial({ color: '#394b55' });
		mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.4, 8), steel, 0, 3.3, 0, this.zipGrip);
		const bar = mesh(
			new THREE.CylinderGeometry(0.055, 0.055, 0.65, 10),
			steel,
			0,
			2.6,
			0,
			this.zipGrip
		);
		bar.rotation.z = Math.PI / 2;
		mesh(new THREE.TorusGeometry(0.14, 0.04, 8, 16), steel, 0, 4, 0, this.zipGrip);
		this.scene.add(this.zipGrip);
		this.zipGrip.visible = false;
		this.poseRunner?.({ vx: 0, vz: 0, grounded: true, slide: 0 });
		this.player.position.set(0, 0.59, 18);
		this.grounded = true;
		this.scene.add(this.player);
		this.cameraTarget = new THREE.Vector3(0, 5, 20);
	}

	start() {
		this.elapsed = 0;
		this.ended = false;
		this.level = 1;
		this.distance = 0;
		this.velocity.set(0, 0, 0);
		this.onUpdate({ level: this.level, distance: 0 });
	}
	steer(amount) {
		this.player.position.x = clamp(this.player.position.x + clamp(amount, -1, 1) * 0.9, -5.8, 5.8);
	}
	jump() {
		if (this.ended || this.paused || !this.grounded) return;
		this.grounded = false;
		this.velocity.y = 10.4;
	}
	pause() {
		this.paused = true;
	}
	resume() {
		this.paused = false;
		this.last = performance.now();
	}
	resize() {
		const r = this.canvas.getBoundingClientRect();
		const w = Math.max(2, r.width),
			h = Math.max(2, r.height);
		this.renderer.setSize(w, h, false);
		this.camera.aspect = w / h;
		this.camera.updateProjectionMatrix();
	}

	frame(now) {
		this.raf = requestAnimationFrame(this.frame);
		if (this.paused || this.ended) {
			this.renderer.render(this.scene, this.camera);
			return;
		}
		const dt = Math.min(0.035, (now - (this.last || now)) / 1000 || 0.016);
		this.last = now;
		this.elapsed += dt;
		const sideways =
			(this.keys.has('ArrowRight') || this.keys.has('KeyD') ? 1 : 0) -
			(this.keys.has('ArrowLeft') || this.keys.has('KeyA') ? 1 : 0);
		this.player.position.x = clamp(this.player.position.x + sideways * dt * 7.2, -5.9, 5.9);
		this.player.position.z -= dt * (this.endless ? 7.8 : 7.1);
		this.velocity.y -= 24 * dt;
		this.player.position.y += this.velocity.y * dt;
		this.grounded = false;
		const landing = this.platforms.find(
			(p) =>
				Math.abs(this.player.position.z - p.position.z) < 4.4 &&
				Math.abs(this.player.position.x - p.position.x) < 4.7 &&
				this.velocity.y <= 0 &&
				this.player.position.y <= p.position.y + 0.72 &&
				this.player.position.y >= p.position.y - 2.2
		);
		if (landing) {
			this.player.position.y = landing.position.y + 0.59;
			this.velocity.y = 0;
			this.grounded = true;
		}
		if (this.player.position.y < -7) this.finish('fall');
		if (!this.endless && this.player.position.z < -74) this.finish('destination');
		while (this.platforms.at(-1)?.position.z > this.player.position.z - 65)
			this.addPlatform(this.level++, false);
		for (const p of this.platforms)
			if (p.position.z - this.player.position.z > 65) {
				this.scene.remove(p);
				this.platforms.splice(this.platforms.indexOf(p), 1);
			}
		this.distance = Math.max(0, Math.floor((10 - this.player.position.z) * 2.4));
		this.level = Math.max(this.level, Math.floor(this.distance / 38) + 1);
		this.player.rotation.z = THREE.MathUtils.damp(this.player.rotation.z, -sideways * 0.12, 5, dt);
		this.player.children[0].rotation.x = Math.sin(this.elapsed * 8) * 0.035;
		this.cameraTarget.set(
			this.player.position.x * 0.62,
			this.player.position.y + 5.6,
			this.player.position.z + 17
		);
		this.camera.position.lerp(this.cameraTarget, 1 - Math.exp(-dt * 2.6));
		this.camera.lookAt(
			this.player.position.x * 0.4,
			this.player.position.y + 1.3,
			this.player.position.z - 12
		);
		this.onUpdate({ level: this.level, distance: this.distance });
		this.renderer.render(this.scene, this.camera);
	}

	finish(result) {
		if (this.ended) return;
		this.ended = true;
		this.onEnd(result);
	}
	dispose() {
		cancelAnimationFrame(this.raf);
		window.removeEventListener('resize', this.resize);
		window.removeEventListener('keydown', this.keyDown);
		window.removeEventListener('keyup', this.keyUp);
		this.canvas.removeEventListener('pointermove', this.pointerMove);
		this.renderer.dispose();
	}
}

installParkour(TowerWorld);

installPaintedCity(TowerWorld);

installTraversalWorld(TowerWorld);
installVerifiedParkour(TowerWorld);
