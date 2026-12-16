// The training room: a gridded floor and back wall, like the one in Street Fighter.
import * as THREE from 'three';

function gridTexture(base: string, line: string, strong: string) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i <= 512; i += 128) {
    g.strokeStyle = i % 512 === 0 ? strong : line;
    g.lineWidth = i % 512 === 0 ? 8 : 3;
    g.beginPath();
    g.moveTo(i, 0); g.lineTo(i, 512);
    g.moveTo(0, i); g.lineTo(512, i);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** The grid room and its lights, as one group. */
export function trainingStage(): THREE.Group {
  const scene = new THREE.Group();
  const width = 24, depth = 12, height = 9;

  const floorMap = gridTexture('#48506a', '#7d89ad', '#c5cdea');
  floorMap.repeat.set(width / 2, depth / 2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.MeshBasicMaterial({ map: floorMap }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const wallMap = gridTexture('#333c54', '#525d7f', '#8c97bd');
  wallMap.repeat.set(width / 2, height / 2);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: wallMap }));
  wall.position.set(0, height / 2, -depth / 2);
  scene.add(wall);

  scene.add(new THREE.HemisphereLight(0xfff4e4, 0x6a5a70, 1.9));
  const sun = new THREE.DirectionalLight(0xfff1dc, 1.5);
  sun.position.set(2, 4, 5);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0xbfd4ff, 1.2);
  rim.position.set(-4, 2, -3);
  scene.add(rim);
  return scene;
}

export function buildStage(scene: THREE.Scene) {
  scene.background = new THREE.Color(0x2b3346);
  scene.fog = new THREE.Fog(0x2b3346, 12, 30);
  scene.add(trainingStage());
}

export function blobShadow() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const fade = g.createRadialGradient(64, 64, 8, 64, 64, 62);
  fade.addColorStop(0, 'rgba(10,8,20,0.6)');
  fade.addColorStop(1, 'rgba(10,8,20,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 0.7),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.002;
  return m;
}
