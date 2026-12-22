import * as THREE from 'three';

interface Fbx61Node {
  name: string;
  props: unknown[];
  children: Fbx61Node[];
}

class BinCursor {
  public offset = 0;
  private view: DataView;
  private bytes: Uint8Array;
  private decoder = new TextDecoder('latin1');

  constructor(buffer: ArrayBuffer) {
    this.view = new DataView(buffer);
    this.bytes = new Uint8Array(buffer);
  }

  get length(): number {
    return this.bytes.byteLength;
  }

  readUint8(): number {
    return this.bytes[this.offset++];
  }

  readInt16(): number {
    const v = this.view.getInt16(this.offset, true);
    this.offset += 2;
    return v;
  }

  readInt32(): number {
    const v = this.view.getInt32(this.offset, true);
    this.offset += 4;
    return v;
  }

  readUint32(): number {
    const v = this.view.getUint32(this.offset, true);
    this.offset += 4;
    return v;
  }

  readFloat32(): number {
    const v = this.view.getFloat32(this.offset, true);
    this.offset += 4;
    return v;
  }

  readFloat64(): number {
    const v = this.view.getFloat64(this.offset, true);
    this.offset += 8;
    return v;
  }

  readInt64AsNumber(): number {
    const lo = this.view.getUint32(this.offset, true);
    const hi = this.view.getInt32(this.offset + 4, true);
    this.offset += 8;
    return hi * 4294967296 + lo;
  }

  readString(len: number): string {
    const slice = this.bytes.subarray(this.offset, this.offset + len);
    this.offset += len;
    return this.decoder.decode(slice);
  }

  readBytes(len: number): Uint8Array {
    const slice = this.bytes.slice(this.offset, this.offset + len);
    this.offset += len;
    return slice;
  }
}

function readProperty(cur: BinCursor): unknown {
  const code = String.fromCharCode(cur.readUint8());
  switch (code) {
    case 'C':
      return cur.readUint8() !== 0;
    case 'Y':
      return cur.readInt16();
    case 'I':
      return cur.readInt32();
    case 'F':
      return cur.readFloat32();
    case 'D':
      return cur.readFloat64();
    case 'L':
      return cur.readInt64AsNumber();
    case 'S': {
      const len = cur.readUint32();
      return cur.readString(len);
    }
    case 'R': {
      const len = cur.readUint32();
      return cur.readBytes(len);
    }
    default:
      throw new Error(`Unsupported FBX 6.1 property type '${code}' at byte ${cur.offset - 1}`);
  }
}

function parseNode(cur: BinCursor): Fbx61Node | null {
  const endOffset = cur.readUint32();
  const numProperties = cur.readUint32();
  const propertyListLen = cur.readUint32();
  const nameLen = cur.readUint8();
  const name = cur.readString(nameLen);

  if (endOffset === 0) return null;

  const props: unknown[] = new Array(numProperties);
  const propsEnd = cur.offset + propertyListLen;
  for (let i = 0; i < numProperties; i++) {
    props[i] = readProperty(cur);
  }
  cur.offset = propsEnd;

  const children: Fbx61Node[] = [];
  while (cur.offset < endOffset) {
    const child = parseNode(cur);
    if (child) children.push(child);
  }
  cur.offset = endOffset;
  return { name, props, children };
}

function findChild(node: Fbx61Node, name: string): Fbx61Node | undefined {
  return node.children.find((c) => c.name === name);
}

function parseProperties60(node: Fbx61Node): Map<string, unknown[]> {
  const map = new Map<string, unknown[]>();
  const p60 = findChild(node, 'Properties60');
  if (!p60) return map;
  for (const prop of p60.children) {
    if (prop.name === 'Property' && typeof prop.props[0] === 'string') {
      map.set(prop.props[0], prop.props.slice(3));
    }
  }
  return map;
}

function buildLocalMatrix(props: Map<string, unknown[]>): THREE.Matrix4 {
  const vec3Prop = (key: string, def: [number, number, number]): THREE.Vector3 => {
    const v = props.get(key);
    if (!v || v.length < 3) return new THREE.Vector3(...def);
    return new THREE.Vector3(Number(v[0]) || 0, Number(v[1]) || 0, Number(v[2]) || 0);
  };

  const deg2rad = Math.PI / 180;
  const t = vec3Prop('Lcl Translation', [0, 0, 0]);
  const rPre = vec3Prop('PreRotation', [0, 0, 0]).multiplyScalar(deg2rad);
  const rLcl = vec3Prop('Lcl Rotation', [0, 0, 0]).multiplyScalar(deg2rad);
  const rPost = vec3Prop('PostRotation', [0, 0, 0]).multiplyScalar(deg2rad);
  const s = vec3Prop('Lcl Scaling', [1, 1, 1]);

  const mT = new THREE.Matrix4().makeTranslation(t.x, t.y, t.z);
  const mPre = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rPre.x, rPre.y, rPre.z, 'XYZ'));
  const mR = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rLcl.x, rLcl.y, rLcl.z, 'XYZ'));
  const mPost = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rPost.x, rPost.y, rPost.z, 'XYZ'));
  const mS = new THREE.Matrix4().makeScale(s.x || 1, s.y || 1, s.z || 1);

  return mT.multiply(mPre).multiply(mR).multiply(mPost).multiply(mS);
}

