import * as T from 'three';
export function installPaintedCity(World) {
	const p = World.prototype,
		baseWorld = p.seedWorld,
		basePlatform = p.addPlatform;
	p.inkEdges = function (mesh) {
		const edges = new T.LineSegments(
			new T.EdgesGeometry(mesh.geometry, 20),
			new T.LineBasicMaterial({ color: '#3e434b', transparent: true, opacity: 0.65 })
		);
		edges.position.copy(mesh.position);
		edges.rotation.copy(mesh.rotation);
		edges.scale.copy(mesh.scale);
		mesh.parent.add(edges);
		return edges;
	};
	p.seedWorld = function () {
		baseWorld.call(this);
		this.scene.background = new T.Color('#eeeae0');
		this.scene.fog = new T.Fog('#eeeae0', 55, 175);
		this.renderer.toneMapping = T.NoToneMapping;
		this.renderer.shadowMap.enabled = false;
		this.scene.traverse((o) => {
			if (o.isMesh && o.material && !o.material.transparent) {
				const old = o.material;
				o.material = new T.MeshToonMaterial({
					color: old.color,
					map: old.map || null,
					side: old.side
				});
				if (o.geometry.type === 'PlaneGeometry' && o.position.y === -10)
					o.material.color.set('#e5dfd3');
			}
		});
	};
	p.makeSkyline = function () {
		const plaster = new T.MeshToonMaterial({ color: '#f4f0e5' }),
			roof = new T.MeshToonMaterial({ color: '#df8050' }),
			ink = new T.MeshBasicMaterial({ color: '#565863', side: T.DoubleSide });
		for (const side of [-1, 1])
			for (let i = 0; i < 36; i++) {
				const x = side * (40 + (i % 5) * 8),
					z = 30 - i * 8,
					h = 12 + ((i * 7) % 21),
					w = 4 + (i % 3) * 1.3;
				const tower = new T.Group();
				tower.position.set(x, -10, z);
				this.scene.add(tower);
				const body = new T.Mesh(
					i % 3 === 0 ? new T.CylinderGeometry(w * 0.6, w * 0.6, h, 8) : new T.BoxGeometry(w, h, w),
					plaster
				);
				body.position.y = h / 2;
				tower.add(body);
				this.inkEdges(body);
				const hat = new T.Mesh(new T.ConeGeometry(w * 0.9, 4 + (i % 3), i % 3 === 0 ? 8 : 4), roof);
				hat.position.y = h + 2;
				hat.rotation.y = i % 3 === 0 ? 0 : Math.PI / 4;
				tower.add(hat);
				this.inkEdges(hat);
				for (let row = 0; row < Math.floor(h / 3); row++)
					for (const col of [-1, 1]) {
						const shape = new T.Shape();
						shape.moveTo(-0.25, 0);
						shape.lineTo(-0.25, 0.6);
						shape.quadraticCurveTo(0, 1, 0.25, 0.6);
						shape.lineTo(0.25, 0);
						shape.closePath();
						const win = new T.Mesh(new T.ShapeGeometry(shape), ink);
						win.position.set(col * w * 0.23, 2 + row * 3, w * 0.51);
						tower.add(win);
					}
				for (let j = 0; j < 9; j++) {
					const points = [
						new T.Vector3(-w / 2, 1 + (j * h) / 10, w / 2 + 0.03),
						new T.Vector3(w / 2, 1 + (j * h) / 10 + 0.06, w / 2 + 0.03)
					];
					const line = new T.Line(
						new T.BufferGeometry().setFromPoints(points),
						new T.LineBasicMaterial({ color: '#85817c', transparent: true, opacity: 0.18 })
					);
					tower.add(line);
				}
			}
	};
	p.addPlatform = function (index) {
		basePlatform.call(this, index);
		const g = this.platforms.at(-1),
			w = g.userData.width;
		g.children
			.filter((o) => o.isMesh)
			.forEach((o) => {
				if (o.geometry.type === 'BoxGeometry')
					o.material = new T.MeshToonMaterial({
						color: o.geometry.parameters.height > 1 ? '#f0ebdd' : '#e8cdb2',
						map: this.inkMap
					});
			});
		const roofMat = new T.MeshToonMaterial({ color: '#dc7a45' });
		for (const side of [-1, 1]) {
			const turret = new T.Mesh(
				new T.CylinderGeometry(0.7, 0.7, 2.4, 8),
				new T.MeshToonMaterial({ color: '#f1e9d8' })
			);
			turret.position.set(side * (w / 2 - 0.65), 1.2, -2.5);
			g.add(turret);
			this.inkEdges(turret);
			const cone = new T.Mesh(new T.ConeGeometry(1.05, 1.8, 8), roofMat);
			cone.position.set(side * (w / 2 - 0.65), 3.3, -2.5);
			g.add(cone);
			this.inkEdges(cone);
		}
		for (let j = 0; j < 10; j++) {
			const x = ((j % 5) - 2) * 1.1,
				z = (Math.floor(j / 5) - 0.5) * 3;
			const line = new T.Line(
				new T.BufferGeometry().setFromPoints([
					new T.Vector3(x, 0.23, z),
					new T.Vector3(x + 0.55, 0.23, z + 0.13)
				]),
				new T.LineBasicMaterial({ color: '#746b5d', transparent: true, opacity: 0.27 })
			);
			g.add(line);
		}
		g.userData.marker.material.color.set('#e39453');
	};
}
