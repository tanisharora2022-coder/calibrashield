(function () {
  if (typeof window === "undefined" || window.__VERISHIELD_MOUNTED__) return;
  window.__VERISHIELD_MOUNTED__ = true;

  var script = document.currentScript;

  function sanitizeOrigin(raw, fallback) {
    try {
      var u = new URL(raw || fallback);
      if (u.protocol === "https:" || u.protocol === "http:") {
        return u.origin;
      }
    } catch {
      // Fallback to default origin if URL parsing fails
    }
    return fallback;
  }

  function sanitizeHexColor(raw, fallback) {
    if (typeof raw === "string" && /^#[0-9a-fA-F]{3,8}$/.test(raw.trim())) {
      return raw.trim();
    }
    return fallback;
  }

  var fallbackOrigin =
    script && script.src
      ? sanitizeOrigin(script.src, window.location.origin)
      : window.location.origin;
  var origin = sanitizeOrigin(
    script && script.getAttribute("data-origin"),
    fallbackOrigin
  );
  var policyId = (
    (script && script.getAttribute("data-policy")) ||
    ""
  ).slice(0, 128);
  var accent = sanitizeHexColor(
    script && script.getAttribute("data-accent"),
    "#6366f1"
  );
  var label = (
    (script && script.getAttribute("data-label")) ||
    "Verify with VeriShield"
  ).slice(0, 64);

  var embedUrl =
    origin.replace(/\/$/, "") +
    "/embed" +
    (policyId ? "?topic=" + encodeURIComponent(policyId) : "");

  var btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = label;
  btn.setAttribute("aria-label", label);
  btn.style.position = "fixed";
  btn.style.right = "20px";
  btn.style.bottom = "20px";
  btn.style.zIndex = "2147483000";
  btn.style.border = "none";
  btn.style.borderRadius = "9999px";
  btn.style.padding = "12px 20px";
  btn.style.fontFamily = "system-ui,-apple-system,sans-serif";
  btn.style.fontSize = "13px";
  btn.style.fontWeight = "700";
  btn.style.cursor = "pointer";
  btn.style.backgroundColor = accent;
  btn.style.color = "#ffffff";
  btn.style.boxShadow = "0 14px 32px rgba(20,25,46,0.32)";

  var overlay = document.createElement("div");
  overlay.style.cssText =
    "position:fixed;inset:0;z-index:2147483001;display:none;align-items:center;justify-content:center;background:rgba(15,23,42,0.58);backdrop-filter:blur(6px);padding:16px;";

  var frameWrap = document.createElement("div");
  frameWrap.style.cssText =
    "position:relative;width:100%;max-width:920px;height:86vh;max-height:780px;border-radius:24px;overflow:hidden;border:1px solid rgba(255,255,255,0.6);background:#ebf1ff;box-shadow:0 28px 80px rgba(15,23,42,0.4);";

  var closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.textContent = "✕";
  closeBtn.setAttribute("aria-label", "Close VeriShield verifier");
  closeBtn.style.cssText =
    "position:absolute;top:10px;right:12px;z-index:10;width:30px;height:30px;border-radius:9999px;border:1px solid rgba(20,25,46,0.16);background:#ffffff;color:#14192e;font-size:13px;cursor:pointer;";

  var iframe = document.createElement("iframe");
  iframe.title = "VeriShield Policy Verifier";
  iframe.setAttribute(
    "sandbox",
    "allow-scripts allow-same-origin allow-forms allow-popups"
  );
  iframe.setAttribute("referrerpolicy", "no-referrer");
  iframe.style.cssText = "width:100%;height:100%;border:0;background:#ebf1ff;";

  closeBtn.addEventListener("click", function () {
    overlay.style.display = "none";
  });
  overlay.addEventListener("click", function (ev) {
    if (ev.target === overlay) overlay.style.display = "none";
  });
  btn.addEventListener("click", function () {
    if (!iframe.src) iframe.src = embedUrl;
    overlay.style.display = "flex";
  });

  frameWrap.appendChild(closeBtn);
  frameWrap.appendChild(iframe);
  overlay.appendChild(frameWrap);
  document.body.appendChild(btn);
  document.body.appendChild(overlay);
})();
