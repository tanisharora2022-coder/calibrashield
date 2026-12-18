import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");

const HOST = "127.0.0.1";
const START_PORT = Number(process.env.PORT || 3000);
const NO_OPEN = process.argv.includes("--no-open");

function isPortAvailable(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => {
      server.close(() => resolve(true));
    });
    server.listen(port, HOST);
  });
}

async function findAvailablePort(startPort) {
  for (let port = startPort; port < startPort + 20; port += 1) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No open port found between ${startPort} and ${startPort + 19}.`);
}

function runCommandSyncLike(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: projectRoot,
      stdio: "inherit",
      shell: true,
    });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(" ")} exited with code ${code}`));
    });
    child.on("error", reject);
  });
}

async function waitForHealth(url, timeoutMs = 30_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) {
        const body = await res.json();
        if (body?.status === "ok") return true;
      }
    } catch {
      // Server still booting
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  return false;
}

function openInBrowser(url) {
  if (process.platform === "win32") {
    spawn("cmd", ["/c", "start", "", url], {
      detached: true,
      stdio: "ignore",
    }).unref();
  } else if (process.platform === "darwin") {
    spawn("open", [url], { detached: true, stdio: "ignore" }).unref();
  } else {
    spawn("xdg-open", [url], { detached: true, stdio: "ignore" }).unref();
  }
}

async function main() {
  console.log("==================================================");
  console.log("  CalibraShield — Local Test Server Launcher");
  console.log("==================================================");

  const buildIdPath = path.join(projectRoot, ".next", "BUILD_ID");
  if (!existsSync(buildIdPath)) {
    console.log("Production build not found (.next/BUILD_ID). Running npm run build...");
    await runCommandSyncLike("npm", ["run", "build"]);
  }

  const port = await findAvailablePort(START_PORT);
  const url = `http://${HOST}:${port}`;
  console.log(`Starting CalibraShield on ${url} ...`);

  const nextBin = path.join(projectRoot, "node_modules", "next", "dist", "bin", "next");
  const server = spawn(process.execPath, [nextBin, "start", "-H", HOST, "-p", String(port)], {
    cwd: projectRoot,
    stdio: "inherit",
  });

  const shutdown = () => {
    if (!server.killed) {
      server.kill("SIGTERM");
    }
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  const healthy = await waitForHealth(url);
  if (healthy) {
    console.log(`\n✓ CalibraShield is live and healthy at ${url}`);
    console.log("  Press Ctrl+C or close this window to stop the server.\n");
    if (!NO_OPEN) {
      openInBrowser(url);
    }
  } else {
    console.error(`\n✗ Timed out waiting for ${url}/api/health.`);
  }

  server.on("exit", (code) => {
    process.exit(code ?? 0);
  });
}

main().catch((err) => {
  console.error("Failed to launch CalibraShield:", err.message);
  process.exit(1);
});
