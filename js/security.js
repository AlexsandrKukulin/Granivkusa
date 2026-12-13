/**
 * HTML escaping and safe values for DOM templates.
 */
(function () {
  function escapeHtml(text) {
    return String(text ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeProductId(id) {
    if (typeof id !== "string") return "";
    if (!/^[a-z0-9._-]+$/i.test(id)) return "";
    if (!Array.isArray(window.PRODUCTS)) return "";
    return window.PRODUCTS.some((p) => p.id === id) ? id : "";
  }

  function safeImageSrc(src) {
    if (typeof src !== "string") return "";
    if (!/^assets\/products\/[a-z0-9._-]+\.jpg$/i.test(src)) return "";
    return src;
  }

  function clip(text, maxLen) {
    return String(text ?? "").trim().slice(0, maxLen);
  }

  window.Html = {
    escape: escapeHtml,
    safeProductId,
    safeImageSrc,
    clip,
  };
})();