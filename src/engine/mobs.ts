import * as THREE from 'three';
import { BlockId, ItemId, ItemStack, MobType } from '../types/game';
import { BLOCKS, BLOCK_ITEM } from '../data/itemsAndBlocks';
import { ATLAS_COLS, ATLAS_ROWS, createExtrudedItemGeometry, getBlockFaceTile } from './textures';
import { VoxelWorld } from './world';
import { soundEngine } from './audio';

export interface MobEntity {
  id: number;
  type: MobType;
  hostile: boolean;
  group: THREE.Group;
  legs: THREE.Object3D[];
  arms: THREE.Object3D[];
  head: THREE.Object3D;
  bodyMaterials: THREE.MeshLambertMaterial[];
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  width: number;
  height: number;
  walkPhase: number;
  aiTimer: number;
  wanderYaw: number;
  isMoving: boolean;
  hurtFlash: number;
  attackCooldown: number;
  fuseTimer: number; // Creeper fuse (-1 = inactive)
  fleeTimer: number;
  soundTimer: number;
  onGround: boolean;
}

export interface DroppedItemEntity {
  id: number;
  mesh: THREE.Group;
  stack: ItemStack;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  pickupDelay: number;
}

export interface ArrowEntity {
  id: number;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  fromPlayer: boolean;
  age: number;
}

export interface LitTntEntity {
  id: number;
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  fuse: number;
}

export interface EnderPearlEntity {
  id: number;
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
}

const UNIT_BOX_GEO = new THREE.BoxGeometry(1, 1, 1);
const ARROW_SHAFT_GEO = new THREE.BoxGeometry(0.05, 0.05, 0.55);
const ARROW_TIP_GEO = new THREE.BoxGeometry(0.08, 0.08, 0.1);
const PEARL_GEO = new THREE.SphereGeometry(0.16, 8, 8);
const mobTexCache = new Map<string, THREE.CanvasTexture>();
const dropBlockGeoCache = new Map<BlockId, THREE.BufferGeometry>();
const sharedExtrudedDropMat = new THREE.MeshLambertMaterial({ vertexColors: true });
let sharedAtlasDropMat: THREE.MeshLambertMaterial | null = null;

function getDropBlockGeometry(bId: BlockId): THREE.BufferGeometry {
  const cached = dropBlockGeoCache.get(bId);
  if (cached) return cached;

  const geo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
  const faces: ('px' | 'nx' | 'py' | 'ny' | 'pz' | 'nz')[] = ['px', 'nx', 'py', 'ny', 'pz', 'nz'];
  const uvAttr = geo.attributes.uv as THREE.BufferAttribute;
  const uStep = 1 / ATLAS_COLS;
  const vStep = 1 / ATLAS_ROWS;

  for (let f = 0; f < 6; f++) {
    const tile = getBlockFaceTile(bId, faces[f]);
    const colIdx = tile % ATLAS_COLS;
    const rowIdx = Math.floor(tile / ATLAS_COLS);
    const u0 = colIdx * uStep + 0.002;
    const u1 = (colIdx + 1) * uStep - 0.002;
    const v1 = 1 - rowIdx * vStep - 0.002;
    const v0 = 1 - (rowIdx + 1) * vStep + 0.002;
    const base = f * 4;
    uvAttr.setXY(base, u0, v1);
    uvAttr.setXY(base + 1, u1, v1);
    uvAttr.setXY(base + 2, u0, v0);
    uvAttr.setXY(base + 3, u1, v0);
  }
  uvAttr.needsUpdate = true;
  dropBlockGeoCache.set(bId, geo);
  return geo;
}

function getMobPixelTexture(colorHex: number, variance = 14, camoSpeckles = false): THREE.CanvasTexture {
  const key = `${colorHex}_${variance}_${camoSpeckles ? 1 : 0}`;
  const cached = mobTexCache.get(key);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d')!;
  const r0 = (colorHex >> 16) & 255;
  const g0 = (colorHex >> 8) & 255;
  const b0 = colorHex & 255;

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      let h = (Math.imul(x + 11, 374761393) + Math.imul(y + 23, 668265263) + Math.imul(colorHex, 1274126177)) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      const n = (((h ^ (h >>> 16)) >>> 0) / 4294967296 - 0.5) * 2;
      const speck = camoSpeckles && Math.abs(n) > 0.65 ? (n > 0 ? 28 : -28) : n * variance;
      const r = Math.max(0, Math.min(255, Math.round(r0 + speck)));
      const g = Math.max(0, Math.min(255, Math.round(g0 + speck)));
      const b = Math.max(0, Math.min(255, Math.round(b0 + speck)));
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  mobTexCache.set(key, tex);
  return tex;
}

function makePart(
  w: number,
  h: number,
  d: number,
  color: number,
  _roughness = 0.88,
  _metalness = 0.02,
  camo = false
): { mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial } {
  const map = getMobPixelTexture(color, color < 0x222222 ? 6 : 16, camo);
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, map });
  const mesh = new THREE.Mesh(UNIT_BOX_GEO, mat);
  mesh.scale.set(w, h, d);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, mat };
}

