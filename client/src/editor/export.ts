import { PAGE_SIZE } from './page';
import { getStage } from './stageRegistry';

export type ExportFormat = 'png' | 'jpg' | 'pdf';

// Renders the page only, at `scale` times its design size, as an image data URL.
function renderPage(mimeType: 'image/png' | 'image/jpeg', scale: number): string {
  const stage = getStage();
  if (!stage) throw new Error('The canvas is not ready yet.');

  // Things that must not appear in the file.
  const hidden = [...stage.find('Transformer'), ...stage.find('.guides')];
  const wasVisible = hidden.map((node) => node.visible());
  const previous = { x: stage.x(), y: stage.y(), scaleX: stage.scaleX(), scaleY: stage.scaleY() };

  try {
    hidden.forEach((node) => node.visible(false));
    // Draw the page at its true size, at the top-left, ignoring zoom and pan.
    stage.position({ x: 0, y: 0 });
    stage.scale({ x: 1, y: 1 });
    return stage.toDataURL({
      x: 0,
      y: 0,
      width: PAGE_SIZE.width,
      height: PAGE_SIZE.height,
      pixelRatio: scale,
      mimeType,
      quality: 0.95,
    });
  } finally {
    // Always put the view back, even if rendering failed.
    stage.position({ x: previous.x, y: previous.y });
    stage.scale({ x: previous.scaleX, y: previous.scaleY });
    hidden.forEach((node, i) => node.visible(wasVisible[i]));
    stage.batchDraw();
  }
}

function fileName(title: string) {
  const clean = title
    .trim()
    .replace(/[^\w\- ]+/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 60);
  return clean || 'design';
}

function download(href: string, name: string) {
  const link = document.createElement('a');
  link.href = href;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function exportDesign(format: ExportFormat, scale: number, title: string) {
  await document.fonts.ready;
  const name = fileName(title);

  if (format === 'png') {
    download(renderPage('image/png', scale), `${name}.png`);
    return;
  }

  if (format === 'jpg') {
    download(renderPage('image/jpeg', scale), `${name}.jpg`);
    return;
  }

  // PDF: one page the same shape as the design, with the picture filling it.
  const image = renderPage('image/jpeg', scale);
  const { jsPDF } = await import('jspdf'); // loaded only when needed
  const pdf = new jsPDF({
    unit: 'px',
    format: [PAGE_SIZE.width, PAGE_SIZE.height],
    orientation: 'portrait',
    hotfixes: ['px_scaling'],
  });
  pdf.addImage(image, 'JPEG', 0, 0, PAGE_SIZE.width, PAGE_SIZE.height);
  pdf.save(`${name}.pdf`);
}