// Prop viewer: dev/prop.html#palm  shows public/props/<name>.glb with its size, orbitable; ?angle=front|side|back|top for stills.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadGltf } from '../fighter';

const NAMES = ['palm', 'palm2', 'chandelier', 'chandelier2', 'stained', 'clock'];
const bar = document.getElementById('bar')!;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x3a4256);
scene.add(new THREE.HemisphereLight(0xffffff, 0x445066, 2.2), new THREE.GridHelper(10, 20, 0x8a93aa, 0x566077));
const sun = new THREE.DirectionalLight(0xffffff, 2); sun.position.set(2, 4, 3); scene.add(sun);
const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.01, 1000);
const controls = new OrbitControls(camera, renderer.domElement);
const name = (location.hash.slice(1) || 'palm').split('?')[0];
const angle = new URLSearchParams(location.search).get('angle') ?? 'front';

const { scene: model, animations } = await loadGltf(`props/${name}.glb`);
const box = new THREE.Box3().setFromObject(model);
const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
model.position.sub(c);
scene.add(model);
const far = Math.max(size.x, size.y, size.z) * 2.6;
const at: Record<string, [number, number, number]> = { front: [0, 0, far], side: [far, 0, 0], back: [0, 0, -far], top: [0, far, 0.001], iso: [far * 0.7, far * 0.4, far * 0.7] };
camera.position.set(...(at[angle] ?? at.front));
controls.update();
bar.innerHTML = NAMES.map((n) => `<a href="#${n}" onclick="setTimeout(()=>location.reload())">${n}</a>`).join('') + `<br>${name}: ${size.x.toFixed(2)} x ${size.y.toFixed(2)} x ${size.z.toFixed(2)}  (x y z)  ·  ${animations.length} animation(s)`;
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });
(window as unknown as Record<string, unknown>).propReady = true;
