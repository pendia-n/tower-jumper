import * as T from 'three';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function installParkour(World) {
	const p = World.prototype;
	p.inkTexture = function () {
		const c = document.createElement('canvas');
		c.width = c.height = 256;
		const ctx = c.getContext('2d');
		ctx.fillStyle = '#ded1bb';
		ctx.fillRect(0, 0, 256, 256);
		let seed = 17;
		const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
		for (let i = 0; i < 2600; i++) {
			ctx.strokeStyle = i % 2 ? '#746d6430' : '#fff6df50';
			ctx.lineWidth = 0.2 + rand();
			const x = rand() * 256,
				y = rand() * 256;
			ctx.beginPath();
			ctx.moveTo(x, y);
			ctx.lineTo(x + 2 + rand() * 12, y - 1 - rand() * 3);
			ctx.stroke();
		}
		const tex = new T.CanvasTexture(c);
		tex.colorSpace = T.SRGBColorSpace;
		tex.wrapS = tex.wrapT = T.RepeatWrapping;
		tex.repeat.set(2, 3);
		return tex;
	};

	p.addPlatform = function (index) {
		const group = new T.Group(),
			width = 8 + (index % 3),
			depth = 9;
		const x = index === 0 ? 0 : Math.sin(index * 0.85) * 4.5,
			z = 18 - index * 10.5,
			y = index === 0 ? 0 : Math.sin(index * 0.7) * 1.3;
		const material = new T.MeshStandardMaterial({
			map: this.inkMap || (this.inkMap = this.inkTexture()),
			color: ['#c9b9a2', '#b9ac9c', '#c7b6ac', '#a3b2b1'][index % 4],
			roughness: 1
		});
		const body = new T.Mesh(new T.BoxGeometry(width, 22, depth), material);
		body.position.y = -11;
		body.castShadow = true;
		body.receiveShadow = true;
		group.add(body);
		const roof = new T.Mesh(
			new T.BoxGeometry(width + 0.2, 0.22, depth + 0.2),
			new T.MeshStandardMaterial({ color: '#e4d7bf', roughness: 1 })
		);
		roof.position.y = 0.1;
		roof.receiveShadow = true;
		group.add(roof);
		const edges = new T.LineSegments(
			new T.EdgesGeometry(body.geometry),
			new T.LineBasicMaterial({ color: '#34434d', transparent: true, opacity: 0.65 })
		);
		edges.position.copy(body.position);
		group.add(edges);
		for (const side of [-1, 1])
			for (let row = 0; row < 5; row++)
				for (let col = 0; col < 3; col++) {
					const w = new T.Mesh(
						new T.PlaneGeometry(0.7, 1.3),
						new T.MeshStandardMaterial({
							color: '#576d78',
							emissive: '#d9ae76',
							emissiveIntensity: row % 2 ? 0.1 : 0.02
						})
					);
					w.position.set((col - 1) * 2.1, -2 - row * 3.7, side * (depth / 2 + 0.015));
					w.rotation.y = side < 0 ? Math.PI : 0;
					group.add(w);
				}
		const marker = new T.Mesh(
			new T.TorusGeometry(0.45, 0.065, 8, 24),
			new T.MeshBasicMaterial({ color: '#e78855' })
		);
		marker.position.set(0, 1.7, -2);
		group.add(marker);
		group.position.set(x, y, z);
		group.userData = { index, width, depth, marker };
		this.scene.add(group);
		this.platforms.push(group);
	};
	p.start = function () {
		this.elapsed = 0;
		this.ended = false;
		this.paused = false;
		this.level = 1;
		this.cleared = 0;
		this.distance = 0;
		this.velocity.set(0, 0, 0);
		this.player.position.set(0, 0.15, 18);
		this.grounded = true;
		this.coyote = 0.12;
		this.jumpBuffer = 0;
		this.dashLeft = 0;
		this.dashCooldown = 0;
		this.nextIndex = 10;
		this.last = performance.now();
		this.onUpdate({
			level: 1,
			distance: 0,
			cleared: 0,
			notice: 'Fictional parkour only. Never attempt jumps between real towers or buildings.'
		});
	};
	p.jump = function () {
		if (this.ended || this.paused) return;
		this.jumpBuffer = 0.14;
	};
	p.dash = function () {
		if (this.ended || this.paused || this.dashCooldown > 0) return;
		this.dashLeft = 0.16;
		this.dashCooldown = 0.9;
		this.velocity.z = -22;
		this.velocity.y = Math.max(0, this.velocity.y);
	};
	p.steer = function (amount) {
		this.touchX = clamp(amount, -1, 1);
	};
	p.frame = function (now) {
		this.raf = requestAnimationFrame(this.frame);
		const dt = Math.min(0.035, Math.max(0, (now - (this.last || now)) / 1000));
		this.last = now;
		if (this.paused || this.ended) {
			this.renderer.render(this.scene, this.camera);
			return;
		}
		this.elapsed += dt;
		this.dashCooldown = Math.max(0, (this.dashCooldown || 0) - dt);
		this.coyote = this.grounded ? 0.12 : Math.max(0, (this.coyote || 0) - dt);
		this.jumpBuffer = Math.max(0, (this.jumpBuffer || 0) - dt);
		let sx =
				(this.keys.has('ArrowRight') || this.keys.has('KeyD') ? 1 : 0) -
				(this.keys.has('ArrowLeft') || this.keys.has('KeyA') ? 1 : 0),
			forward =
				(this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
				(this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
		sx += this.touchX || 0;
		forward += this.touchForward || 0;
		const len = Math.max(1, Math.hypot(sx, forward)),
			speed = this.keys.has('ShiftLeft') ? 11 : 8.2;
		if (this.jumpBuffer > 0 && this.coyote > 0) {
			this.velocity.y = 11.5;
			this.grounded = false;
			this.coyote = 0;
			this.jumpBuffer = 0;
		}
		if (this.dashLeft > 0) {
			this.dashLeft -= dt;
			this.velocity.y = Math.max(this.velocity.y, 0);
		} else {
			const rate = 1 - Math.exp(-10 * (this.grounded ? 1 : 0.45) * dt);
			this.velocity.x = T.MathUtils.lerp(this.velocity.x, (sx / len) * speed, rate);
			this.velocity.z = T.MathUtils.lerp(this.velocity.z, (-forward / len) * speed, rate);
			const held = this.keys.has('Space') || this.touchJump;
			this.velocity.y = Math.max(
				-40,
				this.velocity.y - (this.velocity.y > 0 && !held ? 58 : 30) * dt
			);
		}
		const prev = this.player.position.clone();
		this.player.position.addScaledVector(this.velocity, dt);
		this.grounded = false;
		const landing = this.platforms.find(
			(q) =>
				Math.abs(this.player.position.x - q.position.x) < q.userData.width / 2 - 0.2 &&
				Math.abs(this.player.position.z - q.position.z) < q.userData.depth / 2 - 0.15 &&
				prev.y >= q.position.y + 0.1 &&
				this.player.position.y <= q.position.y + 0.15 &&
				this.velocity.y <= 0
		);
		if (landing) {
			this.player.position.y = landing.position.y + 0.15;
			this.velocity.y = 0;
			this.grounded = true;
			const index = landing.userData.index;
			if (index > this.cleared) {
				this.cleared = index;
				this.level = index + 1;
				this.onUpdate({ level: this.level, cleared: this.cleared, distance: this.distance });
			}
			if (!this.endless && index >= 8) this.finish('destination');
		}
		if (this.player.position.y < -12) this.finish('fall');
		while (this.platforms.at(-1)?.position.z > this.player.position.z - 95)
			this.addPlatform(this.nextIndex++);
		for (const q of [...this.platforms])
			if (q.position.z - this.player.position.z > 60) {
				this.scene.remove(q);
				this.platforms.splice(this.platforms.indexOf(q), 1);
			}
		for (const q of this.platforms) {
			q.userData.marker.rotation.y = this.elapsed;
			q.userData.marker.position.y = 1.7 + Math.sin(this.elapsed * 2) * 0.12;
		}
		this.distance = Math.max(this.distance, Math.floor(18 - this.player.position.z));
		this.player.rotation.y = T.MathUtils.lerp(
			this.player.rotation.y,
			Math.atan2(-this.velocity.x, -this.velocity.z),
			Math.min(1, dt * 10)
		);
		const moving = Math.hypot(this.velocity.x, this.velocity.z) > 0.3;
		this.player.children.forEach((c, i) => {
			if (i > 2 && c.isMesh) c.rotation.x = moving ? Math.sin(this.elapsed * 9 + i) * 0.3 : 0;
		});
		this.cameraTarget.set(
			this.player.position.x * 0.8,
			this.player.position.y + 4.4,
			this.player.position.z + 10
		);
		this.camera.position.lerp(this.cameraTarget, 1 - Math.exp(-dt * 9));
		this.camera.lookAt(
			this.player.position.x,
			this.player.position.y + 1.4,
			this.player.position.z - 5
		);
		this.onUpdate({ level: this.level, distance: this.distance, cleared: this.cleared });
		this.renderer.render(this.scene, this.camera);
	};
}
