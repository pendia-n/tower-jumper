import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newRun, advance, platformAt, crossingAt, routeSurfaces } from '../src/lib/tower-rules.mjs';
test('towers have at least fifty metres of clear separation', () => {
	for (let i = 0; i < 100; i++) {
		const a = platformAt(i),
			b = platformAt(i + 1);
		assert.ok(Math.abs(a.z - b.z) - 20 >= 50);
	}
});
test('rendered roof lip accepts player overlap', () => {
	const s = newRun();
	s.x = 10.1;
	s.y = 0.2;
	s.vy = -2;
	s.grounded = false;
	for (let i = 0; i < 4; i++) advance(s, 0);
	assert.ok(s.grounded);
	assert.ok(!s.ended);
});
for (const i of [2, 3, 4])
	test('crossing ' + crossingAt(i).type + ' reaches next roof without teleporting', () => {
		const s = newRun(),
			c = crossingAt(i);
		Object.assign(s, { cleared: i, x: c.start.x, y: c.start.y, z: c.start.z });
		let last = { ...s },
			maxStep = 0;
		for (let t = 0; t < 3000 && s.cleared === i && !s.ended; t++) {
			advance(s, 4 | 512);
			maxStep = Math.max(maxStep, Math.hypot(s.x - last.x, s.y - last.y, s.z - last.z));
			last = { ...s };
		}
		assert.equal(s.cleared, i + 1);
		assert.ok(maxStep < 2);
		assert.ok(s.grounded);
	});
test('ladder climb waits for forward input', () => {
	const s = newRun();
	s.traversal = { type: 'ladder', phase: 'climb', progress: 1 };
	s.y = -7;
	advance(s, 0);
	assert.equal(s.y, -7);
	advance(s, 4);
	assert.ok(s.y > -7);
});
test('short stepping route is traversable using repeated real jumps', () => {
	const s = newRun(),
		c = crossingAt(1);
	Object.assign(s, { cleared: 1, x: c.start.x, y: c.start.y, z: c.start.z, vz: -8.2 });
	for (let i = 0; i < 4000 && !s.ended && s.cleared === 1; i++) {
		let b = 4 | 32;
		const support = [platformAt(1), ...routeSurfaces(1)].find(
			(p) => Math.abs(s.z - p.z) <= p.depth / 2 + 0.24 && Math.abs(s.y - p.y - 0.15) < 0.1
		);
		if (s.grounded && support && s.z < support.z - support.depth / 2 + 1) b |= 128;
		const targetX =
			c.start.x +
			(c.end.x - c.start.x) * Math.max(0, Math.min(1, (c.start.z - s.z) / (c.start.z - c.end.z)));
		if (s.x < targetX - 0.15) b |= 2;
		else if (s.x > targetX + 0.15) b |= 1;
		advance(s, b);
	}
	assert.equal(s.cleared, 2);
	assert.ok(!s.ended);
});

