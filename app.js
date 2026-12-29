import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const canvasHost = document.getElementById('viewerCanvas');
const status = document.getElementById('modelStatus');
const fileInput = document.getElementById('modelFile');
const reset = document.getElementById('resetView');
const environmentSelect = document.getElementById('environmentPreset');
const exposureControl = document.getElementById('exposureControl');
const exposureValue = document.getElementById('exposureValue');
const groundToggle = document.getElementById('groundToggle');

let scene, camera, renderer, controls, currentModel, animationId, objectUrl;
let groundGroup, landscapeGroup, groundSize = 30, envTarget, envSource, envRequest = 0;
let keyLight, fillLight, hemiLight;
let modelBottom = 0;

const environments = {
  studio: {
    label: 'Studio',
    url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/studio_small_09_1k.hdr',
    background: 0x303b37, key: 0xffffff, keyIntensity: 2.1, fillIntensity: 0.65, exposure: 1.0
  },
  daylight: {
    label: 'Daylight',
    url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/meadow_2_1k.hdr',
    background: 0x9bb7c7, key: 0xfff4df, keyIntensity: 2.8, fillIntensity: 0.75, exposure: 1.05
  },
  sunset: {
    label: 'Sunset',
    url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/venice_sunset_1k.hdr',
    background: 0x8d6556, key: 0xffbd83, keyIntensity: 2.1, fillIntensity: 0.45, exposure: 1.0
  },
  overcast: {
    label: 'Overcast',
    url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/overcast_soil_puresky_1k.hdr',
    background: 0x87959b, key: 0xe5efff, keyIntensity: 1.35, fillIntensity: 0.9, exposure: 1.1
  },
  interior: {
    label: 'Interior',
    url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/poly_haven_studio_1k.hdr',
    background: 0xaaa69b, key: 0xffe8c9, keyIntensity: 1.4, fillIntensity: 0.9, exposure: 0.95
  }
};

function init() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x303b37);

  camera = new THREE.PerspectiveCamera(42, canvasHost.clientWidth / Math.max(1, canvasHost.clientHeight), 0.01, 10000);
  camera.position.set(10, 8, 12);

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.setSize(canvasHost.clientWidth, canvasHost.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = Number(exposureControl?.value || 1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x303b37, 1);
  canvasHost.innerHTML = '';
  canvasHost.appendChild(renderer.domElement);

  hemiLight = new THREE.HemisphereLight(0xeaf3ff, 0x657052, 1.65);
  scene.add(hemiLight);

  keyLight = new THREE.DirectionalLight(0xfff4e5, 3.4);
  keyLight.position.set(12, 18, 10);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(4096, 4096);
  keyLight.shadow.camera.near = 0.1;
  keyLight.shadow.camera.far = 300;
  keyLight.shadow.camera.left = -50;
  keyLight.shadow.camera.right = 50;
  keyLight.shadow.camera.top = 50;
  keyLight.shadow.camera.bottom = -50;
  keyLight.shadow.bias = -0.00015;
  keyLight.shadow.normalBias = 0.025;
  keyLight.shadow.radius = 5;
  keyLight.shadow.bias = -0.00008;
  keyLight.shadow.normalBias = 0.035;
  scene.add(keyLight);

  fillLight = new THREE.DirectionalLight(0xd7e8ff, 0.85);
  fillLight.position.set(-10, 8, -12);
  scene.add(fillLight);

  groundGroup = new THREE.Group();
  const groundMaterial = new THREE.MeshStandardMaterial({ color: 0x657b55, roughness: 1, metalness: 0 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), groundMaterial);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.name = 'viewer-ground';
  groundGroup.add(ground);

  const shadowMaterial = new THREE.ShadowMaterial({ opacity: 0.24 });
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadowMaterial);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.006;
  shadowPlane.receiveShadow = true;
  shadowPlane.name = 'viewer-shadow-plane';
  groundGroup.add(shadowPlane);
  scene.add(groundGroup);
  landscapeGroup = new THREE.Group();
  landscapeGroup.name = 'generated-landscape';
  scene.add(landscapeGroup);
  updateGroundSize(30);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI / 2.015;
  controls.minDistance = 0.1;
  controls.maxDistance = 10000;
  controls.target.set(0, 0, 0);

  const animate = () => {
    animationId = requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
  };
  animate();

  const resizeObserver = new ResizeObserver(() => {
    if (!renderer || !canvasHost.clientWidth || !canvasHost.clientHeight) return;
    const w = canvasHost.clientWidth, h = canvasHost.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });
  resizeObserver.observe(canvasHost);

  setEnvironment(environmentSelect?.value || 'studio');
}