function cleanFbxId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.split('\x00')[0];
}

function loadEmbeddedPngTexture(
  bytes: Uint8Array,
  isColor: boolean
): THREE.Texture | null {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return null;
  }
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: 'image/png' });
  const url = URL.createObjectURL(blob);
  const tex = new THREE.Texture();
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  const img = new Image();
  img.onload = () => {
    tex.image = img;
    tex.needsUpdate = true;
    URL.revokeObjectURL(url);
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
  };
  img.src = url;
  return tex;
}

export function getFbxBinaryVersion(buffer: ArrayBuffer): number {
  if (buffer.byteLength < 27) return 0;
  const view = new DataView(buffer);
  return view.getUint32(23, true);
}

/**
 * Parses an FBX 6.1 (FileVersion 6100) binary file (such as Mixamo's exported character.fbx)
 * into a Three.js Group containing its Bone hierarchy, SkinnedMesh, Skeleton, and embedded PNG textures.
 */
export function parseFbx61Binary(buffer: ArrayBuffer): THREE.Group {
  const cur = new BinCursor(buffer);
  cur.offset = 23; // Skip magic header
  const version = cur.readUint32();
  if (version >= 6400) {
    throw new Error(`Expected FBX 6.1 (<6400), received version ${version}`);
  }

  let objectsNode: Fbx61Node | null = null;
  let connectionsNode: Fbx61Node | null = null;

  while (cur.offset + 13 < cur.length) {
    const node = parseNode(cur);
    if (!node) break;
    if (node.name === 'Objects') objectsNode = node;
    else if (node.name === 'Connections') connectionsNode = node;
  }

  if (!objectsNode) {
    throw new Error('FBX 6.1 file missing Objects section');
  }

  const bonesByKey = new Map<string, THREE.Bone>();
  const meshNodes = new Map<string, Fbx61Node>();
  const clusterByKey = new Map<string, Fbx61Node>();
  const materialNodes = new Map<string, Fbx61Node>();
  const textureNodes = new Map<string, Fbx61Node>();
  const videoBytesByKey = new Map<string, Uint8Array>();

  for (const obj of objectsNode.children) {
    const key = typeof obj.props[0] === 'string' ? obj.props[0] : '';
    const subType = typeof obj.props[1] === 'string' ? obj.props[1] : '';

    if (obj.name === 'Model' && subType === 'LimbNode') {
      const bone = new THREE.Bone();
      bone.name = cleanFbxId(key);
      const mat = buildLocalMatrix(parseProperties60(obj));
      mat.decompose(bone.position, bone.quaternion, bone.scale);
      bonesByKey.set(key, bone);
    } else if (obj.name === 'Model' && subType === 'Mesh') {
      meshNodes.set(key, obj);
    } else if (obj.name === 'Deformer' && subType === 'Cluster') {
      clusterByKey.set(key, obj);
    } else if (obj.name === 'Material') {
      materialNodes.set(key, obj);
    } else if (obj.name === 'Texture') {
      textureNodes.set(key, obj);
    } else if (obj.name === 'Video') {
      const contentNode = findChild(obj, 'Content');
      if (contentNode && contentNode.props[0] instanceof Uint8Array) {
        videoBytesByKey.set(key, contentNode.props[0]);
      }
    }
  }

  // Parse connections (OO and OP)
  const parentOf = new Map<string, string>();
  const boneToCluster = new Map<string, string>();
  const clusterToBone = new Map<string, string>();
  const skinToClusters = new Map<string, string[]>();
  const meshToSkin = new Map<string, string>();
  const meshToMaterial = new Map<string, string>();
  const materialTexProps = new Map<string, Map<string, string>>();
  const textureToVideo = new Map<string, string>();

  if (connectionsNode) {
    for (const c of connectionsNode.children) {
      if (c.name !== 'Connect') continue;
      const kind = String(c.props[0] ?? '');
      const child = String(c.props[1] ?? '');
      const parent = String(c.props[2] ?? '');
      const prop = String(c.props[3] ?? '');

      if (kind === 'OO') {
        if (bonesByKey.has(child) && bonesByKey.has(parent)) {
          parentOf.set(child, parent);
        } else if (bonesByKey.has(child) && clusterByKey.has(parent)) {
          boneToCluster.set(child, parent);
          clusterToBone.set(parent, child);
        } else if (clusterByKey.has(child)) {
          const arr = skinToClusters.get(parent) ?? [];
          arr.push(child);
          skinToClusters.set(parent, arr);
        } else if (child.includes('\x01Deformer') && meshNodes.has(parent)) {
          meshToSkin.set(parent, child);
        } else if (materialNodes.has(child) && meshNodes.has(parent)) {
          meshToMaterial.set(parent, child);
        } else if (videoBytesByKey.has(child) && textureNodes.has(parent)) {
          textureToVideo.set(parent, child);
        }
      } else if (kind === 'OP' && textureNodes.has(child) && materialNodes.has(parent)) {
        const m = materialTexProps.get(parent) ?? new Map<string, string>();
        m.set(prop, child);
        materialTexProps.set(parent, m);
      }
    }
  }

  const rootGroup = new THREE.Group();
  rootGroup.name = 'FBX61Root';

  // Build Bone hierarchy
  for (const [key, bone] of bonesByKey.entries()) {
    const parentKey = parentOf.get(key);
    if (parentKey && bonesByKey.has(parentKey)) {
      bonesByKey.get(parentKey)!.add(bone);
    } else {
      rootGroup.add(bone);
    }
  }

  // Build Materials
  const builtMaterials = new Map<string, THREE.MeshStandardMaterial>();
  for (const [matKey] of materialNodes.entries()) {
    const texMap = materialTexProps.get(matKey);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.06,
    });

    if (texMap) {
      const diffTexKey = texMap.get('DiffuseColor');
      if (diffTexKey) {
        const vidKey = textureToVideo.get(diffTexKey);
        const bytes = vidKey ? videoBytesByKey.get(vidKey) : undefined;
        if (bytes) {
          const t = loadEmbeddedPngTexture(bytes, true);
          if (t) mat.map = t;
        }
      }
      const normTexKey = texMap.get('NormalMap') ?? texMap.get('Bump');
      if (normTexKey) {
        const vidKey = textureToVideo.get(normTexKey);
        const bytes = vidKey ? videoBytesByKey.get(vidKey) : undefined;
        if (bytes) {
          const t = loadEmbeddedPngTexture(bytes, false);
          if (t) {
            mat.normalMap = t;
            mat.normalScale.set(0.85, 0.85);
          }
        }
      }
    }
    builtMaterials.set(matKey, mat);
  }

  // Build SkinnedMeshes
  for (const [meshKey, meshNode] of meshNodes.entries()) {
    const vertsNode = findChild(meshNode, 'Vertices');
    const polyNode = findChild(meshNode, 'PolygonVertexIndex');
    if (!vertsNode || !polyNode) continue;

    const rawVerts = vertsNode.props as number[];
    const polyIdx = polyNode.props as number[];
    const vertCount = Math.floor(rawVerts.length / 3);

    const normLayer = findChild(meshNode, 'LayerElementNormal');
    const rawNormals = (normLayer ? findChild(normLayer, 'Normals')?.props : undefined) as
      | number[]
      | undefined;

    const uvLayer = findChild(meshNode, 'LayerElementUV');
    const rawUvs = (uvLayer ? findChild(uvLayer, 'UV')?.props : undefined) as number[] | undefined;
    const rawUvIdx = (uvLayer ? findChild(uvLayer, 'UVIndex')?.props : undefined) as
      | number[]
      | undefined;

    // Collect skin influences per vertex index
    const skinKey = meshToSkin.get(meshKey);
    const clusterKeys = skinKey ? skinToClusters.get(skinKey) ?? [] : [];
    const skeletonBones: THREE.Bone[] = [];
    const boneInverses: THREE.Matrix4[] = [];
    const vertexInfluences: Array<Array<{ boneIndex: number; weight: number }>> = Array.from(
      { length: vertCount },
      () => []
    );

    for (const cKey of clusterKeys) {
      const cNode = clusterByKey.get(cKey);
      const bKey = clusterToBone.get(cKey);
      const bone = bKey ? bonesByKey.get(bKey) : undefined;
      if (!cNode || !bone) continue;

      const boneIndex = skeletonBones.length;
      skeletonBones.push(bone);

      const tlNode = findChild(cNode, 'TransformLink');
      const inverse = new THREE.Matrix4();
      if (tlNode && tlNode.props.length >= 16) {
        const m = new THREE.Matrix4().fromArray(tlNode.props.slice(0, 16) as number[]);
        inverse.copy(m).invert();
      }
      boneInverses.push(inverse);

      const idxs = (findChild(cNode, 'Indexes')?.props ?? []) as number[];
      const wts = (findChild(cNode, 'Weights')?.props ?? []) as number[];
      const len = Math.min(idxs.length, wts.length);
      for (let i = 0; i < len; i++) {
        const vi = idxs[i];
        const w = wts[i];
        if (vi >= 0 && vi < vertCount && w > 0) {
          vertexInfluences[vi].push({ boneIndex, weight: w });
        }
      }
    }

    // Precompute top-4 skin indices/weights per original vertex
    const vertSkinIdx = new Uint16Array(vertCount * 4);
    const vertSkinWt = new Float32Array(vertCount * 4);
    for (let v = 0; v < vertCount; v++) {
      const inf = vertexInfluences[v];
      if (inf.length === 0) {
        vertSkinWt[v * 4] = 1;
        continue;
      }
      inf.sort((a, b) => b.weight - a.weight);
      let sum = 0;
      const limit = Math.min(4, inf.length);
      for (let k = 0; k < limit; k++) sum += inf[k].weight;
      const invSum = sum > 0 ? 1 / sum : 1;
      for (let k = 0; k < limit; k++) {
        vertSkinIdx[v * 4 + k] = inf[k].boneIndex;
        vertSkinWt[v * 4 + k] = inf[k].weight * invSum;
      }
    }

    // Triangulate polygons
    const triPositions: number[] = [];
    const triNormals: number[] = [];
    const triUvs: number[] = [];
    const triSkinIdx: number[] = [];
    const triSkinWt: number[] = [];

    let polyCorners: Array<{ vIdx: number; pvIdx: number }> = [];
    const pushCorner = (vIdx: number, pvIdx: number) => {
      triPositions.push(rawVerts[vIdx * 3], rawVerts[vIdx * 3 + 1], rawVerts[vIdx * 3 + 2]);
      if (rawNormals && pvIdx * 3 + 2 < rawNormals.length) {
        triNormals.push(rawNormals[pvIdx * 3], rawNormals[pvIdx * 3 + 1], rawNormals[pvIdx * 3 + 2]);
      }
      if (rawUvs && rawUvIdx && pvIdx < rawUvIdx.length) {
        const uvi = rawUvIdx[pvIdx];
        triUvs.push(rawUvs[uvi * 2], rawUvs[uvi * 2 + 1]);
      }
      if (skeletonBones.length > 0) {
        const base = vIdx * 4;
        triSkinIdx.push(vertSkinIdx[base], vertSkinIdx[base + 1], vertSkinIdx[base + 2], vertSkinIdx[base + 3]);
        triSkinWt.push(vertSkinWt[base], vertSkinWt[base + 1], vertSkinWt[base + 2], vertSkinWt[base + 3]);
      }
    };

    for (let pvIdx = 0; pvIdx < polyIdx.length; pvIdx++) {
      const raw = polyIdx[pvIdx];
      const isEnd = raw < 0;
      const vIdx = isEnd ? ~raw : raw;
      polyCorners.push({ vIdx, pvIdx });

      if (isEnd) {
        if (polyCorners.length >= 3) {
          const c0 = polyCorners[0];
          for (let i = 1; i + 1 < polyCorners.length; i++) {
            pushCorner(c0.vIdx, c0.pvIdx);
            pushCorner(polyCorners[i].vIdx, polyCorners[i].pvIdx);
            pushCorner(polyCorners[i + 1].vIdx, polyCorners[i + 1].pvIdx);
          }
        }
        polyCorners = [];
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(triPositions, 3));
    if (triNormals.length === triPositions.length) {
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(triNormals, 3));
    } else {
      geo.computeVertexNormals();
    }
    if (triUvs.length > 0) {
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(triUvs, 2));
    }
    if (skeletonBones.length > 0) {
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(triSkinIdx, 4));
      geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(triSkinWt, 4));
    }

    const matKey = meshToMaterial.get(meshKey);
    const mat =
      (matKey ? builtMaterials.get(matKey) : undefined) ??
      new THREE.MeshStandardMaterial({ color: 0x7a746c, roughness: 0.8 });

    const meshLocal = buildLocalMatrix(parseProperties60(meshNode));

    if (skeletonBones.length > 0) {
      const skinnedMesh = new THREE.SkinnedMesh(geo, mat);
      skinnedMesh.name = cleanFbxId(meshKey);
      meshLocal.decompose(skinnedMesh.position, skinnedMesh.quaternion, skinnedMesh.scale);
      skinnedMesh.castShadow = true;
      skinnedMesh.receiveShadow = true;
      skinnedMesh.frustumCulled = false;
      rootGroup.add(skinnedMesh);
      rootGroup.updateMatrixWorld(true);
      skinnedMesh.bind(new THREE.Skeleton(skeletonBones, boneInverses), skinnedMesh.matrixWorld);
    } else {
      const staticMesh = new THREE.Mesh(geo, mat);
      staticMesh.name = cleanFbxId(meshKey);
      meshLocal.decompose(staticMesh.position, staticMesh.quaternion, staticMesh.scale);
      rootGroup.add(staticMesh);
    }
  }

  return rootGroup;
}
