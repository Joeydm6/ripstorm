// Split the impact into two fans tangent to the collision. One preallocated mesh,
// tapered white-hot cores and coloured tips. All motion is driven by the replay clock.
export function makeImpact(T, scene) {
  const pos = [], colors = [], indices = [];
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 22; i++) {
      const t = i / 21, angle = (t - .5) * 1.65;
      const radius = 1.2 + 1.65 * (.5 + .5 * Math.sin(i * 42.37 + side));
      const x = Math.sin(angle), z = side * Math.cos(angle);
      const h = Math.sin(i * 9.71 + side) * .64 + .28, width = i % 4 ? .026 : .071;
      const k = pos.length / 3;
      pos.push(x*.08,0,z*.08, x*.55-width,h*.4,z*.55, x*radius,h*radius,z*radius, x*.55+width,h*.4,z*.55);
      colors.push(4,4,4, 2.8,2.4,1.5, ...(i % 3 ? [1.9,.26,.02] : [.08,1.4,1.5]), 2.8,2.4,1.5);
      indices.push(k,k+1,k+2,k,k+2,k+3);
    }
    // A pair of broken, counter-swept shock fronts above the floor.
    for (let i = 0; i < 44; i++) {
      const t = i / 43, a = t * 2.62 - 1.3, r = 1.7 + .45 * t;
      const x = Math.sin(a), z = side * Math.cos(a), w = .085 * Math.sin(t*Math.PI);
      const k = pos.length / 3;
      pos.push(x*r,.48-t*.8,z*r, x*(r+w),.48-t*.8+w,z*(r+w));
      colors.push(.06,.68,.84, 1,3.8,4);
      if (i) indices.push(k-2,k-1,k,k-1,k,k+1);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  const mesh = new T.Mesh(geo,new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,
    blending:T.AdditiveBlending,forceSinglePass:true
  }));
  scene.add(mesh);
  mesh.visible = false;
  let age = 0, power = 0, axis = 0;
  return {
    fire(e,y,strength) {
      age = 0;
      power = strength;
      axis = -Math.atan2(e.nz ?? e.z, e.nx ?? e.x);
      mesh.position.set(e.x,y+.12,e.z);
      mesh.visible = true;
    },
    tick(dt) {
      if (!mesh.visible) return;
      age += dt;
      const t = Math.min(1,age/.34);
      const size = power * (.08 + 1.12 * (1-(1-t)**3));
      mesh.rotation.y = axis + .42*t;
      mesh.scale.set(size,size*(1-t*.72),size);
      mesh.material.opacity = .94*(1-t)**2;
      if (t >= 1) mesh.visible = false;
    }
  };
}
