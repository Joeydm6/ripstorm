// Public card IDs from gifts.json. The same ID survives in older saves.
const portraits = new Map([
  ['94c7670661accf5c', 'img/crimson.webp'],
  ['4beb8c8f88e91d4f', 'img/emerald.webp'],
  ['6597f95b61875c14', 'img/copper.webp'],
  ['e2c93ec1a38351e8', 'img/violet.webp'],
  ['b85c3a13648c1f39', 'img/cobalt.webp'],
  ['bcc993e8d936e19c', 'img/volt.webp'],
  ['dc2ab70c59d8272e', 'img/orange.webp'],
  ['f79dcc0e8d3557bf', 'img/teal.webp'],
]);

export const portraitSrc = id => portraits.get(id) || '';

export function showGiftPortrait(id) {
  const src = portraitSrc(id);
  if (!src) return;
  for (const selector of ['#gift', '#start .hd']) {
    const image = new Image();
    image.className = 'giftPortrait';
    image.alt = 'Your builder';
    image.src = src;
    document.querySelector(selector).prepend(image);
  }
}

// Compose locally so only the finished picture goes to the share sheet.
export async function shareCard(image, top, renderTop) {
  const logo = new Image();
  logo.src = 'logo.svg';
  await Promise.all([image.decode(), logo.decode(), document.fonts.ready]);
  const card = document.createElement('canvas');
  card.width = card.height = 1080;
  const ctx = card.getContext('2d');
  ctx.fillStyle = '#0a2529';
  ctx.fillRect(0, 0, 1080, 1080);
  renderTop(ctx, 414, 56, 760);
  const fade = ctx.createLinearGradient(0, 56, 0, 816);
  for (const [at, color] of [[0,'#0a2529'], [.34,'#0a252900'], [.91,'#0a252900'], [1,'#0a2529']]) fade.addColorStop(at, color);
  ctx.fillStyle = fade;
  ctx.fillRect(414, 56, 666, 760);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(690, 0); ctx.lineTo(318, 1080); ctx.lineTo(0, 1080);
  ctx.clip();
  ctx.fillStyle = '#125057';
  ctx.fillRect(0, 0, 690, 1080);
  ctx.drawImage(image, -148, 88, 780, 780);
  ctx.restore();
  ctx.strokeStyle = '#f5e90a'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(690, 0); ctx.lineTo(318, 1080); ctx.stroke();
  ctx.drawImage(logo, 696, 62, 348, 96);
  ctx.fillStyle = '#0a2529';
  ctx.beginPath(); ctx.moveTo(0, 854); ctx.lineTo(1080, 799); ctx.lineTo(1080, 1080); ctx.lineTo(0, 1080); ctx.fill();
  ctx.fillStyle = '#f5e90a'; ctx.font = '700 32px Txt';
  ctx.fillText('MY TOP', 50, 914);
  ctx.fillStyle = '#eef8f5'; ctx.font = '900 126px Disp';
  ctx.fillText(top, 46, 1030, 980);
  const blob = await new Promise(resolve => card.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Image export failed');
  const file = new File([blob], 'ripstorm.png', { type: blob.type });
  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ title: top, files: [file] }); return; }
    catch (error) { if (error.name === 'AbortError') return; }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file); link.download = file.name; link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