export interface PlayerCharacterModel {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  torsoGroup: THREE.Group;
  head: THREE.Group;
  arms: THREE.Object3D[];
  legs: THREE.Object3D[];
  updateEquipment: (
    heldStack: ItemStack | null,
    armorSlots: (ItemStack | null)[],
    atlasCanvas: HTMLCanvasElement
  ) => void;
}

export function getPixelPartTexture(colorHex: number, variance = 14): THREE.CanvasTexture {
  return getMobPixelTexture(colorHex, variance, false);
}

export function createPlayerCharacterModel(atlasTexture: THREE.CanvasTexture): PlayerCharacterModel {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  // Legs (0..0.75) with cuff + boots
  const makeLeg = (isLeft: boolean) => {
    const leg = new THREE.Group();
    leg.position.set(isLeft ? -0.125 : 0.125, 0.75, 0);
    const pants = makePart(0.24, 0.56, 0.24, isLeft ? 0x2b3e96 : 0x27388a).mesh;
    pants.position.y = -0.28;
    const cuff = makePart(0.246, 0.06, 0.246, 0x223075).mesh;
    cuff.position.y = -0.57;
    const shoe = makePart(0.245, 0.14, 0.255, 0x52525b).mesh;
    shoe.position.set(0, -0.68, 0.005);
    const sole = makePart(0.25, 0.03, 0.26, 0x27272a).mesh;
    sole.position.set(0, -0.735, 0.005);

    const armorLegMat = new THREE.MeshLambertMaterial({ color: 0xd4d4d8 });
    const armorLeg = new THREE.Mesh(UNIT_BOX_GEO, armorLegMat);
    armorLeg.scale.set(0.265, 0.52, 0.265);
    armorLeg.position.y = -0.27;
    armorLeg.visible = false;

    const armorBootMat = new THREE.MeshLambertMaterial({ color: 0xd4d4d8 });
    const armorBoot = new THREE.Mesh(UNIT_BOX_GEO, armorBootMat);
    armorBoot.scale.set(0.27, 0.2, 0.28);
    armorBoot.position.set(0, -0.65, 0.006);
    armorBoot.visible = false;

    leg.add(pants, cuff, shoe, sole, armorLeg, armorBoot);
    return { leg, armorLeg, armorLegMat, armorBoot, armorBootMat };
  };

  const legLData = makeLeg(true);
  const legRData = makeLeg(false);

  // Torso (0.75..1.50) with V-neck collar, belt, buckle & chestplate
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 1.125, 0);
  const shirt = makePart(0.5, 0.75, 0.25, 0x169c9d, 0.8).mesh;
  const collar = makePart(0.2, 0.09, 0.02, 0xd49d7d).mesh;
  collar.position.set(0, 0.33, 0.125);
  const belt = makePart(0.51, 0.08, 0.26, 0x3b2618).mesh;
  belt.position.set(0, -0.31, 0);
  const buckle = makePart(0.1, 0.07, 0.025, 0xd4d4d8).mesh;
  buckle.position.set(0, -0.31, 0.13);

  const armorChestMat = new THREE.MeshLambertMaterial({ color: 0xd4d4d8 });
  const armorChest = new THREE.Mesh(UNIT_BOX_GEO, armorChestMat);
  armorChest.scale.set(0.54, 0.72, 0.29);
  armorChest.visible = false;

  torsoGroup.add(shirt, collar, belt, buckle, armorChest);

  // Arms with sleeves, forearms, wrist accents, and 3rd-person right-hand item anchor
  const makeArm = (isLeft: boolean) => {
    const arm = new THREE.Group();
    arm.position.set(isLeft ? -0.375 : 0.375, 1.46, 0);
    const sleeve = makePart(0.23, 0.26, 0.23, 0x169c9d).mesh;
    sleeve.position.y = -0.13;
    const sleeveRim = makePart(0.236, 0.04, 0.236, 0x117e80).mesh;
    sleeveRim.position.y = -0.25;
    const forearm = makePart(0.22, 0.48, 0.22, 0xd9a788).mesh;
    forearm.position.y = -0.5;
    const handShade = makePart(0.224, 0.09, 0.224, 0xc48c6a).mesh;
    handShade.position.y = -0.7;

    const armorShoulderMat = new THREE.MeshLambertMaterial({ color: 0xd4d4d8 });
    const armorShoulder = new THREE.Mesh(UNIT_BOX_GEO, armorShoulderMat);
    armorShoulder.scale.set(0.255, 0.28, 0.255);
    armorShoulder.position.y = -0.13;
    armorShoulder.visible = false;

    arm.add(sleeve, sleeveRim, forearm, handShade, armorShoulder);
    return { arm, armorShoulder, armorShoulderMat };
  };

  const armLData = makeArm(true);
  const armRData = makeArm(false);

  // 3rd-person held object anchor inside Steve's right fist
  const handAnchor = new THREE.Group();
  handAnchor.position.set(0, -0.72, 0.18);
  const thirdPersonBlock = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>(
    new THREE.BufferGeometry(),
    new THREE.MeshLambertMaterial({ map: atlasTexture })
  );
  thirdPersonBlock.scale.setScalar(0.92);
  thirdPersonBlock.rotation.set(0.35, 0.7, 0);
  thirdPersonBlock.visible = false;

  const thirdPersonItem = new THREE.Mesh(
    new THREE.BufferGeometry(),
    sharedExtrudedDropMat
  );
  thirdPersonItem.scale.setScalar(0.46);
  thirdPersonItem.rotation.set(-0.6, Math.PI * 0.5, 0.15);
  thirdPersonItem.position.set(0, 0.04, 0.16);
  thirdPersonItem.visible = false;

  handAnchor.add(thirdPersonBlock, thirdPersonItem);
  armRData.arm.add(handAnchor);

  // Head (Steve detailed face + 3D raised hair cap + bangs + goatee + helmet)
  const head = new THREE.Group();
  head.position.set(0, 1.5, 0);
  const skull = makePart(0.48, 0.48, 0.48, 0xd9a788).mesh;
  skull.position.y = 0.24;

  // Raised 3D hair layer (top, back, sideburns, bangs)
  const hairTop = makePart(0.51, 0.14, 0.51, 0x3b2414).mesh;
  hairTop.position.set(0, 0.45, 0);
  const hairBack = makePart(0.51, 0.34, 0.1, 0x331e10).mesh;
  hairBack.position.set(0, 0.3, -0.21);
  const hairSideL = makePart(0.06, 0.18, 0.24, 0x331e10).mesh;
  hairSideL.position.set(-0.23, 0.34, -0.06);
  const hairSideR = makePart(0.06, 0.18, 0.24, 0x331e10).mesh;
  hairSideR.position.set(0.23, 0.34, -0.06);
  const bangL = makePart(0.11, 0.07, 0.04, 0x3b2414).mesh;
  bangL.position.set(-0.18, 0.38, 0.235);
  const bangR = makePart(0.11, 0.07, 0.04, 0x3b2414).mesh;
  bangR.position.set(0.18, 0.38, 0.235);

  // Eyes (white sclera + blue iris), nose, Steve beard/smile
  const scleraL = makePart(0.06, 0.06, 0.025, 0xffffff).mesh;
  scleraL.position.set(-0.14, 0.25, 0.238);
  const irisL = makePart(0.06, 0.06, 0.028, 0x3b2fb8).mesh;
  irisL.position.set(-0.08, 0.25, 0.239);

  const scleraR = makePart(0.06, 0.06, 0.025, 0xffffff).mesh;
  scleraR.position.set(0.14, 0.25, 0.238);
  const irisR = makePart(0.06, 0.06, 0.028, 0x3b2fb8).mesh;
  irisR.position.set(0.08, 0.25, 0.239);

  const nose = makePart(0.1, 0.06, 0.035, 0xb87e5c).mesh;
  nose.position.set(0, 0.19, 0.24);
  const goatee = makePart(0.22, 0.1, 0.03, 0x422a18).mesh;
  goatee.position.set(0, 0.09, 0.238);
  const mouth = makePart(0.12, 0.045, 0.034, 0x8f553b).mesh;
  mouth.position.set(0, 0.11, 0.24);

  const armorHelmetMat = new THREE.MeshLambertMaterial({ color: 0xd4d4d8 });
  const armorHelmet = new THREE.Mesh(UNIT_BOX_GEO, armorHelmetMat);
  armorHelmet.scale.set(0.54, 0.36, 0.54);
  armorHelmet.position.set(0, 0.36, 0);
  armorHelmet.visible = false;

  head.add(
    skull,
    hairTop,
    hairBack,
    hairSideL,
    hairSideR,
    bangL,
    bangR,
    scleraL,
    irisL,
    scleraR,
    irisR,
    nose,
    goatee,
    mouth,
    armorHelmet
  );

  bodyPivot.add(legLData.leg, legRData.leg, torsoGroup, armLData.arm, armRData.arm, head);

  let lastSig = '';
  const updateEquipment = (
    heldStack: ItemStack | null,
    armorSlots: (ItemStack | null)[],
    atlasCanvas: HTMLCanvasElement
  ) => {
    const sig = `${heldStack?.id ?? ''}|${armorSlots.map((a) => a?.id ?? '').join(',')}`;
    if (sig === lastSig) return;
    lastSig = sig;

    // 1. Update 3rd-person held object in right hand
    if (!heldStack) {
      thirdPersonBlock.visible = false;
      thirdPersonItem.visible = false;
    } else if (heldStack.id.startsWith('block:')) {
      const bId = Number(heldStack.id.slice(6)) as BlockId;
      const isFlat =
        bId === BlockId.Torch ||
        bId === BlockId.RedstoneTorch ||
        bId === BlockId.TallGrass ||
        bId === BlockId.Dandelion ||
        bId === BlockId.Poppy ||
        bId === BlockId.Ladder ||
        bId === BlockId.OakSapling ||
        bId === BlockId.OakDoorClosed;
      if (isFlat) {
        thirdPersonItem.geometry = createExtrudedItemGeometry(heldStack.id, atlasCanvas);
        thirdPersonItem.visible = true;
        thirdPersonBlock.visible = false;
      } else {
        thirdPersonBlock.geometry = getDropBlockGeometry(bId);
        thirdPersonBlock.scale.setScalar(0.92);
        thirdPersonBlock.visible = true;
        thirdPersonItem.visible = false;
      }
    } else {
      thirdPersonItem.geometry = createExtrudedItemGeometry(heldStack.id, atlasCanvas);
      thirdPersonItem.visible = true;
      thirdPersonBlock.visible = false;
    }

    // 2. Update equipped armor colors/visibility (Helmet, Chestplate, Leggings, Boots)
    const armorColor = (stack: ItemStack | null) =>
      stack?.id.startsWith('diamond_') ? 0x4eece8 : 0xd4d4d8;

    const hasHelm = !!armorSlots[0];
    armorHelmet.visible = hasHelm;
    if (hasHelm) armorHelmetMat.color.setHex(armorColor(armorSlots[0]));

    const hasChest = !!armorSlots[1];
    armorChest.visible = hasChest;
    armLData.armorShoulder.visible = hasChest;
    armRData.armorShoulder.visible = hasChest;
    if (hasChest) {
      const c = armorColor(armorSlots[1]);
      armorChestMat.color.setHex(c);
      armLData.armorShoulderMat.color.setHex(c);
      armRData.armorShoulderMat.color.setHex(c);
    }

    const hasLegs = !!armorSlots[2];
    legLData.armorLeg.visible = hasLegs;
    legRData.armorLeg.visible = hasLegs;
    if (hasLegs) {
      const c = armorColor(armorSlots[2]);
      legLData.armorLegMat.color.setHex(c);
      legRData.armorLegMat.color.setHex(c);
    }

    const hasBoots = !!armorSlots[3];
    legLData.armorBoot.visible = hasBoots;
    legRData.armorBoot.visible = hasBoots;
    if (hasBoots) {
      const c = armorColor(armorSlots[3]);
      legLData.armorBootMat.color.setHex(c);
      legRData.armorBootMat.color.setHex(c);
    }
  };

  return {
    group,
    bodyPivot,
    torsoGroup,
    head,
    arms: [armLData.arm, armRData.arm],
    legs: [legLData.leg, legRData.leg],
    updateEquipment,
  };
}