test('wide bridge gaps and manual zigzag stairs remain physically traversable', () => {
	const s = newRun(),
		c = crossingAt(0),
		route = routeSurfaces(0);
	Object.assign(s, { x: c.start.x, y: c.start.y, z: c.start.z });
	let index = 0,
		steps = 0,
		jumps = 0,
		maxStep = 0,
		last = { ...s };
	for (let i = 0; i < 15000 && !s.ended && s.cleared === 0; i++) {
		let goal = route[index] || { ...platformAt(1), z: platformAt(1).z + 8 };
		if (
			s.grounded &&
			Math.abs(s.x - goal.x) < goal.width / 2 + 0.05 &&
			Math.abs(s.z - goal.z) < goal.depth / 2 + 0.05 &&
			(goal.stair ? s.y >= goal.y + 0.05 : Math.abs(s.y - goal.y - 0.15) < 0.1)
		) {
			if (goal.stair) steps++;
			index++;
			goal = route[index] || { ...platformAt(1), z: platformAt(1).z + 8 };
		}
		const dx = goal.x - s.x - s.vx * 0.12,
			dz = goal.z - s.z - s.vz * 0.12;
		let bits = 32;
		if (dx > 0.12) bits |= 2;
		else if (dx < -0.12) bits |= 1;
		if (dz < -0.12) bits |= 4;
		else if (dz > 0.12) bits |= 8;
		if (s.grounded && !goal.stair && Math.hypot(goal.x - s.x, goal.z - s.z) > 1) {
			bits |= 128;
			jumps++;
		}
		advance(s, bits);
		assert.ok(!s.traversal || s.traversal.type === 'ledge');
		maxStep = Math.max(maxStep, Math.hypot(s.x - last.x, s.y - last.y, s.z - last.z));
		last = { ...s };
	}
	assert.equal(s.cleared, 1);
	assert.ok(jumps >= 8);
	assert.ok(steps > 30);
	assert.ok(maxStep < 0.8);
	assert.ok(!s.ended);
});
test('walking straight without jumping falls through visibly wide bridge gaps', () => {
	const s = newRun(),
		c = crossingAt(0);
	Object.assign(s, { x: c.start.x, y: c.start.y, z: c.start.z });
	for (let i = 0; i < 1800 && !s.ended; i++) advance(s, 4 | 512);
	assert.ok(s.ended);
	const plates = routeSurfaces(0)
		.filter((p) => !p.stair)
		.slice(0, 8);
	for (let i = 1; i < plates.length; i++) {
		assert.ok(
			Math.abs(plates[i].z - plates[i - 1].z) - (plates[i].depth + plates[i - 1].depth) / 2 > 2.5
		);
		assert.ok(plates[i].width >= 3.3 && plates[i].width <= 6.6);
	}
});
test('triple jump requires separate presses, fourth jump is rejected', () => {
	const s = newRun();
	for (let i = 1; i <= 3; i++) {
		advance(s, 128 | 32);
		assert.equal(s.jumps, i);
		advance(s, 32);
	}
	const vy = s.vy;
	advance(s, 128 | 32);
	assert.equal(s.jumps, 3);
	assert.ok(s.vy < vy);
	const held = newRun();
	for (let i = 0; i < 12; i++) advance(held, 128 | 32);
	assert.equal(held.jumps, 1);
});
test('solid destination facade blocks forward entry below roof height', () => {
	const p = platformAt(1),
		s = newRun();
	Object.assign(s, { x: p.x, z: p.z + 10.5, y: p.y - 5, vy: 0, vz: -10, grounded: false });
	for (let i = 0; i < 20; i++) advance(s, 4);
	assert.ok(s.z >= p.z + 10.35);
	assert.ok(!s.ended);
});
test('bridge plates have genuine unsupported gaps and no automatic crossing', () => {
	const plates = routeSurfaces(0)
		.filter((p) => !p.stair)
		.slice(0, 8);
	for (let i = 1; i < plates.length; i++)
		assert.ok(
			Math.abs(plates[i].z - plates[i - 1].z) > (plates[i].depth + plates[i - 1].depth) / 2
		);
	const s = newRun(),
		c = crossingAt(0);
	Object.assign(s, { x: c.start.x, y: c.start.y, z: c.start.z });
	advance(s, 4 | 512);
	assert.equal(s.traversal, null);
});

test('each bridge has deterministic varied 2x–4x plank dimensions', () => {
	for (const index of [0, 5, 10, 15]) {
		const plates = routeSurfaces(index)
			.filter((p) => !p.stair)
			.slice(0, 8);
		assert.equal(new Set(plates.map((p) => p.width)).size, 8);
		assert.equal(Math.min(...plates.map((p) => p.width)), 3.3);
		assert.equal(Math.max(...plates.map((p) => p.width)), 6.6);
		for (const p of plates) {
			assert.ok(p.depth >= 1.7 && p.depth <= 3.4);
			assert.ok(Math.abs(p.width / 1.65 - p.depth / 0.85) < 1e-8);
		}
		assert.deepEqual(
			plates,
			routeSurfaces(index)
				.filter((p) => !p.stair)
				.slice(0, 8)
		);
	}
});
