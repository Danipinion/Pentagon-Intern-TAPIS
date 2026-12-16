import { toBlob } from "html-to-image";

export async function renderSummaryCardBlob(
  element: HTMLElement
): Promise<Blob> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }
  await new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  );

  if (element.offsetWidth === 0 || element.offsetHeight === 0) {
    throw new Error("Elemen kartu belum siap dirender.");
  }

  const blob = await toBlob(element, {
    pixelRatio: 2.5,
    backgroundColor: "#FFFFFF",
    cacheBust: true,
    skipFonts: false,
  });
  if (!blob || blob.size < 1500) {
    throw new Error("Gagal merender kartu menjadi gambar PNG.");
  }
  return blob;
}

export async function copySummaryCardToClipboard(
  element: HTMLElement,
  textSummary?: string
): Promise<boolean> {
  if (
    typeof navigator === "undefined" ||
    !navigator.clipboard ||
    typeof ClipboardItem === "undefined"
  ) {
    return false;
  }
  try {
    const blob = await renderSummaryCardBlob(element);
    if (textSummary && textSummary.trim()) {
      try {
        await navigator.clipboard.write([
          new ClipboardItem({
            "image/png": blob,
            "text/plain": new Blob([textSummary], { type: "text/plain" }),
          }),
        ]);
        return true;
      } catch {
        // Fallback: some browsers only allow a single MIME type per ClipboardItem
      }
    }
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return true;
  } catch {
    return false;
  }
}

export async function downloadSummaryCardPng(
  element: HTMLElement,
  filename: string
): Promise<void> {
  const blob = await renderSummaryCardBlob(element);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function shareSummaryCard(
  element: HTMLElement,
  title: string,
  text: string
): Promise<"shared-file" | "shared-text" | "fallback-download"> {
  try {
    const blob = await renderSummaryCardBlob(element);
    const file = new File([blob], "tapis-klarifikasi.png", {
      type: "image/png",
    });

    if (
      typeof navigator !== "undefined" &&
      navigator.share &&
      navigator.canShare &&
      navigator.canShare({ files: [file] })
    ) {
      await navigator.share({
        title,
        text,
        files: [file],
      });
      return "shared-file";
    }

    if (typeof navigator !== "undefined" && navigator.share) {
      await navigator.share({ title, text });
      return "shared-text";
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
  }

  // Fallback for desktop browsers without Web Share API: copy to clipboard + open WhatsApp Web text or download PNG.
  await downloadSummaryCardPng(element, "tapis-klarifikasi.png");
  return "fallback-download";
}