export function createMobEntity(id: number, type: MobType, pos: THREE.Vector3): MobEntity {
  const group = new THREE.Group();
  const legs: THREE.Object3D[] = [];
  const arms: THREE.Object3D[] = [];
  const bodyMaterials: THREE.MeshLambertMaterial[] = [];
  const head = new THREE.Group();

  let hostile = false;
  let hp = 10;
  let width = 0.7;
  let height = 1.2;

  const track = (p: { mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial }) => {
    bodyMaterials.push(p.mat);
    return p.mesh;
  };

  if (type === 'sheep') {
    hp = 8;
    width = 0.8;
    height = 1.15;
    const body = track(makePart(0.65, 0.52, 0.9, 0xf2f2f2, 0.95));
    body.position.set(0, 0.65, 0);
    group.add(body);

    head.position.set(0, 0.85, 0.45);
    const woolCap = track(makePart(0.4, 0.38, 0.36, 0xf2f2f2, 0.95));
    woolCap.position.set(0, 0.05, 0.12);
    const face = track(makePart(0.32, 0.3, 0.2, 0xe8c4b0, 0.85));
    face.position.set(0, 0.02, 0.26);
    const eyeL = track(makePart(0.06, 0.06, 0.03, 0x1b1b1b));
    eyeL.position.set(-0.1, 0.07, 0.36);
    const eyeR = track(makePart(0.06, 0.06, 0.03, 0x1b1b1b));
    eyeR.position.set(0.1, 0.07, 0.36);
    head.add(woolCap, face, eyeL, eyeR);
    group.add(head);

    const legOffsets = [[-0.2, 0.4, 0.28], [0.2, 0.4, 0.28], [-0.2, 0.4, -0.28], [0.2, 0.4, -0.28]];
    for (const [lx, ly, lz] of legOffsets) {
      const piv = new THREE.Group();
      piv.position.set(lx, ly, lz);
      const lm = track(makePart(0.18, 0.4, 0.18, 0xd8b4a0));
      lm.position.y = -0.2;
      piv.add(lm);
      group.add(piv);
      legs.push(piv);
    }
  } else if (type === 'cow') {
    hp = 10;
    width = 0.85;
    height = 1.3;
    const body = track(makePart(0.72, 0.6, 1.05, 0x4b3526, 0.88));
    body.position.set(0, 0.72, 0);
    const patch = track(makePart(0.74, 0.3, 0.42, 0xe8e4dc, 0.9));
    patch.position.set(0, 0.78, 0.1);
    group.add(body, patch);

    head.position.set(0, 0.92, 0.55);
    const skull = track(makePart(0.42, 0.42, 0.38, 0x4b3526));
    skull.position.set(0, 0.02, 0.16);
    const snout = track(makePart(0.32, 0.18, 0.14, 0xd1b3a7));
    snout.position.set(0, -0.08, 0.34);
    const hornL = track(makePart(0.07, 0.16, 0.07, 0xc7bfb2, 0.6));
    hornL.position.set(-0.22, 0.22, 0.12);
    const hornR = track(makePart(0.07, 0.16, 0.07, 0xc7bfb2, 0.6));
    hornR.position.set(0.22, 0.22, 0.12);
    head.add(skull, snout, hornL, hornR);
    group.add(head);

    const legOffsets = [[-0.22, 0.45, 0.34], [0.22, 0.45, 0.34], [-0.22, 0.45, -0.34], [0.22, 0.45, -0.34]];
    for (const [lx, ly, lz] of legOffsets) {
      const piv = new THREE.Group();
      piv.position.set(lx, ly, lz);
      const lm = track(makePart(0.2, 0.45, 0.2, 0x3b281c));
      lm.position.y = -0.225;
      piv.add(lm);
      group.add(piv);
      legs.push(piv);
    }
  } else if (type === 'pig') {
    hp = 10;
    width = 0.8;
    height = 0.95;
    const body = track(makePart(0.6, 0.48, 0.88, 0xf29ca3, 0.82));
    body.position.set(0, 0.5, 0);
    group.add(body);

    head.position.set(0, 0.62, 0.44);
    const skull = track(makePart(0.42, 0.4, 0.4, 0xf29ca3, 0.82));
    skull.position.set(0, 0.02, 0.16);
    const snout = track(makePart(0.24, 0.16, 0.1, 0xe87b86, 0.8));
    snout.position.set(0, -0.04, 0.38);
    const eyeL = track(makePart(0.07, 0.05, 0.03, 0x1b1b1b));
    eyeL.position.set(-0.14, 0.08, 0.36);
    const eyeR = track(makePart(0.07, 0.05, 0.03, 0x1b1b1b));
    eyeR.position.set(0.14, 0.08, 0.36);
    head.add(skull, snout, eyeL, eyeR);
    group.add(head);

    const legOffsets = [[-0.18, 0.28, 0.28], [0.18, 0.28, 0.28], [-0.18, 0.28, -0.28], [0.18, 0.28, -0.28]];
    for (const [lx, ly, lz] of legOffsets) {
      const piv = new THREE.Group();
      piv.position.set(lx, ly, lz);
      const lm = track(makePart(0.18, 0.28, 0.18, 0xe88a92));
      lm.position.y = -0.14;
      piv.add(lm);
      group.add(piv);
      legs.push(piv);
    }
  } else if (type === 'zombie') {
    hostile = true;
    hp = 20;
    width = 0.65;
    height = 1.95;
    const shirt = track(makePart(0.5, 0.72, 0.25, 0x2f8799, 0.85));
    shirt.position.set(0, 1.08, 0);
    group.add(shirt);

    head.position.set(0, 1.44, 0);
    const skull = track(makePart(0.46, 0.46, 0.46, 0x557d3b, 0.85));
    skull.position.y = 0.23;
    const eyeL = track(makePart(0.08, 0.05, 0.03, 0x1c1c1c));
    eyeL.position.set(-0.1, 0.24, 0.23);
    const eyeR = track(makePart(0.08, 0.05, 0.03, 0x1c1c1c));
    eyeR.position.set(0.1, 0.24, 0.23);
    head.add(skull, eyeL, eyeR);
    group.add(head);

    for (const sx of [-0.36, 0.36]) {
      const armPiv = new THREE.Group();
      armPiv.position.set(sx, 1.38, 0);
      armPiv.rotation.x = -Math.PI / 2.2; // Classic zombie outstretched arms!
      const am = track(makePart(0.2, 0.68, 0.2, 0x557d3b));
      am.position.y = -0.34;
      armPiv.add(am);
      group.add(armPiv);
      arms.push(armPiv);
    }

    for (const lx of [-0.13, 0.13]) {
      const legPiv = new THREE.Group();
      legPiv.position.set(lx, 0.72, 0);
      const lm = track(makePart(0.23, 0.72, 0.23, 0x3b3582));
      lm.position.y = -0.36;
      legPiv.add(lm);
      group.add(legPiv);
      legs.push(legPiv);
    }
  } else if (type === 'skeleton') {
    hostile = true;
    hp = 20;
    width = 0.62;
    height = 1.95;
    const ribcage = track(makePart(0.46, 0.7, 0.22, 0xd8d8d8, 0.65));
    ribcage.position.set(0, 1.08, 0);
    group.add(ribcage);

    head.position.set(0, 1.44, 0);
    const skull = track(makePart(0.44, 0.44, 0.44, 0xe3e3e3, 0.65));
    skull.position.y = 0.22;
    const eyeL = track(makePart(0.09, 0.07, 0.03, 0x181818));
    eyeL.position.set(-0.1, 0.22, 0.22);
    const eyeR = track(makePart(0.09, 0.07, 0.03, 0x181818));
    eyeR.position.set(0.1, 0.22, 0.22);
    head.add(skull, eyeL, eyeR);
    group.add(head);

    for (const sx of [-0.32, 0.32]) {
      const armPiv = new THREE.Group();
      armPiv.position.set(sx, 1.38, 0);
      armPiv.rotation.x = -Math.PI / 2.4;
      const am = track(makePart(0.12, 0.68, 0.12, 0xd8d8d8, 0.65));
      am.position.y = -0.34;
      armPiv.add(am);
      if (sx > 0) {
        const bow = track(makePart(0.07, 0.5, 0.12, 0x704f29));
        bow.position.set(0, -0.68, 0.12);
        armPiv.add(bow);
      }
      group.add(armPiv);
      arms.push(armPiv);
    }

    for (const lx of [-0.13, 0.13]) {
      const legPiv = new THREE.Group();
      legPiv.position.set(lx, 0.72, 0);
      const lm = track(makePart(0.12, 0.72, 0.12, 0xd0d0d0, 0.65));
      lm.position.y = -0.36;
      legPiv.add(lm);
      group.add(legPiv);
      legs.push(legPiv);
    }
  } else if (type === 'creeper') {
    hostile = true;
    hp = 20;
    width = 0.62;
    height = 1.72;
    const torso = track(makePart(0.46, 0.82, 0.28, 0x3ba835, 0.85));
    torso.position.set(0, 0.82, 0);
    group.add(torso);

    head.position.set(0, 1.24, 0);
    const skull = track(makePart(0.48, 0.48, 0.48, 0x45bd3e, 0.85));
    skull.position.y = 0.24;
    const eyeL = track(makePart(0.09, 0.09, 0.03, 0x111111));
    eyeL.position.set(-0.11, 0.28, 0.24);
    const eyeR = track(makePart(0.09, 0.09, 0.03, 0x111111));
    eyeR.position.set(0.11, 0.28, 0.24);
    const mouth = track(makePart(0.18, 0.12, 0.03, 0x111111));
    mouth.position.set(0, 0.14, 0.24);
    head.add(skull, eyeL, eyeR, mouth);
    group.add(head);

    const legOffsets = [[-0.16, 0.42, 0.18], [0.16, 0.42, 0.18], [-0.16, 0.42, -0.18], [0.16, 0.42, -0.18]];
    for (const [lx, ly, lz] of legOffsets) {
      const piv = new THREE.Group();
      piv.position.set(lx, ly, lz);
      const lm = track(makePart(0.22, 0.42, 0.22, 0x359630));
      lm.position.y = -0.21;
      piv.add(lm);
      group.add(piv);
      legs.push(piv);
    }
  } else if (type === 'spider') {
    hostile = true;
    hp = 16;
    width = 1.2;
    height = 0.78;

    const thorax = track(makePart(0.55, 0.4, 0.5, 0x2a2422, 0.85));
    thorax.position.set(0, 0.36, 0.05);
    const abdomen = track(makePart(0.75, 0.5, 0.72, 0x221c1a, 0.88));
    abdomen.position.set(0, 0.42, -0.55);
    group.add(thorax, abdomen);

    head.position.set(0, 0.38, 0.36);
    const skull = track(makePart(0.5, 0.42, 0.42, 0x2d2624, 0.85));
    skull.position.set(0, 0, 0.14);
    const eyeL = track(makePart(0.08, 0.06, 0.03, 0xdc2626, 0.3));
    eyeL.position.set(-0.12, 0.06, 0.35);
    const eyeR = track(makePart(0.08, 0.06, 0.03, 0xdc2626, 0.3));
    eyeR.position.set(0.12, 0.06, 0.35);
    const eyeL2 = track(makePart(0.05, 0.05, 0.03, 0xef4444, 0.3));
    eyeL2.position.set(-0.2, -0.02, 0.34);
    const eyeR2 = track(makePart(0.05, 0.05, 0.03, 0xef4444, 0.3));
    eyeR2.position.set(0.2, -0.02, 0.34);
    head.add(skull, eyeL, eyeR, eyeL2, eyeR2);
    group.add(head);

    const zOffsets = [0.22, 0.06, -0.1, -0.26];
    for (let i = 0; i < 4; i++) {
      for (const side of [-1, 1]) {
        const legPiv = new THREE.Group();
        legPiv.position.set(side * 0.28, 0.32, zOffsets[i]);
        legPiv.rotation.z = side * -0.45;
        const lm = track(makePart(0.65, 0.11, 0.11, 0x1d1817));
        lm.position.set(side * 0.32, -0.1, 0);
        legPiv.add(lm);
        group.add(legPiv);
        legs.push(legPiv);
      }
    }
  } else if (type === 'enderman') {
    hostile = true;
    hp = 40;
    width = 0.65;
    height = 2.75;

    const torso = track(makePart(0.46, 0.72, 0.24, 0x141418, 0.85));
    torso.position.set(0, 1.75, 0);
    group.add(torso);

    head.position.set(0, 2.12, 0);
    const skull = track(makePart(0.46, 0.46, 0.46, 0x16161b, 0.85));
    skull.position.y = 0.24;
    const eyeL = track(makePart(0.11, 0.05, 0.03, 0xd946ef, 0.2));
    eyeL.position.set(-0.11, 0.24, 0.23);
    const eyeR = track(makePart(0.11, 0.05, 0.03, 0xd946ef, 0.2));
    eyeR.position.set(0.11, 0.24, 0.23);
    head.add(skull, eyeL, eyeR);
    group.add(head);

    for (const sx of [-0.31, 0.31]) {
      const armPiv = new THREE.Group();
      armPiv.position.set(sx, 2.05, 0);
      const am = track(makePart(0.12, 1.35, 0.12, 0x141418));
      am.position.y = -0.68;
      armPiv.add(am);
      group.add(armPiv);
      arms.push(armPiv);
    }

    for (const lx of [-0.12, 0.12]) {
      const legPiv = new THREE.Group();
      legPiv.position.set(lx, 1.4, 0);
      const lm = track(makePart(0.13, 1.4, 0.13, 0x141418));
      lm.position.y = -0.7;
      legPiv.add(lm);
      group.add(legPiv);
      legs.push(legPiv);
    }
  }

  group.position.copy(pos);

  return {
    id,
    type,
    hostile,
    group,
    legs,
    arms,
    head,
    bodyMaterials,
    pos: pos.clone(),
    vel: new THREE.Vector3(),
    yaw: Math.random() * Math.PI * 2,
    hp,
    maxHp: hp,
    width,
    height,
    walkPhase: Math.random() * 10,
    aiTimer: Math.random() * 3,
    wanderYaw: Math.random() * Math.PI * 2,
    isMoving: false,
    hurtFlash: 0,
    attackCooldown: 0,
    fuseTimer: -1,
    fleeTimer: 0,
    soundTimer: 4 + Math.random() * 8,
    onGround: false,
  };
}

