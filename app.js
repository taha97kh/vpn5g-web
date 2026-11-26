"use strict";

// VPN 5G web (PWA) — same endpoints the Android app uses
// (Vpn5gConstants.kt in taha97kh/vpn5g-android).
const LIVE_JSON_URL = "https://taha97kh-vpn5g-app.static.hf.space/live_configs.json";
const SUB_URL = "https://taha97kh-vpn5g-app.static.hf.space/sub.txt";
const SINGBOX_URL = "https://taha97kh.github.io/vpn5g-web/singbox.json";
const SUB_NAME = "VPN 5G";

const $ = (id) => document.getElementById(id);

// ---------- toast ----------
let toastTimer = null;
function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2500);
}

// ---------- clipboard ----------
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    // Fallback for older browsers / non-secure contexts.
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (err) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
}

// ---------- subscription copy ----------
$("copySubBtn").addEventListener("click", async () => {
  const ok = await copyText(SUB_URL);
  const feedback = $("copyFeedback");
  if (ok) {
    feedback.textContent = "✅ لینک اشتراک کپی شد. حالا در Streisand یا V2Box واردش کن.";
    showToast("لینک اشتراک کپی شد ✅");
  } else {
    feedback.textContent = "کپی خودکار نشد؛ روی لینک نگه دار و دستی کپی کن.";
  }
});

// ---------- one-tap connect (deep links into free iOS clients) ----------
// Scheme formats verified from Marzban's official URL-scheme documentation
// (sm1ky/marzban-docs, tutorials/url-scheme.mdx) and Hiddify's on-device
// tutorials for Streisand / sing-box. The client app does the tunneling;
// VPN 5G provides the servers via the subscription.
const DEEP_LINKS = {
  connectStreisand: "streisand://import/" + SUB_URL + "#" + encodeURIComponent(SUB_NAME),
  connectV2box: "v2box://install-sub?url=" + encodeURIComponent(SUB_URL) +
    "&name=" + encodeURIComponent(SUB_NAME),
  connectSingbox: "sing-box://import-remote-profile?url=" + encodeURIComponent(SINGBOX_URL) +
    "#" + encodeURIComponent(SUB_NAME),
};

let fallbackTimer = null;
function armFallback() {
  clearTimeout(fallbackTimer);
  fallbackTimer = setTimeout(() => {
    // Still on this page after the tap: the app probably is not installed.
    if (!document.hidden) $("connectFallback").hidden = false;
  }, 2500);
}
document.addEventListener("visibilitychange", () => {
  // The client app opened (page went to background): no fallback needed.
  if (document.hidden) clearTimeout(fallbackTimer);
});

for (const [id, href] of Object.entries(DEEP_LINKS)) {
  const el = $(id);
  el.href = href;
  el.addEventListener("click", armFallback);
}

// ---------- live server list (countries only — configs stay hidden) ----------
function escapeHtml(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function loadServers() {
  const status = $("serversStatus");
  const list = $("serversList");
  status.textContent = "در حال بارگذاری…";
  try {
    const res = await fetch(LIVE_JSON_URL, { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) throw new Error("empty");

    // Group by country only. Server names, addresses and config URIs are
    // never rendered — they reach the user through the subscription import.
    const counts = new Map();
    for (const item of data) {
      const country = item.country || "🌐 بین‌الملل";
      counts.set(country, (counts.get(country) || 0) + 1);
    }

    let html = "";
    for (const [country, count] of counts) {
      html += '<div class="server-row">' +
        '<div class="server-info"><div class="server-name">' +
        escapeHtml(country) + " — VPN 5G</div></div>" +
        '<span class="proto-chip">' + count + " سرور</span>" +
        "</div>";
    }
    list.innerHTML = html;
    status.textContent = "✅ " + counts.size + " کشور فعال است.";
  } catch (e) {
    status.textContent = "❌ لیست سرورها بارگذاری نشد. اینترنت را چک کن و «به‌روزرسانی» را بزن.";
    list.innerHTML = "";
  }
}

$("refreshBtn").addEventListener("click", loadServers);
loadServers();

// ---------- install helper (detect platform, show exact steps) ----------
(function installHelper() {
  const ua = navigator.userAgent || "";
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;
  const isIOS = /iPhone|iPad|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/.test(ua);

  if (isStandalone) {
    $("installedMsg").hidden = false;
    $("iosInstallSteps").hidden = true;
    $("androidInstallSteps").hidden = true;
  } else if (isIOS) {
    $("androidInstallSteps").hidden = true;
  } else if (isAndroid) {
    $("iosInstallSteps").hidden = true;
  }
  // Desktop: show both sets of steps.
})();

// ---------- install prompt (Android Chrome) ----------
let deferredPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  $("installBtn").hidden = false;
});

$("installBtn").addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  $("installBtn").hidden = true;
});

window.addEventListener("appinstalled", () => {
  $("installBtn").hidden = true;
  $("installedMsg").hidden = false;
  $("iosInstallSteps").hidden = true;
  $("androidInstallSteps").hidden = true;
  showToast("برنامه نصب شد ✅");
});

// ---------- service worker ----------
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {
      // Offline shell is a bonus; the page works without it.
    });
  });
}
