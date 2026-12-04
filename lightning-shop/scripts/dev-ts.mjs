import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = process.env.PORT || "3000";

function tailscaleCandidates() {
  const names = ["tailscale"];
  if (process.platform === "win32") {
    names.unshift(
      "C:\\Program Files\\Tailscale\\tailscale.exe",
      "C:\\Program Files (x86)\\Tailscale\\tailscale.exe",
    );
  } else {
    names.unshift("/usr/bin/tailscale", "/usr/local/bin/tailscale", "/opt/homebrew/bin/tailscale");
  }
  return names;
}

function canRun(bin) {
  if (bin.includes(path.sep) && !existsSync(bin)) return false;
  try {
    execFileSync(bin, ["version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function installTailscale() {
  console.log("找不到 Tailscale，改用套件管理器安裝。");
  if (process.platform === "win32") {
    const result = spawnSync(
      "winget",
      ["install", "--id", "Tailscale.Tailscale", "-e", "--accept-package-agreements", "--accept-source-agreements"],
      { stdio: "inherit" },
    );
    if (result.status !== 0) {
      throw new Error("winget 無法安裝 Tailscale。請到 https://tailscale.com/download 安裝後再執行 npm run dev:ts。");
    }
    return;
  }
  if (process.platform === "darwin") {
    const result = spawnSync("brew", ["install", "--cask", "tailscale"], { stdio: "inherit" });
    if (result.status !== 0) throw new Error("brew 無法安裝 Tailscale。");
    return;
  }
  throw new Error("這個系統沒有自動安裝 Tailscale。請先安裝後再執行 npm run dev:ts。");
}

function findTailscale() {
  const found = tailscaleCandidates().find(canRun);
  if (found) return found;
  installTailscale();
  const installed = tailscaleCandidates().find(canRun);
  if (!installed) throw new Error("Tailscale 已嘗試安裝，但終端機仍找不到執行檔。");
  return installed;
}

function tailscale(bin, args) {
  return execFileSync(bin, args, { encoding: "utf8" }).trim();
}

function ensureOnline(bin) {
  let state = "";
  try {
    const status = JSON.parse(tailscale(bin, ["status", "--json"]));
    state = status.BackendState ?? "";
  } catch {
    state = "";
  }
  if (state === "Running") return;
  console.log("Tailscale 尚未登入。接下來會印出授權網址，完成後此腳本會繼續啟動開發伺服器。");
  const up = spawnSync(bin, ["up"], { stdio: "inherit" });
  if (up.status !== 0) throw new Error("tailscale up 沒有完成。");
}

function tailscaleIPv4(bin) {
  const ip = tailscale(bin, ["ip", "-4"]).split(/\s+/).find((value) => value.startsWith("100."));
  if (!ip) throw new Error("Tailscale 已安裝，但還沒有 100.x 位址。");
  return ip;
}

const bin = findTailscale();
console.log(tailscale(bin, ["version"]).split(/\r?\n/)[0]);
ensureOnline(bin);
const ip = tailscaleIPv4(bin);

console.log(`http://localhost:${port}`);
console.log(`http://${ip}:${port}`);

const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");
const child = spawn(process.execPath, [nextBin, "dev", "--hostname", "0.0.0.0", "--port", port], {
  cwd: root,
  stdio: "inherit",
  env: process.env,
});

function stop() {
  if (!child.killed) child.kill();
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);
child.on("exit", (code, signal) => {
  if (signal) process.exit(1);
  process.exit(code ?? 0);
});
