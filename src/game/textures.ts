import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  facadeMap: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  shadowDiscMap: THREE.CanvasTexture;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Shibuya Scramble Asphalt Texture
  const asphaltCanvas = document.createElement('canvas');
  asphaltCanvas.width = 512;
  asphaltCanvas.height = 512;
  const actx = asphaltCanvas.getContext('2d')!;
  actx.fillStyle = '#181b26';
  actx.fillRect(0, 0, 512, 512);

  // Subtle aggregate tarmac speckle
  for (let i = 0; i < 4800; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = 20 + Math.floor(Math.random() * 24);
    actx.fillStyle = `rgb(${shade},${shade + 2},${shade + 9})`;
    actx.fillRect(x, y, 2, 2);
  }

  // Shibuya Scramble zebra crosswalk stripes along edges
  actx.fillStyle = '#cfd6e6';
  for (let i = 24; i < 488; i += 44) {
    actx.fillRect(i, 16, 22, 46);
    actx.fillRect(i, 450, 22, 46);
    actx.fillRect(16, i, 46, 22);
    actx.fillRect(450, i, 46, 22);
  }

  // Subtle intersection lane lines
  actx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
  actx.lineWidth = 4;
  actx.strokeRect(72, 72, 368, 368);

  const asphaltMap = new THREE.CanvasTexture(asphaltCanvas);
  asphaltMap.colorSpace = THREE.SRGBColorSpace;
  asphaltMap.wrapS = THREE.RepeatWrapping;
  asphaltMap.wrapT = THREE.RepeatWrapping;
  asphaltMap.repeat.set(3, 3);
  asphaltMap.anisotropy = maxAnisotropy;

  // 2. Concrete Bump Map (Linear space)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const v = 90 + Math.floor(Math.random() * 80);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const asphaltBump = new THREE.CanvasTexture(bumpCanvas);
  asphaltBump.wrapS = THREE.RepeatWrapping;
  asphaltBump.wrapT = THREE.RepeatWrapping;
  asphaltBump.repeat.set(6, 6);

  const concreteBump = asphaltBump.clone();
  concreteBump.needsUpdate = true;

  // 3. Shibuya Building Window Facade Texture
  const facadeCanvas = document.createElement('canvas');
  facadeCanvas.width = 256;
  facadeCanvas.height = 512;
  const fctx = facadeCanvas.getContext('2d')!;
  fctx.fillStyle = '#202638';
  fctx.fillRect(0, 0, 256, 512);

  // Horizontal concrete spandrels & illuminated urban windows
  for (let row = 0; row < 16; row++) {
    const y = row * 32 + 6;
    for (let col = 0; col < 6; col++) {
      const x = col * 40 + 10;
      const lit = (row * 7 + col * 13) % 5 !== 0;
      if (lit) {
        const warm = (row + col) % 3 === 0;
        fctx.fillStyle = warm ? '#7890b8' : '#3d4c6e';
      } else {
        fctx.fillStyle = '#111521';
      }
      fctx.fillRect(x, y, 28, 20);
    }
    fctx.fillStyle = '#161b29';
    fctx.fillRect(0, row * 32, 256, 4);
  }

  const facadeMap = new THREE.CanvasTexture(facadeCanvas);
  facadeMap.colorSpace = THREE.SRGBColorSpace;
  facadeMap.wrapS = THREE.RepeatWrapping;
  facadeMap.wrapT = THREE.RepeatWrapping;
  facadeMap.anisotropy = maxAnisotropy;

  // 4. Soft Radial Contact Shadow Disc
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 128, 128);
  const shadowDiscMap = new THREE.CanvasTexture(shadowCanvas);

  return {
    asphaltMap,
    asphaltBump,
    facadeMap,
    concreteBump,
    shadowDiscMap,
  };
}
