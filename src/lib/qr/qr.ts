import "server-only";
import QRCode from "qrcode";

/**
 * QR-Code als SVG-Daten-URL (für <img>). Wird serverseitig aus einer eigenen
 * URL erzeugt; es werden keine externen Dienste genutzt.
 */
export async function qrDataUrl(text: string): Promise<string> {
  const svg = await QRCode.toString(text, {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#003060", light: "#ffffff" },
  });
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}
