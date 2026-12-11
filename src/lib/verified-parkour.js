import * as T from 'three';
import { newRun, advance, TICK } from './tower-rules.mjs';
export function installVerifiedParkour(World) {
	const p = World.prototype,
		start = p.start;
	p.poseRunner = function (s) {
		const climb = s.traversal?.phase === 'climb',
			zip = s.traversal?.type === 'zip',
			moving = Math.min(1, Math.hypot(s.vx, s.vz) / 8.2),
			phase = this.elapsed * (climb ? 7 : 11);
		if (climb || zip) this.player.rotation.y = 0;
		const segment = (mesh, a, b) => {
			const d = b.clone().sub(a);
			mesh.position.copy(a).add(b).multiplyScalar(0.5);
			mesh.scale.y = d.length();
			mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
		};
		for (const arm of this.runnerArms || []) {
			const swing = Math.sin(phase + (arm.side > 0 ? Math.PI : 0));
			const shoulder = arm.shoulder,
				hand = zip
					? new T.Vector3(arm.side * 0.24, 2.6, 0)
					: climb
						? new T.Vector3(arm.side * 0.34, 1.9 + swing * 0.32, -0.28)
						: new T.Vector3(
								arm.side * 0.36,
								1.0,
								Math.sin(phase + (arm.side > 0 ? 0 : Math.PI)) * moving * 0.28
							);
			const elbow = shoulder
				.clone()
				.lerp(hand, 0.52)
				.add(new T.Vector3(arm.side * 0.08, 0, zip ? 0.14 : -0.1));
			segment(arm.upper, shoulder, elbow);
			segment(arm.lower, elbow, hand);
			arm.hand.position.copy(hand);
		}
		for (const leg of this.runnerLegs || []) {
			const wave = Math.sin(phase + (leg.side > 0 ? Math.PI : 0)),
				hip = new T.Vector3(leg.side * 0.16, 1.07, 0),
				foot = new T.Vector3(
					leg.side * 0.17,
					climb ? 0.35 + Math.max(0, wave) * 0.4 : 0.14 + Math.max(0, wave) * moving * 0.2,
					climb ? -0.22 : wave * moving * 0.34
				),
				knee = hip
					.clone()
					.lerp(foot, 0.5)
					.add(new T.Vector3(0, 0, -0.12 - (climb ? 0.18 : 0)));
			segment(leg.upper, hip, knee);
			segment(leg.lower, knee, foot);
			leg.boot.position.copy(foot);
		}
		this.player.scale.y = s.slide ? 0.65 : 1;
		if (this.zipGrip) {
			this.zipGrip.visible = !!zip;
			this.zipGrip.position.copy(this.player.position);
		}
	};
	p.start = function () {
		start.call(this);
		this.sim = newRun();
		this.accumulator = 0;
		this.queuedJump = false;
		this.queuedDash = false;
		this.controlFrames = [];
		this.last = performance.now();
	};
	p.jump = function () {
		if (!this.ended && !this.paused) this.queuedJump = true;
	};
	p.dash = function () {
		if (!this.ended && !this.paused) this.queuedDash = true;
	};
	p.frame = function (now) {
		this.raf = requestAnimationFrame(this.frame);
		const dt = Math.min(0.05, Math.max(0, (now - (this.last || now)) / 1000));
		this.last = now;
		if (this.paused || this.ended || !this.sim) {
			this.renderer.render(this.scene, this.camera);
			return;
		}
		this.accumulator += dt;
		this.elapsed += dt;
		while (this.accumulator >= TICK && !this.sim.ended) {
			let bits = 0;
			const k = this.keys;
			if (k.has('KeyA') || k.has('ArrowLeft') || this.touchX < -0.2) bits |= 1;
			if (k.has('KeyD') || k.has('ArrowRight') || this.touchX > 0.2) bits |= 2;
			if (k.has('KeyW') || k.has('ArrowUp') || this.touchForward > 0.2) bits |= 4;
			if (k.has('KeyS') || k.has('ArrowDown') || this.touchForward < -0.2) bits |= 8;
			if (k.has('ShiftLeft') || k.has('ShiftRight')) bits |= 16;
			if (k.has('Space') || this.touchJump) bits |= 32;
			if (this.queuedDash) bits |= 64;
			if (this.queuedJump) bits |= 128;
			if (k.has('ControlLeft') || k.has('ControlRight') || this.touchSlide) bits |= 256;
			if (k.has('KeyE') || this.touchTraverse) bits |= 512;
			this.queuedJump = this.queuedDash = false;
			advance(this.sim, bits);
			this.controlFrames.push(bits);
			this.accumulator -= TICK;
			if (this.controlFrames.length >= 120) {
				this.onFrames?.(this.controlFrames);
				this.controlFrames = [];
			}
		}
		const s = this.sim;
		this.player.position.set(s.x, s.y, s.z);
		this.velocity.set(s.vx, s.vy, s.vz);
		this.grounded = s.grounded;
		this.cleared = s.cleared;
		this.level = s.cleared + 1;
		this.distance = Math.max(this.distance, Math.floor(18 - s.z));
		while (this.platforms.at(-1)?.position.z > s.z - 300) this.addPlatform(this.nextIndex++);
		for (const q of [...this.platforms])
			if (q.position.z - s.z > 160) {
				this.scene.remove(q);
				this.platforms.splice(this.platforms.indexOf(q), 1);
			}
		for (const q of this.platforms) {
			q.userData.marker.rotation.y = this.elapsed;
			q.userData.marker.position.y = 1.7 + Math.sin(this.elapsed * 2) * 0.12;
		}
		if (Math.hypot(s.vx, s.vz) > 0.3) this.player.rotation.y = Math.atan2(-s.vx, -s.vz);
		this.cameraTarget.set(s.x * 0.8, s.y + 7, s.z + 16);
		this.camera.position.lerp(this.cameraTarget, 1 - Math.exp(-dt * 9));
		this.camera.lookAt(s.x, s.y + 1.4, s.z - 9);
		this.poseRunner(s);
		this.onUpdate({
			level: this.level,
			distance: this.distance,
			cleared: this.cleared,
			action: s.action
		});
		this.renderer.render(this.scene, this.camera);
		if (s.ended || (!this.endless && s.cleared >= 8)) {
			if (this.controlFrames.length) {
				this.onFrames?.(this.controlFrames);
				this.controlFrames = [];
			}
			this.finish(s.ended ? 'fall' : 'destination');
		}
	};
}
