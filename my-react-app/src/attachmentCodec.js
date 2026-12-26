const PREFIX = "NXFILE|";

export function encodeFileToText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const [meta, base64 = ""] = dataUrl.split(",");
      const mimeMatch = meta.match(/data:(.*);base64/);
      const mime = mimeMatch?.[1] || file.type || "application/octet-stream";
      const safeName = String(file.name || "attachment").replace(/\|/g, "_");
      resolve(`${PREFIX}${safeName}|${mime}|${base64}`);
    };
    reader.onerror = () => reject(new Error("Failed to read selected file."));
    reader.readAsDataURL(file);
  });
}

export function parseStoredAttachment(rawText, fallbackName = "download.bin") {
  const text = String(rawText || "").trim();
  if (text.startsWith(PREFIX)) {
    const parts = text.slice(PREFIX.length).split("|");
    const fileName = parts[0] || fallbackName;
    const mime = parts[1] || "application/octet-stream";
    const base64 = parts.slice(2).join("|");
    return { isFile: true, fileName, mime, base64, plainText: "" };
  }
  if (text.startsWith("data:")) {
    const [meta, base64 = ""] = text.split(",");
    const mimeMatch = meta.match(/data:(.*);base64/);
    return {
      isFile: true,
      fileName: fallbackName,
      mime: mimeMatch?.[1] || "application/octet-stream",
      base64,
      plainText: ""
    };
  }
  return { isFile: false, fileName: "", mime: "", base64: "", plainText: text };
}

export function downloadStoredAttachment(rawText, fallbackName = "download.bin") {
  const parsed = parseStoredAttachment(rawText, fallbackName);
  if (!parsed.isFile || !parsed.base64) return false;

  const binary = atob(parsed.base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

  const blob = new Blob([bytes], { type: parsed.mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = parsed.fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