function updateGroundSize(size) {
  groundSize = Math.max(size * 1.2, 60);
  if (!groundGroup) return;
  groundGroup.children.forEach(mesh => {
    mesh.scale.set(groundSize, groundSize, 1);
    mesh.position.y = mesh.name === 'viewer-shadow-plane' ? modelBottom + 0.008 : modelBottom - 0.08;
  });
  groundGroup.visible = groundToggle ? groundToggle.checked : true;
}

function clearLandscape() {
  if (!landscapeGroup) return;
  landscapeGroup.traverse(child => {
    if (!child.isMesh) return;
    child.geometry?.dispose();
    if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
    else child.material?.dispose();
  });
  landscapeGroup.clear();
}

// Lightweight procedural landscape placed OUTSIDE the imported model footprint.
// The source GLB geometry is never edited or replaced.
function buildLandscape(sizeX, sizeZ, groundY) {
  clearLandscape();
  if (!landscapeGroup) return;

  // Model coordinates are centered by frameObject(). Keep all added elements
  // inside the school parcel; do not add neighboring buildings or alter GLB geometry.
  const y = groundY + 0.045;
  const halfX = Math.min(sizeX / 2, 92);
  const halfZ = Math.min(sizeZ / 2, 102);
  const core = { minX: -12, maxX: 78, minZ: -48, maxZ: 42 };

  const makeNoiseTexture = (base, flecks, size = 512, count = 4200) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = base; ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < count; i++) {
      const c = flecks[i % flecks.length];
      const r = Math.random() * 1.6 + 0.25;
      ctx.globalAlpha = Math.random() * 0.22 + 0.04;
      ctx.fillStyle = c;
      ctx.fillRect(Math.random() * size, Math.random() * size, r * 2.5, r * 2.5);
    }
    ctx.globalAlpha = 1;
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return texture;
  };

  const mats = {
    asphalt: new THREE.MeshStandardMaterial({ map: makeNoiseTexture('#343a39', ['#59605c','#202625','#777a70'], 512, 6500), roughness: 0.96 }),
    concrete: new THREE.MeshStandardMaterial({ map: makeNoiseTexture('#b9b8ae', ['#e0ded2','#85877e','#a09f95'], 512, 3000), roughness: 0.9 }),
    grass: new THREE.MeshStandardMaterial({ map: makeNoiseTexture('#486d3d', ['#668d4d','#294b31','#91a65b'], 512, 7000), roughness: 1 }),
    soil: new THREE.MeshStandardMaterial({ color: 0x66513b, roughness: 1 }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x59412d, roughness: 1 }),
    bark: new THREE.MeshStandardMaterial({ color: 0x806044, roughness: 1 }),
    leaf1: new THREE.MeshStandardMaterial({ color: 0x315c37, roughness: 0.96 }),
    leaf2: new THREE.MeshStandardMaterial({ color: 0x477a43, roughness: 0.94 }),
    leaf3: new THREE.MeshStandardMaterial({ color: 0x6b914d, roughness: 0.98 }),
    shrub: new THREE.MeshStandardMaterial({ color: 0x416c3b, roughness: 1 }),
    white: new THREE.MeshStandardMaterial({ color: 0xe7e4d9, roughness: 0.8 }),
    line: new THREE.MeshStandardMaterial({ color: 0xe9e3cf, roughness: 0.8 }),
    carGlass: new THREE.MeshStandardMaterial({ color: 0x263b43, roughness: 0.22, metalness: 0.25 }),
    carDark: new THREE.MeshStandardMaterial({ color: 0x202626, roughness: 0.82 })
  };

  const addBox = (w, h, d, x, z, material, yy = y, cast = true) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, yy + h / 2, z);
    mesh.castShadow = cast; mesh.receiveShadow = true;
    landscapeGroup.add(mesh); return mesh;
  };
  const addPlane = (w, d, x, z, material, yy = y) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, yy, z);
    mesh.receiveShadow = true; landscapeGroup.add(mesh); return mesh;
  };

  // Landscape pockets around the school buildings, deliberately avoiding the core building cluster.
  const beds = [
    { x: -63, z: -54, w: 38, d: 65 }, { x: -65, z: 36, w: 34, d: 42 },
    { x: 12, z: 69, w: 68, d: 28 }, { x: 83, z: -8, w: 16, d: 92 },
    { x: 12, z: -76, w: 76, d: 18 }, { x: -55, z: -92, w: 44, d: 12 }
  ];
  beds.forEach(b => {
    addPlane(b.w, b.d, b.x, b.z, mats.grass, y + 0.018);
    // raised planting bed edge
    addBox(b.w, 0.22, 0.45, b.x, b.z - b.d / 2, mats.concrete, y);
    addBox(b.w, 0.22, 0.45, b.x, b.z + b.d / 2, mats.concrete, y);
  });

  // Pedestrian paths and a compact internal parking court within the school parcel.
  addBox(4.2, 0.12, 116, -38, 0, mats.concrete, y + 0.025, false);
  addBox(42, 0.12, 5.2, -58, 8, mats.concrete, y + 0.025, false);
  addPlane(34, 30, -61, -49, mats.asphalt, y + 0.035);
  for (let i = 0; i < 5; i++) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 8.5), mats.line);
    stripe.position.set(-74 + i * 6.3, y + 0.08, -49);
    landscapeGroup.add(stripe);
  }
  // Fine paving joints along the pedestrian route.
  for (let z = -53; z <= 53; z += 8) {
    const joint = new THREE.Mesh(new THREE.BoxGeometry(4.15, 0.012, 0.055), mats.soil);
    joint.position.set(-38, y + 0.09, z); landscapeGroup.add(joint);
  }

  // Varied, clustered tree crowns (not single spheres) for a more natural silhouette.
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 4.6, 9);
  const branchGeo = new THREE.CylinderGeometry(0.07, 0.13, 2.1, 7);
  const crownGeos = [new THREE.IcosahedronGeometry(2.5, 1), new THREE.DodecahedronGeometry(2.45, 1), new THREE.SphereGeometry(2.35, 12, 9)];
  const tree = (x, z, scale = 1, variant = 0) => {
    const trunk = new THREE.Mesh(trunkGeo, mats.trunk);
    trunk.position.set(x, y + 2.25 * scale, z); trunk.scale.setScalar(scale); trunk.castShadow = true; landscapeGroup.add(trunk);
    for (let b = 0; b < 3; b++) {
      const branch = new THREE.Mesh(branchGeo, mats.bark);
      branch.position.set(x + Math.cos(b * 2.1) * 0.7 * scale, y + (3.6 + b * 0.28) * scale, z + Math.sin(b * 2.1) * 0.7 * scale);
      branch.rotation.z = (b - 1) * 0.42; branch.rotation.x = (b - 1) * 0.25; branch.scale.setScalar(scale); landscapeGroup.add(branch);
    }
    const count = 5;
    for (let i = 0; i < count; i++) {
      const angle = i * Math.PI * 2 / count + variant;
      const crown = new THREE.Mesh(crownGeos[(i + variant) % crownGeos.length], [mats.leaf1, mats.leaf2, mats.leaf3][(i + variant) % 3]);
      crown.position.set(x + Math.cos(angle) * 1.35 * scale, y + (5.0 + (i % 3) * 0.72) * scale, z + Math.sin(angle) * 1.25 * scale);
      crown.scale.set(0.82 * scale, 0.88 * scale, 0.82 * scale); crown.castShadow = true; crown.receiveShadow = true; landscapeGroup.add(crown);
    }
  };

  // Trees are placed in green pockets and perimeter planting zones, not beyond the school site.
  const treeRows = [
    [-78, -83, 5], [-78, -62, 4], [-78, -37, 4], [-78, -12, 4], [-78, 14, 4], [-78, 37, 3],
    [-48, 82, 4], [-22, 82, 3], [5, 82, 3], [31, 82, 3], [58, 82, 3],
    [88, -65, 3], [88, -39, 3], [88, -12, 3], [88, 15, 3],
    [-48, -96, 3], [-18, -96, 3], [15, -96, 3], [48, -96, 3]
  ];
  treeRows.forEach(([x, z, sc], i) => tree(x, z, sc * 0.34, i % 3));

  // Shrub clusters soften the edges of planting beds.
  const shrubGeo = new THREE.IcosahedronGeometry(1, 1);
  beds.forEach((b, bi) => {
    for (let i = 0; i < 5; i++) {
      const shrub = new THREE.Mesh(shrubGeo, mats.shrub);
      shrub.position.set(b.x - b.w * 0.34 + i * b.w * 0.17, y + 0.8, b.z + (bi % 2 ? -1 : 1) * b.d * 0.34);
      shrub.scale.set(1.1, 0.72, 0.9); shrub.castShadow = true; landscapeGroup.add(shrub);
    }
  });

  // Simple parked cars for scale, restricted to the internal parking court.
  const addCar = (x, z, color) => {
    const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.34, metalness: 0.18 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.72, 4.3), bodyMat);
    body.position.set(x, y + 0.72, z); body.castShadow = true; landscapeGroup.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.72, 2.15), mats.carGlass);
    cabin.position.set(x, y + 1.36, z - 0.12); cabin.castShadow = true; landscapeGroup.add(cabin);
    for (const wx of [-1.05, 1.05]) for (const wz of [-1.35, 1.35]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.22, 12), mats.carDark);
      wheel.rotation.z = Math.PI / 2; wheel.position.set(x + wx, y + 0.38, z + wz); landscapeGroup.add(wheel);
    }
  };
  addCar(-68, -57, 0xb9c1c0); addCar(-56, -57, 0x263e4a); addCar(-44, -57, 0x8c3730);
}

