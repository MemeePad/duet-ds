export async function cartridgeIcon(file) {
  if (!file || file.size < 0x6c) return null;
  const header = new DataView(await file.slice(0x68, 0x6c).arrayBuffer());
  const banner = header.getUint32(0, true);
  if (banner < 0x200 || banner + 0x240 > file.size) return null;
  const bytes = new Uint8Array(await file.slice(banner + 0x20, banner + 0x240).arrayBuffer());
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const pixels = ctx.createImageData(32,32);
  let visible = false;
  for (let y=0; y<32; y++) for (let x=0; x<32; x++) {
    const tile = (y>>3)*4 + (x>>3);
    const pair = bytes[tile*32 + (y%8)*4 + ((x%8)>>1)];
    const index = (pair >> ((x%2)*4)) & 15;
    if (!index) continue;
    visible = true;
    const at = 512 + index*2, color = bytes[at] | bytes[at+1]<<8;
    const pos = (y*32+x)*4;
    for (let c=0;c<3;c++) pixels.data[pos+c] = ((color>>(5*c))&31)*255/31;
    pixels.data[pos+3]=255;
  }
  if (!visible) return null;
  ctx.putImageData(pixels,0,0);
  return canvas.toDataURL('image/png');
}
