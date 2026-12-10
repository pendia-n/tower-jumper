import {newRun,advance,TICK} from './tower-rules.mjs';
export function installVerifiedParkour(World){
 const p=World.prototype,start=p.start;
 p.start=function(){start.call(this);this.sim=newRun();this.accumulator=0;this.queuedJump=false;this.queuedDash=false;this.controlFrames=[];this.last=performance.now()};
 p.jump=function(){if(!this.ended&&!this.paused)this.queuedJump=true};
 p.dash=function(){if(!this.ended&&!this.paused)this.queuedDash=true};
 p.frame=function(now){
  this.raf=requestAnimationFrame(this.frame);const dt=Math.min(.05,Math.max(0,(now-(this.last||now))/1000));this.last=now;
  if(this.paused||this.ended||!this.sim){this.renderer.render(this.scene,this.camera);return}
  this.accumulator+=dt;this.elapsed+=dt;
  while(this.accumulator>=TICK&&!this.sim.ended){
   let bits=0;const k=this.keys;
   if(k.has('KeyA')||k.has('ArrowLeft')||this.touchX<-.2)bits|=1;
   if(k.has('KeyD')||k.has('ArrowRight')||this.touchX>.2)bits|=2;
   if(k.has('KeyW')||k.has('ArrowUp')||this.touchForward>.2)bits|=4;
   if(k.has('KeyS')||k.has('ArrowDown')||this.touchForward<-.2)bits|=8;
   if(k.has('ShiftLeft')||k.has('ShiftRight'))bits|=16;
   if(k.has('Space')||this.touchJump)bits|=32;
   if(this.queuedDash)bits|=64;
   if(this.queuedJump)bits|=128;
   if(k.has('ControlLeft')||k.has('ControlRight')||this.touchSlide)bits|=256;
   if(k.has('KeyE')||this.touchTraverse)bits|=512;
   this.queuedJump=this.queuedDash=false;
   advance(this.sim,bits);this.controlFrames.push(bits);this.accumulator-=TICK;
   if(this.controlFrames.length>=120){this.onFrames?.(this.controlFrames);this.controlFrames=[]}
  }
  const s=this.sim;this.player.position.set(s.x,s.y,s.z);this.velocity.set(s.vx,s.vy,s.vz);this.grounded=s.grounded;this.cleared=s.cleared;this.level=s.cleared+1;this.distance=Math.max(this.distance,Math.floor(18-s.z));
  while(this.platforms.at(-1)?.position.z>s.z-300)this.addPlatform(this.nextIndex++);
  for(const q of [...this.platforms])if(q.position.z-s.z>160){this.scene.remove(q);this.platforms.splice(this.platforms.indexOf(q),1)}
  for(const q of this.platforms){q.userData.marker.rotation.y=this.elapsed;q.userData.marker.position.y=1.7+Math.sin(this.elapsed*2)*.12}
  if(Math.hypot(s.vx,s.vz)>.3)this.player.rotation.y=Math.atan2(-s.vx,-s.vz);
  this.cameraTarget.set(s.x*.8,s.y+7,s.z+16);this.camera.position.lerp(this.cameraTarget,1-Math.exp(-dt*9));this.camera.lookAt(s.x,s.y+1.4,s.z-9);
  for (const [i,arm] of (this.runnerArms || []).entries()) arm.rotation.x=s.grounded?Math.sin(this.elapsed*11+i*Math.PI)*Math.min(.7,Math.hypot(s.vx,s.vz)*.06):-.9;
  let legIndex=0;for(const limb of this.player.children)if(limb.name==='runner-leg')limb.rotation.x=Math.sin(this.elapsed*(s.traversal?7:11)+(legIndex++)*Math.PI)*(s.traversal?.phase==='climb'?.65:Math.min(.65,Math.hypot(s.vx,s.vz)*.05));
  this.player.scale.y=s.slide?.55:1;
  this.onUpdate({level:this.level,distance:this.distance,cleared:this.cleared,action:s.action});this.renderer.render(this.scene,this.camera);
  if(s.ended||!this.endless&&s.cleared>=8){if(this.controlFrames.length){this.onFrames?.(this.controlFrames);this.controlFrames=[]}this.finish(s.ended?'fall':'destination')}
 };
}