export function getMobDrops(type: MobType): { item: ItemId; count: number; xp: number }[] {
  switch (type) {
    case 'sheep':
      return [
        { item: BLOCK_ITEM(BlockId.WoolWhite), count: 1, xp: 2 },
        { item: 'raw_mutton', count: 1 + Math.floor(Math.random() * 2), xp: 1 },
      ];
    case 'cow':
      return [
        { item: 'leather', count: 1 + Math.floor(Math.random() * 2), xp: 2 },
        { item: 'raw_beef', count: 1 + Math.floor(Math.random() * 2), xp: 1 },
      ];
    case 'pig':
      return [{ item: 'raw_porkchop', count: 1 + Math.floor(Math.random() * 2), xp: 2 }];
    case 'zombie':
      return [{ item: 'rotten_flesh', count: 1 + Math.floor(Math.random() * 2), xp: 5 }];
    case 'skeleton':
      return [
        { item: 'bone', count: 1 + Math.floor(Math.random() * 2), xp: 5 },
        { item: 'arrow', count: 1 + Math.floor(Math.random() * 2), xp: 0 },
      ];
    case 'creeper':
      return [{ item: 'gunpowder', count: 1 + Math.floor(Math.random() * 2), xp: 5 }];
    case 'spider':
      return [{ item: 'string', count: 1 + Math.floor(Math.random() * 2), xp: 5 }];
    case 'enderman':
      return [{ item: 'ender_pearl', count: Math.random() < 0.7 ? 1 : 0, xp: 5 }];
  }
}

