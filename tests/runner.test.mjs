import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { TowerWorld } from '../src/lib/TowerWorld.js';
test('articulated runner has posed limbs and both hands attach to cable handle', () => {
	const w = Object.create(TowerWorld.prototype);
	Object.assign(w, { player: new T.Group(), scene: new T.Scene(), elapsed: 0 });
	w.seedPlayer();
	assert.equal(w.runnerArms.length, 2);
	assert.equal(w.runnerLegs.length, 2);
	for (const limb of w.runnerArms) assert.ok(limb.upper.scale.y > 0.2);
	w.poseRunner({ vx: 0, vz: 0, slide: 0, traversal: { type: 'zip' } });
	assert.ok(w.zipGrip.visible);
	for (const arm of w.runnerArms) {
		assert.equal(arm.hand.position.y, 2.6);
		assert.ok(Math.abs(arm.hand.position.x) < 0.325);
	}
	w.poseRunner({ vx: 0, vz: 0, slide: 0, grounded: true });
	assert.equal(w.zipGrip.visible, false);
	w.player.traverse((o) => {
		assert.ok(
			Number.isFinite(o.position.x) &&
				Number.isFinite(o.position.y) &&
				Number.isFinite(o.position.z)
		);
	});
});