function frameObject(obj) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const max = Math.max(size.x, size.y, size.z) || 1;

  obj.position.sub(center);
  modelBottom = -size.y / 2;
  updateGroundSize(max);
  // No guessed landscape is generated here. Keep the imported campus model intact;
  // add surveyed site-plan environment only after the approved 2D layout is available.

  obj.traverse(child => {
    if (!child.isMesh) return;
    child.castShadow = true;
    child.receiveShadow = true;
    if (child.material) {
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      materials.forEach(material => {
        if ('envMapIntensity' in material) material.envMapIntensity = Math.max(1.0, material.envMapIntensity || 1);
        if ('roughness' in material && material.roughness === undefined) material.roughness = 0.78;
        if ('metalness' in material && material.metalness === undefined) material.metalness = 0.0;
        if (material.name && /glass|kaca/i.test(material.name)) { material.roughness = Math.min(material.roughness ?? 0.25, 0.28); material.metalness = 0.12; }
        if (material.name && /beton|concrete/i.test(material.name)) { material.roughness = 0.92; material.metalness = 0; }
        if (material.name && /wood|kayu/i.test(material.name)) { material.roughness = 0.82; material.metalness = 0; }
        material.needsUpdate = true;
      });
    }
  });

  const distance = max * 2.25;
  camera.position.set(distance * 1.05, distance * 0.72, distance * 1.15);
  camera.near = Math.max(0.01, max / 1000);
  camera.far = max * 100;
  camera.updateProjectionMatrix();
  controls.target.set(0, 0, 0);
  controls.minDistance = max * 0.35;
  controls.maxDistance = max * 8;
  controls.update();

  keyLight.shadow.camera.left = -max * 2;
  keyLight.shadow.camera.right = max * 2;
  keyLight.shadow.camera.top = max * 2;
  keyLight.shadow.camera.bottom = -max * 2;
  keyLight.shadow.camera.far = max * 8;
  keyLight.shadow.camera.updateProjectionMatrix();
  keyLight.target.position.set(0, 0, 0);
  keyLight.target.updateMatrixWorld();
}

