import * as T from 'three';
import {crossingAt,routeSurfaces} from './tower-rules.mjs';
export function installTraversalWorld(World){
 const p=World.prototype,base=p.addPlatform;
 p.addPlatform=function(index){
  base.call(this,index);const roof=this.platforms.at(-1),c=crossingAt(index);
  const ink=new T.MeshToonMaterial({color:'#3c4650'}),wood=new T.MeshToonMaterial({color:'#c48b51'}),paper=new T.MeshToonMaterial({color:'#f4e8d0'});
  const rod=(a,b,r,mat,parent=roof)=>{const d=new T.Vector3().subVectors(b,a),mesh=new T.Mesh(new T.CylinderGeometry(r,r,d.length(),8),mat);mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());parent.add(mesh);return mesh};
  const box=(w,h,d,x,y,z,mat)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);roof.add(m);return m};
  box(4.8,.8,2,0,.4,-2,wood);
  for(const x of [-3,3])box(.25,2.4,.25,x,1.2,-5.7,ink);
  box(6.3,.28,1.5,0,2.2,-5.7,ink);
  const local=v=>new T.Vector3(v.x-roof.position.x,v.y-roof.position.y,v.z-roof.position.z);
  const a=local(c.start),end=local(c.end);
  if(c.type==='steps'){
   for(const s of routeSurfaces(index)){box(s.width,.5,s.depth,s.x-roof.position.x,s.y-roof.position.y-.25,s.z-roof.position.z,paper);box(.6,15,.6,s.x-roof.position.x,s.y-roof.position.y-11.5,s.z-roof.position.z,ink)}
  }else if(c.type==='ladder'){
   end.y=c.b.y-roof.position.y-11;
   for(const side of [-1,1])rod(a.clone().add(new T.Vector3(side*1.1,0,0)),end.clone().add(new T.Vector3(side*1.1,0,0)),.12,wood);
   for(let j=0;j<=60;j++){const point=a.clone().lerp(end,j/60);rod(point.clone().add(new T.Vector3(-1.1,0,0)),point.clone().add(new T.Vector3(1.1,0,0)),.07,wood)}
   for(const side of [-1,1])rod(end.clone().add(new T.Vector3(side*.7,0,0)),end.clone().add(new T.Vector3(side*.7,11.15,0)),.1,wood);
   for(let j=0;j<32;j++){const at=end.clone().add(new T.Vector3(0,j*.36,0));rod(at.clone().add(new T.Vector3(-.7,0,0)),at.clone().add(new T.Vector3(.7,0,0)),.065,wood)}
  }else if(c.type==='zip'){
   rod(a.clone().add(new T.Vector3(0,4,0)),end.clone().add(new T.Vector3(0,4,0)),.045,ink);
   for(const point of [a,end])rod(point,point.clone().add(new T.Vector3(0,5,0)),.15,wood);
  }else if(c.type==='wall'){
   const middle=a.clone().lerp(end,.5);const wall=new T.Mesh(new T.BoxGeometry(.8,8,Math.abs(end.z-a.z)),paper);wall.position.copy(middle).add(new T.Vector3(1.5,1.5,0));roof.add(wall);
   rod(a.clone().add(new T.Vector3(1.1,1.5,0)),end.clone().add(new T.Vector3(1.1,1.5,0)),.08,wood);
  }else{
   const pad=new T.Mesh(new T.CylinderGeometry(2,2,.4,24),new T.MeshToonMaterial({color:'#dc8d51'}));pad.position.copy(a);roof.add(pad);
   const spring=new T.Mesh(new T.TorusGeometry(1.3,.13,8,24),ink);spring.rotation.x=Math.PI/2;spring.position.copy(a).add(new T.Vector3(0,.3,0));roof.add(spring);
  }
  roof.userData.route=c.type;
 };
}
