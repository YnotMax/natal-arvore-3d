import * as THREE from 'three';

export interface OpeningGiftLayerResult {
  group: THREE.Group;
  update: (elapsed: number, lidOpen: number, visibility: number) => void;
  dispose: () => void;
}

/**
 * Interactive 3D gift box displayed on the opening screen (inspired by NoelGreetings).
 * Features a deep crimson body, glowing golden ribbons/bow, and a hinged lid that
 * lifts and dissolves as the light vortex erupts upward.
 */
export function createOpeningGiftLayer(): OpeningGiftLayerResult {
  const group = new THREE.Group();
  group.name = 'OpeningGiftBox';
  group.position.set(0, 1.35, 0);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const boxMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#b8142c'),
      emissive: new THREE.Color('#4a0612'),
      emissiveIntensity: 0.85,
      roughness: 0.32,
      metalness: 0.18,
      transparent: true,
      opacity: 1,
    }),
  );

  const ribbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffd35c'),
      emissive: new THREE.Color('#ffae19'),
      emissiveIntensity: 1.05,
      roughness: 0.22,
      metalness: 0.65,
      transparent: true,
      opacity: 1,
    }),
  );

  const innerGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#fff0b3'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  // Box base
  const baseBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.55, 1.28, 1.55)), boxMat);
  group.add(baseBody);

  // Vertical ribbons on base
  const ribbonX = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 1.3, 0.24)), ribbonMat);
  const ribbonZ = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 1.3, 1.6)), ribbonMat);
  group.add(ribbonX, ribbonZ);

  // Radiant core inside the gift that flares when the lid lifts
  const innerCore = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.58, 18, 14)),
    innerGlowMat,
  );
  innerCore.position.y = 0.35;
  group.add(innerCore);

  // Lid group (pivots & lifts upward when opened)
  const lidGroup = new THREE.Group();
  lidGroup.position.set(0, 0.72, 0);

  const lidBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.68, 0.32, 1.68)), boxMat);
  const lidRibbonX = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.72, 0.34, 0.26)), ribbonMat);
  const lidRibbonZ = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.34, 1.72)), ribbonMat);
  lidGroup.add(lidBody, lidRibbonX, lidRibbonZ);

  // Golden bow loops on top of the lid
  const bowGeo = trackGeo(new THREE.TorusGeometry(0.27, 0.068, 12, 24));
  for (let i = 0; i < 4; i++) {
    const loop = new THREE.Mesh(bowGeo, ribbonMat);
    const angle = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    loop.position.set(Math.cos(angle) * 0.22, 0.28, Math.sin(angle) * 0.22);
    loop.rotation.y = -angle;
    loop.rotation.x = Math.PI * 0.34;
    lidGroup.add(loop);
  }
  const bowKnot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 12, 12)), ribbonMat);
  bowKnot.position.y = 0.22;
  lidGroup.add(bowKnot);

  group.add(lidGroup);

  // Dedicated warm lights attached to the gift so it looks crisp even without scene lights
  const keyLight = new THREE.PointLight('#ffe2a8', 4.5, 12);
  keyLight.position.set(2.2, 3.0, 2.8);
  const rimLight = new THREE.PointLight('#ff5a7a', 2.4, 10);
  rimLight.position.set(-2.4, 1.4, -2.0);
  const ambient = new THREE.AmbientLight('#8fb3ff', 0.9);
  group.add(keyLight, rimLight, ambient);

  const update = (elapsed: number, lidOpen: number, visibility: number) => {
    const isVisible = visibility > 0.01;
    group.visible = isVisible;
    if (!isVisible) return;

    // Gentle inviting hover and slow spin while closed
    const hover = Math.sin(elapsed * 2.1) * 0.1 * (1 - lidOpen);
    const pulse = 1 + Math.sin(elapsed * 3.0) * 0.025 * (1 - lidOpen);
    group.position.y = 1.35 + hover - (1 - visibility) * 0.45;
    group.rotation.y = elapsed * 0.55 + lidOpen * 0.9;
    group.scale.setScalar(pulse * (0.72 + 0.28 * visibility));

    // Lid pops upward and tilts back dramatically when opened
    lidGroup.position.y = 0.72 + lidOpen * 1.65;
    lidGroup.position.z = -lidOpen * 0.42;
    lidGroup.rotation.x = -lidOpen * 0.95;
    lidGroup.rotation.z = lidOpen * 0.22;

    // Inner golden flare peaks right as the lid opens
    const flare = Math.sin(Math.min(1, lidOpen) * Math.PI) * visibility;
    innerGlowMat.opacity = flare * 0.95;
    innerCore.scale.setScalar(0.6 + lidOpen * 1.4);

    boxMat.opacity = visibility;
    ribbonMat.opacity = visibility;
    keyLight.intensity = 4.5 * visibility + flare * 5.0;
    rimLight.intensity = 2.4 * visibility;
  };

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };

  return { group, update, dispose };
}
