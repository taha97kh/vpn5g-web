"use strict";

// VPN 5G web (PWA) — same endpoints the Android app uses
// (Vpn5gConstants.kt in taha97kh/vpn5g-android).
const LIVE_JSON_URL = "https://taha97kh-vpn5g-app.static.hf.space/live_configs.json";
const SUB_URL = "https://taha97kh-vpn5g-app.static.hf.space/sub.txt";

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

// ---------- live server list ----------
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

    // Group by country label (kept as published, flag included).
    const groups = new Map();
    for (const item of data) {
      const country = item.country || "🌐 بین‌الملل";
      if (!groups.has(country)) groups.set(country, []);
      groups.get(country).push(item);
    }

    let html = "";
    for (const [country, servers] of groups) {
      html += '<div class="country-group"><div class="country-title">' +
        escapeHtml(country) + " (" + servers.length + ")</div>";
      for (const s of servers) {
        const name = s.name || s.host || "سرور";
        const proto = (s.protocol || "").toUpperCase();
        html += '<div class="server-row">' +
          '<div class="server-info"><div class="server-name">' + escapeHtml(name) + "</div>" +
          (proto ? '<span class="proto-chip">' + escapeHtml(proto) + "</span>" : "") +
          "</div>" +
          '<button type="button" class="copy-config-btn" data-uri="' + escapeHtml(s.uri || "") + '">کپی کانفیگ</button>' +
          "</div>";
      }
      html += "</div>";
    }
    list.innerHTML = html;
    status.textContent = "✅ " + data.length + " سرور زنده بارگذاری شد.";

    list.querySelectorAll(".copy-config-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const uri = btn.getAttribute("data-uri");
        if (!uri) { showToast("کانفیگ این سرور موجود نیست"); return; }
        const ok = await copyText(uri);
        showToast(ok ? "کانفیگ کپی شد ✅ در برنامه واردش کن" : "کپی نشد؛ دوباره تلاش کن");
      });
    });
  } catch (e) {
    status.textContent = "❌ لیست سرورها بارگذاری نشد. اینترنت را چک کن و «به‌روزرسانی» را بزن.";
    list.innerHTML = "";
  }
}

$("refreshBtn").addEventListener("click", loadServers);
loadServers();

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