export function createEnderPearlMesh(): THREE.Mesh {
  return new THREE.Mesh(
    PEARL_GEO,
    new THREE.MeshLambertMaterial({
      color: 0x0f766e,
      emissive: 0x134e4a,
    })
  );
}

export function createDroppedItemMesh(
  stack: ItemStack,
  atlasTexture: THREE.CanvasTexture,
  atlasCanvas: HTMLCanvasElement
): THREE.Group {
  const g = new THREE.Group();

  const isFlatBlock =
    stack.id === BLOCK_ITEM(BlockId.Torch) ||
    stack.id === BLOCK_ITEM(BlockId.RedstoneTorch) ||
    stack.id === BLOCK_ITEM(BlockId.TallGrass) ||
    stack.id === BLOCK_ITEM(BlockId.Dandelion) ||
    stack.id === BLOCK_ITEM(BlockId.Poppy) ||
    stack.id === BLOCK_ITEM(BlockId.Ladder) ||
    stack.id === BLOCK_ITEM(BlockId.OakSapling) ||
    stack.id === BLOCK_ITEM(BlockId.OakDoorClosed);

  if (stack.id.startsWith('block:') && !isFlatBlock) {
    const bId = Number(stack.id.slice(6)) as BlockId;
    if (!sharedAtlasDropMat) {
      sharedAtlasDropMat = new THREE.MeshLambertMaterial({ map: atlasTexture });
    }
    const blockMesh = new THREE.Mesh(getDropBlockGeometry(bId), sharedAtlasDropMat);
    blockMesh.castShadow = true;
    blockMesh.position.y = 0.22;
    g.add(blockMesh);
    return g;
  }

  const itemMesh = new THREE.Mesh(
    createExtrudedItemGeometry(stack.id, atlasCanvas),
    sharedExtrudedDropMat
  );
  itemMesh.castShadow = true;
  itemMesh.scale.setScalar(0.36);
  itemMesh.position.y = 0.24;
  g.add(itemMesh);
  return g;
}

