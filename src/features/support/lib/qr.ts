import QRCode from "qrcode";

/**
 * Pure: an SVG path ("M x y h1 v1 h-1 z" per dark module) for a QR code of
 * `text`, plus its size in modules. Rendered as JSX, so no HTML injection and
 * no network request is involved.
 */
export function qrPath(text: string): { size: number; path: string } {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: "M" });
  const size = modules.size;
  let path = "";
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (modules.get(y, x)) path += `M${x} ${y}h1v1h-1z`;
    }
  }
  return { size, path };
}
