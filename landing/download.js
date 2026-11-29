/**
 * The only place the Windows download points.
 * When a real installer is published, set available to true and fill the
 * fields that exist. Leave unknown fields null. Do not invent them.
 */
export const downloadOffer = {
  available: false,
  href: "https://github.com/chanixx786/focus/releases",
  label: "Windows build coming soon",
  version: null,
  fileType: null,
  size: null,
  released: null,
  requirements: null,
};

export function applyDownload(root = document) {
  const offer = downloadOffer;
  const label = offer.available ? "Download for Windows" : offer.label;
  root.querySelectorAll("[data-download]").forEach((el) => {
    if (el.hasAttribute("href")) el.href = offer.href;
    el.textContent = label;
  });
  root.querySelectorAll("[data-release-link]").forEach((el) => {
    el.href = offer.href;
  });
  const meta = root.querySelector("[data-download-meta]");
  if (!meta) return;
  const bits = offer.available
    ? [offer.version, offer.fileType, offer.size, offer.released, offer.requirements].filter(Boolean)
    : [];
  meta.hidden = bits.length === 0;
  meta.textContent = bits.join(" · ");
}