async function setEnvironment(name) {
  if (!renderer || !scene) return;
  const preset = environments[name] || environments.studio;
  const requestId = ++envRequest;

  if (status) status.textContent = `MENYIAPKAN ENVIRONMENT ${preset.label.toUpperCase()}…`;
  keyLight.color.set(preset.key);
  keyLight.intensity = preset.keyIntensity;
  fillLight.intensity = preset.fillIntensity;
  hemiLight.intensity = name === 'overcast' ? 1.5 : 1.1;
  renderer.toneMappingExposure = Number(exposureControl?.value || preset.exposure);
  scene.background = new THREE.Color(preset.background);

  try {
    const loader = new RGBELoader();
    const hdr = await loader.loadAsync(preset.url);
    if (requestId !== envRequest) {
      hdr.dispose();
      return;
    }
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const target = pmrem.fromEquirectangular(hdr);
    pmrem.dispose();

    if (envTarget) envTarget.dispose();
    if (envSource) envSource.dispose();
    envTarget = target;
    envSource = hdr;
    scene.environment = target.texture;
    scene.background = new THREE.Color(preset.background);
    scene.environmentIntensity = name === 'studio' ? 1.15 : 1.0;
    if (status) status.textContent = currentModel ? `MODEL AKTIF · ${preset.label.toUpperCase()}` : `ENVIRONMENT ${preset.label.toUpperCase()} AKTIF`;
  } catch (error) {
    console.warn(`HDRI ${preset.label} gagal dimuat; menggunakan pencahayaan fallback.`, error);
    scene.environment = null;
    scene.background = new THREE.Color(preset.background);
    if (status) status.textContent = `ENVIRONMENT ${preset.label.toUpperCase()} · MODE FALLBACK`;
  }
}

