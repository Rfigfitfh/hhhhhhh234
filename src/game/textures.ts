import * as THREE from 'three';

export interface MaterialLibrary {
  oakFloor: THREE.MeshStandardMaterial;
  tileFloor: THREE.MeshStandardMaterial;
  tileWall: THREE.MeshStandardMaterial;
  wallpaper: THREE.MeshStandardMaterial;
  brick: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  woodTrim: THREE.MeshStandardMaterial;
  rustedMetal: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  fabricDark: THREE.MeshStandardMaterial;
  mattress: THREE.MeshStandardMaterial;
  grassYard: THREE.MeshStandardMaterial;
  rooftopDeck: THREE.MeshStandardMaterial;
  stairWood: THREE.MeshStandardMaterial;
  stairMetal: THREE.MeshStandardMaterial;
  fenceWood: THREE.MeshStandardMaterial;
  metalSiding: THREE.MeshStandardMaterial;
  grannySkin: THREE.MeshStandardMaterial;
  grannyDress: THREE.MeshStandardMaterial;
  paintingTextures: THREE.CanvasTexture[];
  cobwebMat: THREE.MeshBasicMaterial;
  contactShadowTex: THREE.CanvasTexture;
  dustMoteTex: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function addOilCraquelureAndVignette(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seedOffset: number
): void {
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.46, w * 0.18, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(0.68, 'rgba(12, 8, 5, 0.35)');
  vig.addColorStop(1, 'rgba(4, 3, 2, 0.82)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // Subtle aged varnish yellowing & damp mildew blotches near corners
  ctx.fillStyle = 'rgba(46, 34, 18, 0.16)';
  ctx.fillRect(0, 0, w, h);

  // Deterministic oil-paint craquelure web lines
  ctx.strokeStyle = 'rgba(8, 6, 4, 0.42)';
  ctx.lineWidth = 0.9;
  for (let i = 0; i < 28; i++) {
    let x = ((Math.sin((i + seedOffset) * 19.31) * 43758.5) % 1 + 1) % 1 * w;
    let y = ((Math.cos((i + seedOffset) * 41.17) * 19341.7) % 1 + 1) % 1 * h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 3; s++) {
      x += Math.sin((i * 3 + s + seedOffset) * 7.1) * 22;
      y += Math.cos((i * 5 + s + seedOffset) * 5.3) * 24;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function createHorrorPaintingTextures(anisotropy: number): THREE.CanvasTexture[] {
  const out: THREE.CanvasTexture[] = [];

  // Painting 0: Pale Victorian Matriarch in Mourning Dress (eye sockets at 110,125 and 146,125)
  {
    const [c, ctx] = makeCanvas(256, 320);
    const bg = ctx.createRadialGradient(128, 120, 14, 128, 160, 195);
    bg.addColorStop(0, '#30251c');
    bg.addColorStop(0.55, '#17110d');
    bg.addColorStop(1, '#070504');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 320);

    // High-collared mourning gown & shawl
    ctx.fillStyle = '#0e0b0b';
    ctx.beginPath();
    ctx.moveTo(28, 320);
    ctx.quadraticCurveTo(64, 194, 128, 186);
    ctx.quadraticCurveTo(192, 194, 228, 320);
    ctx.closePath();
    ctx.fill();

    // Pale lace collar & silver cameo brooch
    ctx.fillStyle = '#685f52';
    ctx.beginPath();
    ctx.moveTo(104, 192);
    ctx.lineTo(128, 224);
    ctx.lineTo(152, 192);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8b7752';
    ctx.beginPath();
    ctx.ellipse(128, 212, 6, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Neck shadow & gaunt face
    ctx.fillStyle = '#6c6252';
    ctx.fillRect(114, 168, 28, 28);
    ctx.fillStyle = '#978b77';
    ctx.beginPath();
    ctx.ellipse(128, 128, 42, 56, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hollowed cheekbones & brow ridge
    ctx.fillStyle = 'rgba(20, 14, 11, 0.52)';
    ctx.beginPath();
    ctx.ellipse(103, 146, 13, 21, 0.28, 0, Math.PI * 2);
    ctx.ellipse(153, 146, 13, 21, -0.28, 0, Math.PI * 2);
    ctx.fill();

    // Severe parted Victorian hair & mourning veil
    ctx.fillStyle = '#181514';
    ctx.beginPath();
    ctx.arc(128, 108, 49, Math.PI, 0);
    ctx.lineTo(176, 178);
    ctx.lineTo(160, 126);
    ctx.lineTo(128, 104);
    ctx.lineTo(96, 126);
    ctx.lineTo(80, 178);
    ctx.closePath();
    ctx.fill();

    // Silver-grey streaks in hair
    ctx.strokeStyle = 'rgba(155, 148, 136, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(92, 104);
    ctx.quadraticCurveTo(110, 92, 128, 98);
    ctx.moveTo(164, 104);
    ctx.quadraticCurveTo(146, 92, 128, 98);
    ctx.stroke();

    // Sunken eye sockets aligned with tracking pupils
    ctx.fillStyle = '#070505';
    ctx.beginPath();
    ctx.ellipse(110, 125, 11, 8.5, 0, 0, Math.PI * 2);
    ctx.ellipse(146, 125, 11, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Grim pinched mouth & nose bridge shadow
    ctx.strokeStyle = '#382a24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(128, 122);
    ctx.lineTo(126, 146);
    ctx.lineTo(132, 148);
    ctx.stroke();

    ctx.strokeStyle = '#1b1110';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(111, 162);
    ctx.quadraticCurveTo(128, 155, 145, 163);
    ctx.stroke();

    addOilCraquelureAndVignette(ctx, 256, 320, 11);
    const t = finalizeTexture(c, anisotropy, true, 1, 1);
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    out.push(t);
  }

  // Painting 1: Tall Shadowed Victorian Nobleman in Fog
  {
    const [c, ctx] = makeCanvas(256, 320);
    const glow = ctx.createRadialGradient(128, 122, 10, 128, 145, 165);
    glow.addColorStop(0, '#36291f');
    glow.addColorStop(0.55, '#171210');
    glow.addColorStop(1, '#060608');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 256, 320);

    // Tall shoulders & dark frock coat
    ctx.fillStyle = '#0e0c0e';
    ctx.beginPath();
    ctx.moveTo(28, 320);
    ctx.lineTo(52, 198);
    ctx.quadraticCurveTo(128, 178, 204, 198);
    ctx.lineTo(228, 320);
    ctx.closePath();
    ctx.fill();

    // High collar & muted cravat
    ctx.fillStyle = '#4e463d';
    ctx.beginPath();
    ctx.moveTo(114, 188);
    ctx.lineTo(128, 232);
    ctx.lineTo(142, 188);
    ctx.closePath();
    ctx.fill();

    // Neck shadow & weathered oil-toned face
    ctx.fillStyle = '#4c433a';
    ctx.fillRect(114, 162, 28, 28);
    const skinGrad = ctx.createRadialGradient(120, 118, 6, 128, 126, 54);
    skinGrad.addColorStop(0, '#857867');
    skinGrad.addColorStop(0.65, '#64594c');
    skinGrad.addColorStop(1, '#3b332c');
    ctx.fillStyle = skinGrad;
    ctx.beginPath();
    ctx.ellipse(128, 124, 36, 50, 0, 0, Math.PI * 2);
    ctx.fill();

    // Swept dark hair & temple shadow
    ctx.fillStyle = '#141112';
    ctx.beginPath();
    ctx.arc(128, 92, 38, Math.PI * 0.92, Math.PI * 0.08);
    ctx.fill();

    // Hollow cheek & brow shadows
    ctx.fillStyle = 'rgba(14, 10, 9, 0.45)';
    ctx.beginPath();
    ctx.ellipse(106, 136, 10, 15, 0.25, 0, Math.PI * 2);
    ctx.ellipse(150, 136, 10, 15, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Tapered Victorian mustache & pointed chin beard (below lip at y=148+)
    ctx.fillStyle = '#171314';
    ctx.beginPath();
    ctx.moveTo(101, 146);
    ctx.quadraticCurveTo(128, 138, 155, 146);
    ctx.quadraticCurveTo(145, 156, 128, 152);
    ctx.quadraticCurveTo(111, 156, 101, 146);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(98, 146);
    ctx.quadraticCurveTo(128, 196, 158, 146);
    ctx.quadraticCurveTo(146, 178, 128, 184);
    ctx.quadraticCurveTo(110, 178, 98, 146);
    ctx.closePath();
    ctx.fill();

    // Nose bridge shadow & deep-set shadowy eyes
    ctx.strokeStyle = '#332822';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(128, 114);
    ctx.lineTo(126, 136);
    ctx.lineTo(131, 138);
    ctx.stroke();

    ctx.fillStyle = '#090707';
    ctx.beginPath();
    ctx.ellipse(112, 118, 9.5, 6.5, 0, 0, Math.PI * 2);
    ctx.ellipse(144, 118, 9.5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a89c82';
    ctx.beginPath();
    ctx.arc(112, 118, 1.7, 0, Math.PI * 2);
    ctx.arc(144, 118, 1.7, 0, Math.PI * 2);
    ctx.fill();

    addOilCraquelureAndVignette(ctx, 256, 320, 29);
    const t = finalizeTexture(c, anisotropy, true, 1, 1);
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    out.push(t);
  }

  // Painting 2: Haunted Gothic Estate & Dead Oaks under Blood Moon
  {
    const [c, ctx] = makeCanvas(320, 224);
    const sky = ctx.createLinearGradient(0, 0, 0, 224);
    sky.addColorStop(0, '#0f080b');
    sky.addColorStop(0.55, '#3b1718');
    sky.addColorStop(0.8, '#1a0e10');
    sky.addColorStop(1, '#070709');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 320, 224);

    // Blood moon & smoky cloud streaks
    const moonGlow = ctx.createRadialGradient(236, 58, 12, 236, 58, 56);
    moonGlow.addColorStop(0, 'rgba(196, 74, 56, 0.85)');
    moonGlow.addColorStop(1, 'rgba(196, 74, 56, 0)');
    ctx.fillStyle = moonGlow;
    ctx.fillRect(175, 0, 120, 120);

    ctx.fillStyle = '#b94436';
    ctx.beginPath();
    ctx.arc(236, 58, 22, 0, Math.PI * 2);
    ctx.fill();

    // Distant Gothic manor silhouette with twin gables & glowing window
    ctx.fillStyle = '#09080a';
    ctx.fillRect(88, 98, 134, 80);
    ctx.beginPath();
    ctx.moveTo(80, 98);
    ctx.lineTo(124, 58);
    ctx.lineTo(155, 86);
    ctx.lineTo(186, 50);
    ctx.lineTo(230, 98);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(198, 44, 12, 34); // Chimney

    ctx.fillStyle = '#d98a38';
    ctx.fillRect(181, 70, 10, 15);
    ctx.fillRect(118, 118, 11, 16);

    // Gnarled dead oak silhouette on left foreground
    ctx.strokeStyle = '#050506';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(34, 185);
    ctx.quadraticCurveTo(44, 124, 30, 74);
    ctx.moveTo(36, 122);
    ctx.lineTo(74, 82);
    ctx.moveTo(34, 96);
    ctx.lineTo(8, 58);
    ctx.stroke();

    // Dark hillside & lake reflection
    ctx.fillStyle = '#060608';
    ctx.fillRect(0, 174, 320, 50);
    ctx.fillStyle = 'rgba(170, 62, 46, 0.28)';
    ctx.fillRect(228, 182, 18, 30);

    addOilCraquelureAndVignette(ctx, 320, 224, 47);
    const t = finalizeTexture(c, anisotropy, true, 1, 1);
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    out.push(t);
  }

  // Painting 3: Hollow-Eyed Victorian Nursery Child (eye sockets at 110,125 and 146,125)
  {
    const [c, ctx] = makeCanvas(256, 320);
    const bg = ctx.createRadialGradient(128, 124, 12, 128, 160, 185);
    bg.addColorStop(0, '#262123');
    bg.addColorStop(1, '#09080a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 320);

    // Pale face & dark Victorian curls
    ctx.fillStyle = '#201814';
    ctx.beginPath();
    ctx.arc(128, 110, 48, Math.PI * 0.85, Math.PI * 0.15);
    ctx.fill();

    ctx.fillStyle = '#7e766b';
    ctx.beginPath();
    ctx.ellipse(128, 128, 39, 44, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bangs / fringe
    ctx.fillStyle = '#1b1411';
    ctx.beginPath();
    ctx.arc(128, 100, 44, Math.PI, 0);
    ctx.fill();

    // Dark velvet tunic & scalloped lace collar
    ctx.fillStyle = '#19141b';
    ctx.beginPath();
    ctx.moveTo(64, 320);
    ctx.lineTo(78, 176);
    ctx.quadraticCurveTo(128, 166, 178, 176);
    ctx.lineTo(192, 320);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#6f695f';
    ctx.beginPath();
    ctx.moveTo(92, 176);
    ctx.quadraticCurveTo(128, 202, 164, 176);
    ctx.closePath();
    ctx.fill();

    // Hollow eye sockets aligned with tracking pupils
    ctx.fillStyle = '#070608';
    ctx.beginPath();
    ctx.arc(110, 125, 9.5, 0, Math.PI * 2);
    ctx.arc(146, 125, 9.5, 0, Math.PI * 2);
    ctx.fill();

    // Small unblinking mouth
    ctx.strokeStyle = '#281e1c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(118, 154);
    ctx.lineTo(138, 154);
    ctx.stroke();

    addOilCraquelureAndVignette(ctx, 256, 320, 63);
    const t = finalizeTexture(c, anisotropy, true, 1, 1);
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    out.push(t);
  }

  return out;
}

export function createMaterialLibrary(maxAnisotropy: number): MaterialLibrary {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  // 1. Aged Oak Floorboards (Albedo + Bump)
  const [oakC, oakCtx] = makeCanvas(512, 512);
  const [oakBumpC, oakBumpCtx] = makeCanvas(512, 512);
  oakCtx.fillStyle = '#332216';
  oakCtx.fillRect(0, 0, 512, 512);
  oakBumpCtx.fillStyle = '#888888';
  oakBumpCtx.fillRect(0, 0, 512, 512);

  const plankCount = 8;
  const plankH = 512 / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const y = i * plankH;
    const tone = (i % 3) * 7 - 7;
    oakCtx.fillStyle = `rgb(${54 + tone}, ${36 + Math.floor(tone * 0.7)}, ${22 + Math.floor(tone * 0.5)})`;
    oakCtx.fillRect(0, y + 2, 512, plankH - 3);

    for (let g = 0; g < 36; g++) {
      const gy = y + 3 + Math.random() * (plankH - 6);
      oakCtx.fillStyle = g % 2 === 0 ? 'rgba(18, 10, 5, 0.28)' : 'rgba(88, 62, 40, 0.16)';
      oakCtx.fillRect(0, gy, 512, 1 + Math.random() * 1.6);
      oakBumpCtx.fillStyle = g % 2 === 0 ? 'rgba(40,40,40,0.3)' : 'rgba(200,200,200,0.22)';
      oakBumpCtx.fillRect(0, gy, 512, 1.5);
    }

    oakCtx.fillStyle = '#110a06';
    oakCtx.fillRect(0, y, 512, 2.5);
    oakBumpCtx.fillStyle = '#5c5c5c';
    oakBumpCtx.fillRect(0, y, 512, 2.5);

    const jointX = ((i * 173 + 80) % 440) + 30;
    oakCtx.fillRect(jointX, y, 2.5, plankH);
    oakBumpCtx.fillRect(jointX, y, 2.5, plankH);
  }
  for (let s = 0; s < 16; s++) {
    const sx = Math.random() * 512;
    const sy = Math.random() * 512;
    const r = 24 + Math.random() * 54;
    const grad = oakCtx.createRadialGradient(sx, sy, 2, sx, sy, r);
    grad.addColorStop(0, 'rgba(12, 8, 6, 0.36)');
    grad.addColorStop(1, 'rgba(12, 8, 6, 0)');
    oakCtx.fillStyle = grad;
    oakCtx.fillRect(sx - r, sy - r, r * 2, r * 2);
  }
  const oakMap = finalizeTexture(oakC, maxAnisotropy, true, 3, 3);
  const oakBump = finalizeTexture(oakBumpC, maxAnisotropy, false, 3, 3);
  textures.push(oakMap, oakBump);

  const oakFloor = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: oakMap,
    bumpMap: oakBump,
    bumpScale: 0.01,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.06,
  });

  // 2. Cracked Kitchen / Bathroom Floor Tile
  const [tileC, tileCtx] = makeCanvas(512, 512);
  const [tileBumpC, tileBumpCtx] = makeCanvas(512, 512);
  tileCtx.fillStyle = '#21221e';
  tileCtx.fillRect(0, 0, 512, 512);
  tileBumpCtx.fillStyle = '#6e6e6e';
  tileBumpCtx.fillRect(0, 0, 512, 512);

  const cells = 8;
  const cellS = 512 / cells;
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const dark = (r + c) % 2 === 0;
      const v = dark ? 40 : 82;
      tileCtx.fillStyle = `rgb(${v + 4}, ${v + 2}, ${v - 4})`;
      tileCtx.fillRect(c * cellS + 2, r * cellS + 2, cellS - 4, cellS - 4);
      tileBumpCtx.fillStyle = '#929292';
      tileBumpCtx.fillRect(c * cellS + 2, r * cellS + 2, cellS - 4, cellS - 4);
    }
  }
  for (let s = 0; s < 18; s++) {
    const sx = Math.random() * 512;
    const sy = Math.random() * 512;
    const rad = 18 + Math.random() * 44;
    const gr = tileCtx.createRadialGradient(sx, sy, 2, sx, sy, rad);
    gr.addColorStop(0, 'rgba(18, 15, 11, 0.44)');
    gr.addColorStop(1, 'rgba(18, 15, 11, 0)');
    tileCtx.fillStyle = gr;
    tileCtx.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
  }
  const tileMap = finalizeTexture(tileC, maxAnisotropy, true, 3, 3);
  const tileBump = finalizeTexture(tileBumpC, maxAnisotropy, false, 3, 3);
  textures.push(tileMap, tileBump);

  const tileFloor = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tileMap,
    bumpMap: tileBump,
    bumpScale: 0.008,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.06,
  });

  // 2b. Grimy Porcelain Bathroom Wall Tiles
  const [twC, twCtx] = makeCanvas(256, 256);
  twCtx.fillStyle = '#252a28';
  twCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 4; c++) {
      const shade = 74 + Math.floor(Math.random() * 14);
      twCtx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 2})`;
      twCtx.fillRect(c * 64 + 2, r * 32 + 2, 60, 28);
    }
  }
  const twMap = finalizeTexture(twC, maxAnisotropy, true, 2, 2);
  textures.push(twMap);
  const tileWall = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: twMap,
    bumpMap: tileBump,
    bumpScale: 0.02,
    roughness: 0.48,
    metalness: 0.06,
  });

  // 3. Peeling Vintage Damask Wallpaper
  const [wallC, wallCtx] = makeCanvas(512, 512);
  const [wallBumpC, wallBumpCtx] = makeCanvas(512, 512);
  wallCtx.fillStyle = '#2d3028';
  wallCtx.fillRect(0, 0, 512, 512);
  wallBumpCtx.fillStyle = '#909090';
  wallBumpCtx.fillRect(0, 0, 512, 512);

  for (let x = 0; x < 512; x += 32) {
    wallCtx.fillStyle = x % 64 === 0 ? 'rgba(18, 20, 16, 0.45)' : 'rgba(60, 64, 52, 0.24)';
    wallCtx.fillRect(x, 0, 14, 512);
    for (let y = 16; y < 512; y += 48) {
      wallCtx.fillStyle = 'rgba(78, 82, 66, 0.14)';
      wallCtx.beginPath();
      wallCtx.moveTo(x + 7, y - 9);
      wallCtx.lineTo(x + 13, y);
      wallCtx.lineTo(x + 7, y + 9);
      wallCtx.lineTo(x + 1, y);
      wallCtx.closePath();
      wallCtx.fill();
    }
  }
  for (let p = 0; p < 20; p++) {
    let cx = Math.random() * 480;
    let cy = Math.random() * 480;
    wallCtx.strokeStyle = 'rgba(14, 12, 10, 0.6)';
    wallCtx.lineWidth = 1.4;
    wallCtx.beginPath();
    wallCtx.moveTo(cx, cy);
    for (let seg = 0; seg < 6; seg++) {
      cx += (Math.random() - 0.5) * 28;
      cy += 8 + Math.random() * 20;
      wallCtx.lineTo(cx, cy);
    }
    wallCtx.stroke();
    wallBumpCtx.strokeStyle = '#383838';
    wallBumpCtx.lineWidth = 2;
    wallBumpCtx.stroke();
  }
  for (let d = 0; d < 26; d++) {
    const dx = Math.random() * 512;
    const gr = wallCtx.createLinearGradient(0, 0, 0, 260 + Math.random() * 220);
    gr.addColorStop(0, 'rgba(10, 11, 8, 0.55)');
    gr.addColorStop(1, 'rgba(10, 11, 8, 0)');
    wallCtx.fillStyle = gr;
    wallCtx.fillRect(dx, 0, 6 + Math.random() * 14, 512);
  }
  const wallMap = finalizeTexture(wallC, maxAnisotropy, true, 2, 1);
  const wallBump = finalizeTexture(wallBumpC, maxAnisotropy, false, 2, 1);
  textures.push(wallMap, wallBump);

  const wallpaper = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: wallMap,
    bumpMap: wallBump,
    bumpScale: 0.032,
    roughness: 0.88,
    metalness: 0.02,
  });

  // 4. Damp Basement Concrete / Stone
  const [concC, concCtx] = makeCanvas(512, 512);
  const [concBumpC, concBumpCtx] = makeCanvas(512, 512);
  concCtx.fillStyle = '#26292c';
  concCtx.fillRect(0, 0, 512, 512);
  concBumpCtx.fillStyle = '#808080';
  concBumpCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 450; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const s = 3 + Math.random() * 16;
    const v = 26 + Math.floor(Math.random() * 32);
    concCtx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 4}, 0.38)`;
    concCtx.fillRect(x, y, s, s);
    concBumpCtx.fillStyle = Math.random() > 0.5 ? 'rgba(190,190,190,0.28)' : 'rgba(40,40,40,0.32)';
    concBumpCtx.fillRect(x, y, s, s);
  }
  const concMap = finalizeTexture(concC, maxAnisotropy, true, 3, 2);
  const concBump = finalizeTexture(concBumpC, maxAnisotropy, false, 3, 2);
  textures.push(concMap, concBump);

  const concrete = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: concMap,
    bumpMap: concBump,
    bumpScale: 0.012,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.06,
  });

  const brick = new THREE.MeshStandardMaterial({
    color: 0x452d28,
    map: concMap,
    bumpMap: concBump,
    bumpScale: 0.04,
    roughness: 0.88,
    metalness: 0.03,
  });

  // 5. Dark Walnut Wood
  const [wDarkC, wDarkCtx] = makeCanvas(256, 256);
  wDarkCtx.fillStyle = '#29180f';
  wDarkCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    wDarkCtx.fillStyle = y % 6 === 0 ? 'rgba(14, 7, 4, 0.34)' : 'rgba(70, 44, 28, 0.2)';
    wDarkCtx.fillRect(0, y, 256, 2);
  }
  const wDarkMap = finalizeTexture(wDarkC, maxAnisotropy, true, 1, 1);
  textures.push(wDarkMap);

  const woodDark = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: wDarkMap,
    bumpMap: oakBump,
    bumpScale: 0.02,
    roughness: 0.68,
    metalness: 0.05,
  });

  const woodTrim = new THREE.MeshStandardMaterial({
    color: 0x3b2618,
    bumpMap: oakBump,
    bumpScale: 0.015,
    roughness: 0.58,
    metalness: 0.06,
  });

  const rustedMetal = new THREE.MeshStandardMaterial({
    color: 0x3b3634,
    bumpMap: concBump,
    bumpScale: 0.02,
    roughness: 0.55,
    metalness: 0.72,
  });

  const brass = new THREE.MeshStandardMaterial({
    color: 0xb9934c,
    roughness: 0.28,
    metalness: 0.88,
  });

  const fabricDark = new THREE.MeshStandardMaterial({
    color: 0x26242a,
    roughness: 0.94,
    metalness: 0.0,
  });

  const mattress = new THREE.MeshStandardMaterial({
    color: 0x726e65,
    roughness: 0.9,
    metalness: 0.0,
  });

  // 5b. Outdoor Backyard Grass/Gravel, Rooftop Slate Deck, Weathered Fence & Metal Siding
  const [grassC, grassCtx] = makeCanvas(512, 512);
  grassCtx.fillStyle = '#182117';
  grassCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1200; i++) {
    const gx = Math.random() * 512;
    const gy = Math.random() * 512;
    const gShade = 22 + Math.floor(Math.random() * 24);
    grassCtx.fillStyle = i % 7 === 0 ? '#2b241c' : `rgb(${gShade - 4}, ${gShade + 12}, ${gShade - 5})`;
    grassCtx.fillRect(gx, gy, 2 + Math.random() * 4, 2 + Math.random() * 6);
  }
  const grassMap = finalizeTexture(grassC, maxAnisotropy, true, 6, 4);
  textures.push(grassMap);
  const grassYard = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: grassMap,
    bumpMap: concBump,
    bumpScale: 0.018,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.06,
  });

  const [roofC, roofCtx] = makeCanvas(512, 512);
  roofCtx.fillStyle = '#1d2025';
  roofCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 600; i++) {
    const rx = Math.random() * 512;
    const ry = Math.random() * 512;
    const s = 4 + Math.random() * 14;
    const v = 22 + Math.floor(Math.random() * 22);
    roofCtx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 5}, 0.42)`;
    roofCtx.fillRect(rx, ry, s, s);
  }
  roofCtx.strokeStyle = 'rgba(10, 12, 16, 0.5)';
  roofCtx.lineWidth = 2;
  for (let y = 0; y < 512; y += 64) {
    roofCtx.beginPath();
    roofCtx.moveTo(0, y);
    roofCtx.lineTo(512, y);
    roofCtx.stroke();
  }
  const roofMap = finalizeTexture(roofC, maxAnisotropy, true, 4, 4);
  textures.push(roofMap);
  const rooftopDeck = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: roofMap,
    bumpMap: concBump,
    bumpScale: 0.01,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.06,
  });

  const stairWood = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: wDarkMap,
    bumpMap: oakBump,
    bumpScale: 0.008,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.06,
  });

  const stairMetal = new THREE.MeshStandardMaterial({
    color: 0x35373b,
    map: concMap,
    bumpMap: concBump,
    bumpScale: 0.008,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.06,
  });

  const [fenceC, fenceCtx] = makeCanvas(256, 256);
  fenceCtx.fillStyle = '#251c16';
  fenceCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 32) {
    const tone = (x % 64 === 0 ? 6 : -4) + Math.floor(Math.random() * 6);
    fenceCtx.fillStyle = `rgb(${44 + tone}, ${34 + tone}, ${26 + tone})`;
    fenceCtx.fillRect(x + 2, 0, 28, 256);
    fenceCtx.fillStyle = '#120d0a';
    fenceCtx.fillRect(x, 0, 2, 256);
  }
  const fenceMap = finalizeTexture(fenceC, maxAnisotropy, true, 4, 1);
  textures.push(fenceMap);
  const fenceWood = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: fenceMap,
    bumpMap: oakBump,
    bumpScale: 0.03,
    roughness: 0.88,
    metalness: 0.02,
  });

  const [sidingC, sidingCtx] = makeCanvas(256, 256);
  sidingCtx.fillStyle = '#2c3136';
  sidingCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    sidingCtx.fillStyle = x % 32 === 0 ? 'rgba(18, 20, 24, 0.45)' : 'rgba(92, 98, 108, 0.22)';
    sidingCtx.fillRect(x, 0, 8, 256);
  }
  const sidingMap = finalizeTexture(sidingC, maxAnisotropy, true, 2, 1);
  textures.push(sidingMap);
  const metalSiding = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sidingMap,
    bumpMap: concBump,
    bumpScale: 0.025,
    roughness: 0.56,
    metalness: 0.62,
  });

  // 6. Decayed Zombie Skin & Tattered Coat Materials
  const [skinC, skinCtx] = makeCanvas(256, 256);
  skinCtx.fillStyle = '#7c826e';
  skinCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 75; i++) {
    skinCtx.strokeStyle = i % 3 === 0 ? 'rgba(65, 16, 16, 0.48)' : 'rgba(32, 36, 26, 0.42)';
    skinCtx.lineWidth = 1.6;
    skinCtx.beginPath();
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    skinCtx.moveTo(x, y);
    skinCtx.quadraticCurveTo(x + 12, y + (Math.random() - 0.5) * 16, x + 28, y + (Math.random() - 0.5) * 10);
    skinCtx.stroke();
  }
  const skinMap = finalizeTexture(skinC, maxAnisotropy, true, 1, 1);
  textures.push(skinMap);

  const grannySkin = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: skinMap,
    bumpMap: concBump,
    bumpScale: 0.022,
    roughness: 0.78,
    metalness: 0.04,
  });

  const [dressC, dressCtx] = makeCanvas(256, 256);
  dressCtx.fillStyle = '#252624';
  dressCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 20; i++) {
    const bx = Math.random() * 256;
    const by = Math.random() * 256;
    const r = 10 + Math.random() * 28;
    const gr = dressCtx.createRadialGradient(bx, by, 2, bx, by, r);
    gr.addColorStop(0, 'rgba(92, 14, 14, 0.65)');
    gr.addColorStop(1, 'rgba(92, 14, 14, 0)');
    dressCtx.fillStyle = gr;
    dressCtx.fillRect(bx - r, by - r, r * 2, r * 2);
  }
  const dressMap = finalizeTexture(dressC, maxAnisotropy, true, 1, 1);
  textures.push(dressMap);

  const grannyDress = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: dressMap,
    roughness: 0.94,
    metalness: 0.02,
  });

  // 7. Haunted Oil Paintings
  const paintingTextures = createHorrorPaintingTextures(maxAnisotropy);
  textures.push(...paintingTextures);

  // 8. Corner Cobwebs
  const [webC, webCtx] = makeCanvas(128, 128);
  webCtx.clearRect(0, 0, 128, 128);
  webCtx.strokeStyle = 'rgba(210, 210, 210, 0.35)';
  webCtx.lineWidth = 1;
  for (let a = 0; a <= 7; a++) {
    const ang = (a / 7) * (Math.PI / 2);
    webCtx.beginPath();
    webCtx.moveTo(0, 0);
    webCtx.lineTo(Math.cos(ang) * 124, Math.sin(ang) * 124);
    webCtx.stroke();
  }
  for (let r = 24; r <= 108; r += 20) {
    webCtx.beginPath();
    for (let a = 0; a <= 14; a++) {
      const ang = (a / 14) * (Math.PI / 2);
      const sag = Math.sin((a / 14) * Math.PI) * 5;
      const px = Math.cos(ang) * (r - sag);
      const py = Math.sin(ang) * (r - sag);
      if (a === 0) webCtx.moveTo(px, py);
      else webCtx.lineTo(px, py);
    }
    webCtx.stroke();
  }
  const cobwebTex = new THREE.CanvasTexture(webC);
  textures.push(cobwebTex);
  const cobwebMat = new THREE.MeshBasicMaterial({
    map: cobwebTex,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // 9. Contact Shadow Disc & Dust Mote Textures
  const [shadC, shadCtx] = makeCanvas(128, 128);
  const sGrad = shadCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  sGrad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  sGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  sGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shadCtx.fillStyle = sGrad;
  shadCtx.fillRect(0, 0, 128, 128);
  const contactShadowTex = new THREE.CanvasTexture(shadC);
  textures.push(contactShadowTex);

  const [dustC, dustCtx] = makeCanvas(64, 64);
  const dGrad = dustCtx.createRadialGradient(32, 32, 1, 32, 32, 30);
  dGrad.addColorStop(0, 'rgba(220, 230, 255, 0.95)');
  dGrad.addColorStop(0.4, 'rgba(200, 215, 240, 0.35)');
  dGrad.addColorStop(1, 'rgba(200, 215, 240, 0)');
  dustCtx.fillStyle = dGrad;
  dustCtx.fillRect(0, 0, 64, 64);
  const dustMoteTex = new THREE.CanvasTexture(dustC);
  textures.push(dustMoteTex);

  materials.push(
    oakFloor,
    tileFloor,
    tileWall,
    wallpaper,
    brick,
    concrete,
    woodDark,
    woodTrim,
    rustedMetal,
    brass,
    fabricDark,
    mattress,
    grassYard,
    rooftopDeck,
    stairWood,
    stairMetal,
    fenceWood,
    metalSiding,
    grannySkin,
    grannyDress,
    cobwebMat
  );

  return {
    oakFloor,
    tileFloor,
    tileWall,
    wallpaper,
    brick,
    concrete,
    woodDark,
    woodTrim,
    rustedMetal,
    brass,
    fabricDark,
    mattress,
    grassYard,
    rooftopDeck,
    stairWood,
    stairMetal,
    fenceWood,
    metalSiding,
    grannySkin,
    grannyDress,
    paintingTextures,
    cobwebMat,
    contactShadowTex,
    dustMoteTex,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
