(function () {
  if (typeof window === "undefined" || window.__CALIBRASHIELD_MOUNTED__) return;
  window.__CALIBRASHIELD_MOUNTED__ = true;

  var script = document.currentScript;
  var origin =
    (script && script.getAttribute("data-origin")) ||
    (script && script.src ? new URL(script.src).origin : window.location.origin);
  var policyId = (script && script.getAttribute("data-policy")) || "";
  var accent = (script && script.getAttribute("data-accent")) || "#d4ff00";
  var label =
    (script && script.getAttribute("data-label")) || "Verify with CalibraShield";

  var embedUrl =
    origin.replace(/\/$/, "") +
    "/embed" +
    (policyId ? "?topic=" + encodeURIComponent(policyId) : "");

  var btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = label;
  btn.setAttribute("aria-label", label);
  btn.style.cssText =
    "position:fixed;right:20px;bottom:20px;z-index:2147483000;border:none;border-radius:9999px;padding:12px 20px;font-family:system-ui,-apple-system,sans-serif;font-size:13px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;cursor:pointer;background:" +
    accent +
    ";color:#0c0c10;box-shadow:0 14px 32px rgba(0,0,0,0.45);transition:transform 0.18s ease;";

  var overlay = document.createElement("div");
  overlay.style.cssText =
    "position:fixed;inset:0;z-index:2147483001;display:none;align-items:center;justify-content:center;background:rgba(8,8,12,0.72);backdrop-filter:blur(6px);padding:16px;";

  var frameWrap = document.createElement("div");
  frameWrap.style.cssText =
    "position:relative;width:100%;max-width:920px;height:86vh;max-height:780px;border-radius:20px;overflow:hidden;border:1px solid rgba(255,255,255,0.14);background:#0c0c10;box-shadow:0 28px 80px rgba(0,0,0,0.75);";

  var closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.textContent = "✕";
  closeBtn.setAttribute("aria-label", "Close CalibraShield verifier");
  closeBtn.style.cssText =
    "position:absolute;top:10px;right:12px;z-index:10;width:30px;height:30px;border-radius:9999px;border:1px solid rgba(255,255,255,0.2);background:#181824;color:#ffffff;font-size:13px;cursor:pointer;";

  var iframe = document.createElement("iframe");
  iframe.title = "CalibraShield Policy Verifier";
  iframe.style.cssText = "width:100%;height:100%;border:0;background:#0c0c10;";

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