function loadFile(file) {
  if (!file) return;
  if (!file.name.toLowerCase().endsWith('.glb') && !file.name.toLowerCase().endsWith('.gltf')) {
    status.textContent = 'FORMAT TIDAK DIDUKUNG — PILIH GLB / GLTF';
    return;
  }
  if (!renderer) init();
  if (currentModel) {
    scene.remove(currentModel);
    currentModel.traverse(child => {
      if (child.isMesh) {
        child.geometry?.dispose();
        if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
        else child.material?.dispose();
      }
    });
    currentModel = null;
  }
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = URL.createObjectURL(file);
  status.textContent = `MEMUAT ${file.name.toUpperCase()}`;
  const loader = new GLTFLoader();
  loader.load(objectUrl, gltf => {
    currentModel = gltf.scene;
    scene.add(currentModel);
    frameObject(currentModel);
    status.textContent = `MODEL AKTIF: ${file.name.toUpperCase()}`;
  }, event => {
    if (event.total) status.textContent = `MEMUAT MODEL ${(event.loaded / event.total * 100).toFixed(0)}%`;
  }, error => {
    console.error(error);
    status.textContent = 'GAGAL MEMUAT MODEL — PERIKSA FILE GLB/GLTF';
  });
}

function loadDefaultModel() {
  if (!renderer) init();
  status.textContent = 'MEMUAT MASTERPLAN SMKSA…';
  const loader = new GLTFLoader();
  loader.load('models/masterplan.glb', gltf => {
    currentModel = gltf.scene;
    scene.add(currentModel);
    frameObject(currentModel);
    status.textContent = 'MASTERPLAN SMKSA AKTIF';
  }, event => {
    if (event.total) status.textContent = `MEMUAT MASTERPLAN ${(event.loaded / event.total * 100).toFixed(0)}%`;
  }, error => {
    console.error(error);
    status.textContent = 'GAGAL MEMUAT MASTERPLAN — PERIKSA FILE MODELS/MASTERPLAN.GLB';
  });
}

fileInput?.addEventListener('change', event => loadFile(event.target.files[0]));
reset?.addEventListener('click', () => {
  if (currentModel) frameObject(currentModel);
  else if (camera && controls) {
    camera.position.set(10, 8, 12);
    controls.target.set(0, 0, 0);
    controls.update();
  }
});
environmentSelect?.addEventListener('change', event => setEnvironment(event.target.value));
exposureControl?.addEventListener('input', event => {
  const value = Number(event.target.value);
  if (renderer) renderer.toneMappingExposure = value;
  if (exposureValue) exposureValue.value = value.toFixed(2);
  if (exposureValue) exposureValue.textContent = value.toFixed(2);
});
groundToggle?.addEventListener('change', event => {
  if (groundGroup) groundGroup.visible = event.target.checked;
});
document.querySelector('.menu-btn')?.addEventListener('click', () => document.querySelector('.topbar nav')?.classList.toggle('open'));
document.querySelectorAll('.topbar nav a').forEach(link => link.addEventListener('click', () => document.querySelector('.topbar nav')?.classList.remove('open')));

loadDefaultModel();
