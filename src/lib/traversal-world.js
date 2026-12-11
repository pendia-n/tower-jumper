import * as T from 'three';
import { crossingAt, routeSurfaces, bridgeEnd, stairAt } from './tower-rules.mjs';
export function installTraversalWorld(World) {
	const p = World.prototype,
		base = p.addPlatform;
	p.addPlatform = function (index) {
		base.call(this, index);
		const roof = this.platforms.at(-1),
			c = crossingAt(index);
		const ink = new T.MeshToonMaterial({ color: '#3c4650' }),
			wood = new T.MeshToonMaterial({ color: '#c48b51' }),
			paper = new T.MeshToonMaterial({ color: '#f4e8d0' });
		const rod = (a, b, r, mat, parent = roof) => {
			const d = new T.Vector3().subVectors(b, a),
				mesh = new T.Mesh(new T.CylinderGeometry(r, r, d.length(), 8), mat);
			mesh.position.copy(a).add(b).multiplyScalar(0.5);
			mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
			parent.add(mesh);
			return mesh;
		};
		const box = (w, h, d, x, y, z, mat) => {
			const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
			m.position.set(x, y, z);
			roof.add(m);
			return m;
		};
		box(4.8, 0.8, 2, 0, 0.4, -2, wood);
		for (const x of [-3, 3]) box(0.25, 2.4, 0.25, x, 1.2, -5.7, ink);
		box(6.3, 0.28, 1.5, 0, 2.2, -5.7, ink);
		const local = (v) =>
			new T.Vector3(v.x - roof.position.x, v.y - roof.position.y, v.z - roof.position.z);
		const a = local(c.start),
			end = local(c.end);
		if (c.type === 'steps') {
			for (const s of routeSurfaces(index)) {
				box(
					s.width,
					0.5,
					s.depth,
					s.x - roof.position.x,
					s.y - roof.position.y - 0.25,
					s.z - roof.position.z,
					paper
				);
				box(
					0.6,
					15,
					0.6,
					s.x - roof.position.x,
					s.y - roof.position.y - 11.5,
					s.z - roof.position.z,
					ink
				);
			}
		} else if (c.type === 'ladder') {
			end.copy(local(bridgeEnd(c)));
			// Flat wooden plates, spaced apart; ropes sag between their support posts.
			const plates = routeSurfaces(index).filter((p) => !p.stair);
			for (const [j, plate] of plates.entries()) {
				const plank = box(
					plate.width,
					0.18,
					plate.depth,
					plate.x - roof.position.x,
					plate.y - roof.position.y - 0.09,
					plate.z - roof.position.z,
					wood
				);
				plank.rotation.z = Math.sin(j * 2.7) * 0.015;
				for (const side of [-1, 1]) {
					const pin = new T.Mesh(new T.SphereGeometry(0.045, 6, 4), ink);
					pin.position.set(side * (plate.width / 2 - 0.2), 0.1, 0);
					plank.add(pin);
				}
			}
			for (const side of [-1, 1]) {
				let last = a.clone().add(new T.Vector3(side * 3.6, 1.3, 0));
				for (let j = 1; j <= 50; j++) {
					const t = j / 50,
						at = a
							.clone()
							.lerp(end, t)
							.add(new T.Vector3(side * 3.6, 1.3 - Math.sin(Math.PI * t) * 0.55, 0));
					rod(last, at, 0.045, ink);
					last = at;
				}
				for (const point of [a, end])
					rod(
						point.clone().add(new T.Vector3(side * 3.6, -0.2, 0)),
						point.clone().add(new T.Vector3(side * 3.6, 1.5, 0)),
						0.11,
						wood
					);
			}
			// A separate stair flight hugs the destination facade, above the final bridge plate.
			const rise = c.b.y + 0.15 - bridgeEnd(c).y,
				steps = Math.ceil(rise / 0.25);
			let last = null;
			for (let j = 0; j <= steps; j++) {
				const at = local(stairAt(c, bridgeEnd(c).y + (j * rise) / steps));
				box(1.05, 0.14, 0.9, at.x, at.y - 0.1, at.z, wood);
				const rail = at.clone().add(new T.Vector3(0, 1, 0.65));
				rod(at.clone().add(new T.Vector3(0, 0, 0.65)), rail, 0.045, ink);
				if (last) rod(last, rail, 0.055, ink);
				last = rail;
			}
		} else if (c.type === 'zip') {
			rod(
				a.clone().add(new T.Vector3(0, 4, 0)),
				end.clone().add(new T.Vector3(0, 4, 0)),
				0.045,
				ink
			);
			for (const point of [a, end])
				rod(point, point.clone().add(new T.Vector3(0, 5, 0)), 0.15, wood);
		} else if (c.type === 'wall') {
			const middle = a.clone().lerp(end, 0.5);
			const delta = end.clone().sub(a),
				normal = new T.Vector3(-delta.z, 0, delta.x).normalize();
			const wall = new T.Mesh(new T.BoxGeometry(0.8, 8, Math.hypot(delta.x, delta.z)), paper);
			wall.rotation.y = Math.atan2(delta.x, delta.z);
			wall.position
				.copy(middle)
				.addScaledVector(normal, 1.5)
				.add(new T.Vector3(0, 1.5, 0));
			roof.add(wall);
			rod(
				a.clone().add(new T.Vector3(1.1, 1.5, 0)),
				end.clone().add(new T.Vector3(1.1, 1.5, 0)),
				0.08,
				wood
			);
		} else {
			const pad = new T.Mesh(
				new T.CylinderGeometry(2, 2, 0.4, 24),
				new T.MeshToonMaterial({ color: '#dc8d51' })
			);
			pad.position.copy(a);
			roof.add(pad);
			const spring = new T.Mesh(new T.TorusGeometry(1.3, 0.13, 8, 24), ink);
			spring.rotation.x = Math.PI / 2;
			spring.position.copy(a).add(new T.Vector3(0, 0.3, 0));
			roof.add(spring);
		}
		roof.userData.route = c.type;
	};
}