export function createArrowMesh(): THREE.Group {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(
    ARROW_SHAFT_GEO,
    new THREE.MeshLambertMaterial({ color: 0x7a5934 })
  );
  const tip = new THREE.Mesh(
    ARROW_TIP_GEO,
    new THREE.MeshLambertMaterial({ color: 0xcccccc })
  );
  tip.position.z = 0.28;
  g.add(shaft, tip);
  return g;
}

export function moveMobWithCollision(
  mob: MobEntity,
  world: VoxelWorld,
  dt: number
) {
  mob.vel.y -= 24 * dt;
  const hw = mob.width * 0.5;

  // X axis
  const nx = mob.pos.x + mob.vel.x * dt;
  if (!collidesBox(world, nx, mob.pos.y, mob.pos.z, hw, mob.height)) {
    mob.pos.x = nx;
  } else {
    if (mob.onGround && !collidesBox(world, nx, mob.pos.y + 1.05, mob.pos.z, hw, mob.height)) {
      mob.vel.y = 7.6;
    } else {
      mob.vel.x = 0;
    }
  }

  // Z axis
  const nz = mob.pos.z + mob.vel.z * dt;
  if (!collidesBox(world, mob.pos.x, mob.pos.y, nz, hw, mob.height)) {
    mob.pos.z = nz;
  } else {
    if (mob.onGround && !collidesBox(world, mob.pos.x, mob.pos.y + 1.05, nz, hw, mob.height)) {
      mob.vel.y = 7.6;
    } else {
      mob.vel.z = 0;
    }
  }

  // Y axis
  const ny = mob.pos.y + mob.vel.y * dt;
  if (!collidesBox(world, mob.pos.x, ny, mob.pos.z, hw, mob.height)) {
    mob.pos.y = ny;
    mob.onGround = false;
  } else {
    if (mob.vel.y < 0) {
      mob.pos.y = Math.floor(ny + 0.001) + 1;
      mob.onGround = true;
    }
    mob.vel.y = 0;
  }

  // Swim upward if in water
  const feetBlock = world.getBlock(Math.floor(mob.pos.x), Math.floor(mob.pos.y + 0.2), Math.floor(mob.pos.z));
  if (feetBlock === BlockId.Water) {
    mob.vel.y += 32 * dt;
    mob.vel.y = Math.min(mob.vel.y, 4);
  }
}

export function collidesBox(
  world: VoxelWorld,
  cx: number,
  by: number,
  cz: number,
  halfW: number,
  height: number
): boolean {
  const minX = Math.floor(cx - halfW);
  const maxX = Math.floor(cx + halfW);
  const minY = Math.floor(by + 0.001);
  const maxY = Math.floor(by + height - 0.001);
  const minZ = Math.floor(cz - halfW);
  const maxZ = Math.floor(cz + halfW);

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      for (let z = minZ; z <= maxZ; z++) {
        const b = world.getBlock(x, y, z);
        if (BLOCKS[b].solid) return true;
      }
    }
  }
  return false;
}

export function updateMobAmbientSounds(mob: MobEntity, distToPlayer: number, dt: number) {
  mob.soundTimer -= dt;
  if (mob.soundTimer <= 0) {
    mob.soundTimer = 6 + Math.random() * 10;
    if (distToPlayer < 16 && mob.type !== 'creeper') {
      soundEngine.playMobSound(mob.type);
    }
  }
}
