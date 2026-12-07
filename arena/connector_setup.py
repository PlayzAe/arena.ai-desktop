"""Guided installation, plugin deployment, and verification for all MCP presets."""

from __future__ import annotations

import io
import json
import os
import re
import shutil
import socket
import sys
import urllib.error
import urllib.request
import zipfile
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

_PKG_NAME_RE = re.compile(r"^[A-Za-z0-9@._/+:-]+$")
_GITHUB_API = "https://api.github.com/repos/{repo}/releases/latest"
_MAX_DOWNLOAD_BYTES = 64 * 1024 * 1024
_MAX_UNZIP_BYTES = 100 * 1024 * 1024
_UA = "Arena-Desktop/1.9.5"

_APP_INSTALL_LABELS = {
    "vscode": "Install VS Code extension & test",
    "ida": "Install IDA Pro plugin & test",
    "blender": "Install Blender add-on & test",
    "tripo": "Install Blender add-on & test",
    "freecad": "Install FreeCAD add-on & test",
    "ableton": "Install Ableton script & test",
    "ghidra": "Download Ghidra plugin & bridge",
    "x64dbg": "Install x64dbg plugin & test",
    "obsidian": "Install Obsidian REST plugin & test",
    "unity": "Install Unity package & test",
    "unreal": "Check Unreal Engine & test",
    "godot": "Check Godot 4 & pre-warm",
    "figma": "Check Figma MCP & test",
    "browsermcp": "Pre-warm & check Browser MCP",
    "chrome_devtools": "Pre-warm & check Chrome MCP",
    "obs": "Pre-warm & test OBS WebSocket",
    "minecraft": "Pre-warm & check Minecraft LAN",
    "telegram": "Pre-warm & setup Telegram MCP",
    "github": "Pull GitHub Docker image & check",
    "docker_mcp": "Pre-warm Docker MCP & check",
}


def setup_label_for_preset(preset: Dict[str, Any]) -> str:
    """Return a clear one-click setup button label for any connector preset."""
    pid = str(preset.get("id") or "").strip().lower()
    if pid in _APP_INSTALL_LABELS:
        return _APP_INSTALL_LABELS[pid]
    name = str(preset.get("name") or pid or "connector").strip()
    kind = str(preset.get("kind") or "")
    if kind == "remote" and str(preset.get("auth") or "") in ("open", "key") and not preset.get("needs"):
        return f"Test {name} connection"
    return f"Prepare & test {name}"


def _step(label: str, ok: bool, detail: str = "") -> Dict[str, Any]:
    return {"label": label, "ok": bool(ok), "detail": str(detail or "").strip()}


def _cflags() -> int:
    from arena import connectors
    return getattr(connectors.subprocess, "CREATE_NO_WINDOW", 0) if os.name == "nt" else 0


def _runtime_path(key: str) -> str:
    from arena import connectors
    rt = connectors.runtime_status().get(key) or {}
    path = rt.get("path") or (rt.get("found") if isinstance(rt.get("found"), str) else "")
    return str(path or "").strip()


def _ensure_runtime(key: str) -> Dict[str, Any]:
    from arena import connectors
    rt = connectors.runtime_status().get(key) or {}
    label = (connectors.RUNTIMES.get(key) or {}).get("label", key)
    if rt.get("found"):
        return _step(f"{label} runtime", True, _runtime_path(key) or "Ready")
    try:
        res = connectors.install_runtime(key)
    except Exception as exc:
        return _step(f"{label} runtime", False, str(exc))
    if res.get("already"):
        return _step(f"{label} runtime", True, "Ready")
    if res.get("open_url") or res.get("choose"):
        url = res.get("open_url") or res.get("url") or (connectors.RUNTIMES.get(key) or {}).get("url", "")
        return _step(f"{label} runtime", False, f"Install from {url}, then run setup again.")
    if res.get("method"):
        return _step(f"{label} runtime", False, f"Started {label} installer ({res['method']}). Finish it, then run setup again.")
    return _step(f"{label} runtime", False, f"Missing {label}.")


def _find_extra_cli(exe: str) -> str:
    found = shutil.which(exe)
    if found:
        return found
    if os.name != "nt":
        return ""
    local = Path(os.environ.get("LOCALAPPDATA") or (Path.home() / "AppData" / "Local"))
    prog = Path(os.environ.get("ProgramFiles") or r"C:\Program Files")
    candidates: List[Path] = []
    if exe == "git":
        candidates.extend([prog / "Git" / "cmd" / "git.exe", local / "Programs" / "Git" / "cmd" / "git.exe"])
        candidates.extend(sorted(local.glob("GitHubDesktop/app-*/resources/app/git/cmd/git.exe"), reverse=True))
    elif exe == "adb":
        candidates.append(local / "Android" / "Sdk" / "platform-tools" / "adb.exe")
    for p in candidates:
        if p.is_file():
            return str(p)
    return ""


def _ensure_extra_cli(exe: str, winget_id: str, label: str, url: str) -> Dict[str, Any]:
    found = _find_extra_cli(exe)
    if found:
        return _step(label, True, found)
    if os.name == "nt" and shutil.which("winget") and winget_id:
        try:
            from arena import components
            components._spawn_console(
                ["winget", "install", "-e", "--id", winget_id,
                 "--accept-source-agreements", "--accept-package-agreements"]
            )
            return _step(label, False, f"Opened winget installer for {label}. Finish it, then run setup again.")
        except Exception as exc:
            return _step(label, False, f"winget install failed: {exc}")
    return _step(label, False, f"Install {label} from {url}")


def _warm_package(runner: str, pkg: str) -> Dict[str, Any]:
    from arena import connectors, sandbox_sync
    pkg = str(pkg or "").strip()
    if not pkg or not _PKG_NAME_RE.match(pkg):
        return _step(f"Pre-warm {pkg or runner}", False, "Skipped invalid package name")
    try:
        if runner == "npx":
            npm = shutil.which("npm") or shutil.which("npm.cmd")
            if not npm:
                npx_p = _runtime_path("node")
                if npx_p:
                    cand = Path(npx_p).with_name("npm.cmd" if os.name == "nt" else "npm")
                    if cand.is_file():
                        npm = str(cand)
            if not npm:
                return _step(f"Cache {pkg}", False, "npm not found (Node.js required)")
            cmd = connectors.McpStdioClient._resolved_command([npm, "cache", "add", pkg])
            proc = connectors.subprocess.run(cmd, capture_output=True, text=True, timeout=60, creationflags=_cflags())
            if proc.returncode == 0:
                return _step(f"Cache npm package ({pkg})", True, "Ready for npx")
            combined = ((proc.stderr or "") + "\n" + (proc.stdout or "")).strip()
            if sandbox_sync.npm_broken_output(combined):
                return _step(f"Cache npm package ({pkg})", False, sandbox_sync.NPM_BROKEN)
            err_lines = [l.strip() for l in combined.splitlines() if l.strip() and "A complete log" not in l]
            return _step(f"Cache npm package ({pkg})", False, (err_lines[-1][:180] if err_lines else f"exit {proc.returncode}"))

        uv_bin = shutil.which("uv") or _runtime_path("uv")
        if uv_bin and Path(uv_bin).stem.lower() == "uvx":
            alt = Path(uv_bin).with_name("uv.exe" if os.name == "nt" else "uv")
            if alt.is_file():
                uv_bin = str(alt)
        if not uv_bin:
            return _step(f"Cache {pkg}", False, "uv not found")
        base_pkg = pkg[7:] if pkg.startswith("--from=") else pkg
        cmd = connectors.McpStdioClient._resolved_command([uv_bin, "tool", "install", base_pkg])
        proc = connectors.subprocess.run(cmd, capture_output=True, text=True, timeout=60, creationflags=_cflags())
        if proc.returncode == 0:
            return _step(f"Install uv tool ({base_pkg})", True, "Cached and ready for uvx")
        err = ((proc.stderr or "") or (proc.stdout or "")).strip().splitlines()[-1:] or [""]
        return _step(f"Install uv tool ({base_pkg})", False, err[0][:180] or f"exit {proc.returncode}")
    except Exception as exc:
        return _step(f"Prepare {pkg}", False, str(exc)[:180])


def _probe_http(url: str, label: str = "Endpoint check", timeout: float = 3.5) -> Dict[str, Any]:
    url = str(url or "").strip()
    if not url.startswith(("http://", "https://")):
        return _step(label, False, f"Invalid URL: {url}")
    req = urllib.request.Request(url, headers={"User-Agent": _UA, "Accept": "application/json, text/event-stream"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return _step(label, True, f"Reachable (HTTP {resp.status})")
    except urllib.error.HTTPError as exc:
        if 200 <= exc.code < 500:
            note = "OAuth/sign-in ready" if exc.code in (401, 403) else "listening"
            return _step(label, True, f"Reachable (HTTP {exc.code} — {note})")
        return _step(label, False, f"HTTP {exc.code} at {url}")
    except Exception as exc:
        return _step(label, False, f"Not reachable yet ({exc}) — start the target app/server before connecting.")


def _probe_tcp(host: str, port: int, label: str = "Local socket check", timeout: float = 1.5) -> Dict[str, Any]:
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return _step(label, True, f"Listening on {host}:{port}")
    except OSError:
        return _step(label, False, f"Port {port} not open yet (start the app first)")


def _download_bytes(url: str, timeout: float = 30.0) -> bytes:
    if not str(url or "").startswith("https://"):
        raise ValueError(f"Refused non-HTTPS download URL: {url}")
    req = urllib.request.Request(url, headers={"User-Agent": _UA})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        final_url = getattr(resp, "url", url) or url
        if not str(final_url).startswith("https://"):
            raise ValueError(f"Refused insecure redirect target: {final_url}")
        chunks: List[bytes] = []
        total = 0
        while True:
            chunk = resp.read(65536)
            if not chunk:
                break
            total += len(chunk)
            if total > _MAX_DOWNLOAD_BYTES:
                raise ValueError("Downloaded archive exceeds 64 MB safety limit.")
            chunks.append(chunk)
    return b"".join(chunks)


def _github_latest_release(repo: str) -> Dict[str, Any]:
    url = _GITHUB_API.format(repo=repo)
    req = urllib.request.Request(url, headers={"User-Agent": _UA, "Accept": "application/vnd.github+json"})
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8", errors="replace"))


def _safe_extract_zip(data: bytes, dest: Path, subdir_match: str = "", flatten: bool = False) -> List[Path]:
    dest_root = dest.resolve()
    dest_root.mkdir(parents=True, exist_ok=True)
    written: List[Path] = []
    total_unpacked = 0
    needle = subdir_match.strip("/").lower()
    with zipfile.ZipFile(io.BytesIO(data)) as zf:
        for info in zf.infolist():
            if info.is_dir():
                continue
            total_unpacked += int(getattr(info, "file_size", 0) or 0)
            if total_unpacked > _MAX_UNZIP_BYTES:
                raise ValueError("Archive exceeds 100 MB unpacked safety limit.")
            posix = info.filename.replace("\\", "/").lstrip("/")
            if not posix or ":" in posix or ".." in Path(posix).parts:
                raise ValueError(f"Unsafe zip archive entry rejected: {info.filename}")
            rel = posix
            if needle:
                low = posix.lower()
                idx = low.find(needle + "/")
                if idx == -1:
                    continue
                rel = posix[idx + len(needle) + 1:]
            if flatten:
                rel = Path(rel).name
            if not rel or ".." in Path(rel).parts:
                raise ValueError(f"Unsafe zip archive relative target: {rel}")
            target = (dest_root / rel).resolve()
            try:
                target.relative_to(dest_root)
            except ValueError as exc:
                raise ValueError(f"Zip Slip path traversal rejected: {info.filename}") from exc
            target.parent.mkdir(parents=True, exist_ok=True)
            with zf.open(info) as src, open(target, "wb") as dst:
                shutil.copyfileobj(src, dst)
            written.append(target)
    return written


def _blender_addons_dir(blender_exe: str) -> Tuple[Path, bool]:
    from arena import connectors
    if os.name == "nt":
        base = Path(os.environ.get("APPDATA") or (Path.home() / "AppData" / "Roaming")) / "Blender Foundation" / "Blender"
    elif sys.platform == "darwin":
        base = Path.home() / "Library" / "Application Support" / "Blender"
    else:
        base = Path.home() / ".config" / "blender"
    versions = sorted(
        [d for d in base.iterdir() if d.is_dir() and re.match(r"^\d+\.\d+$", d.name)],
        key=lambda d: tuple(int(p) for p in d.name.split(".")),
    ) if base.is_dir() else []
    if versions:
        return versions[-1] / "scripts" / "addons", True
    if blender_exe:
        try:
            proc = connectors.subprocess.run([blender_exe, "--version"], capture_output=True, text=True, timeout=8, creationflags=_cflags())
            m = re.search(r"Blender\s+(\d+\.\d+)", proc.stdout or "")
            if m:
                return base / m.group(1) / "scripts" / "addons", True
        except Exception:
            pass
    return Path.home() / "Downloads" / "BlenderMCP", False


def _freecad_mod_dir() -> Path:
    if os.name == "nt":
        return Path(os.environ.get("APPDATA") or (Path.home() / "AppData" / "Roaming")) / "FreeCAD" / "Mod" / "FreeCADMCP"
    if sys.platform == "darwin":
        return Path.home() / "Library" / "Application Support" / "FreeCAD" / "Mod" / "FreeCADMCP"
    return Path.home() / ".local" / "share" / "FreeCAD" / "Mod" / "FreeCADMCP"


def _ableton_remote_dir() -> Path:
    if sys.platform == "darwin":
        return Path.home() / "Music" / "Ableton" / "User Library" / "Remote Scripts" / "AbletonMCP"
    return Path.home() / "Documents" / "Ableton" / "User Library" / "Remote Scripts" / "AbletonMCP"


def _obsidian_vaults() -> List[Path]:
    if os.name == "nt":
        cfg_file = Path(os.environ.get("APPDATA") or (Path.home() / "AppData" / "Roaming")) / "obsidian" / "obsidian.json"
    elif sys.platform == "darwin":
        cfg_file = Path.home() / "Library" / "Application Support" / "obsidian" / "obsidian.json"
    else:
        cfg_file = Path.home() / ".config" / "obsidian" / "obsidian.json"
    if not cfg_file.is_file():
        return []
    try:
        data = json.loads(cfg_file.read_text(encoding="utf-8", errors="replace"))
        return [Path(v["path"]) for v in (data.get("vaults") or {}).values() if isinstance(v, dict) and v.get("path") and Path(v["path"]).is_dir()]
    except Exception:
        return []


def _result(steps: List[Dict[str, Any]], detail: str, usage: str, *, ok: Optional[bool] = None,
            installed: Optional[bool] = None, error: str = "") -> Dict[str, Any]:
    from arena import connectors, sandbox_sync
    repair_node = any(sandbox_sync.NPM_BROKEN in str(s.get("detail") or "") for s in steps)
    if repair_node:
        ok = False
        installed = False
        error = sandbox_sync.NPM_BROKEN
    if ok is None:
        ok = all(s.get("ok") for s in steps) if steps else True
    out: Dict[str, Any] = {
        "ok": bool(ok),
        "installed": bool(ok if installed is None else installed),
        "steps": steps,
        "detail": detail,
        "usage": usage,
        "runtimes": connectors.runtime_status(),
    }
    if repair_node:
        out["repair_node"] = True
    if not ok and error:
        out["error"] = error
    elif not ok and not error:
        failed = next((s for s in steps if not s.get("ok")), None)
        if failed:
            out["error"] = f"{failed['label']}: {failed['detail']}"
    return out


def _setup_vscode(values: Dict[str, Any]) -> Dict[str, Any]:
    from arena import connectors
    cli = connectors.detect_app("vscode") or shutil.which("code") or shutil.which("code.cmd") or shutil.which("code-insiders") or ""
    if cli and cli.lower().endswith("code.exe"):
        shim = Path(cli).parent / "bin" / "code.cmd"
        if shim.is_file():
            cli = str(shim)
    if not cli:
        return _result([_step("Find VS Code", False, "Not found")], "Visual Studio Code was not found on this PC.",
                       "Install VS Code first, then click Scan again.", ok=False,
                       error="Visual Studio Code was not found on this PC. Install VS Code first, then click Scan again.")
    cmd = connectors.McpStdioClient._resolved_command([cli, "--install-extension", "juehang.vscode-mcp-server"])
    proc = connectors.subprocess.run(cmd, capture_output=True, text=True, timeout=90, creationflags=_cflags())
    output = ((proc.stdout or "") + "\n" + (proc.stderr or "")).strip()
    if proc.returncode != 0:
        err = f"VS Code extension install failed: {output[:300] or f'exit {proc.returncode}'}"
        return _result([_step("Find VS Code", True, cli), _step("Install extension", False, err)], err,
                       "Try installing juehang.vscode-mcp-server inside VS Code Extensions.", ok=False, error=err)
    check = connectors.subprocess.run(
        connectors.McpStdioClient._resolved_command([cli, "--list-extensions"]),
        capture_output=True, text=True, timeout=30, creationflags=_cflags(),
    )
    installed_ok = "juehang.vscode-mcp-server" in (check.stdout or "").lower()
    url = str(values.get("url") or "http://127.0.0.1:3000/mcp")
    probe = _probe_http(url, "VS Code MCP server")
    steps = [
        _step("Find VS Code", True, cli),
        _step("Install juehang.vscode-mcp-server", installed_ok, "Verified in --list-extensions" if installed_ok else (output[:180] or "Completed")),
        probe,
    ]
    return _result(
        steps,
        "Installed and verified VS Code extension juehang.vscode-mcp-server." if installed_ok else (output[:240] or "Extension install completed."),
        "Open a folder in VS Code (so the extension listens on port 3000), click Add below, and ask in chat to use VS Code.",
        ok=True, installed=installed_ok,
    )


def _setup_blender(with_tripo: bool = False) -> Dict[str, Any]:
    from arena import connectors
    steps: List[Dict[str, Any]] = [_ensure_runtime("uv")]
    blender_exe = connectors.detect_app("blender")
    steps.append(_step("Detect Blender", bool(blender_exe), blender_exe or "Not found in standard/Steam folders"))
    addons_dir, is_blender_dir = _blender_addons_dir(blender_exe)
    try:
        addon_bytes = _download_bytes("https://raw.githubusercontent.com/ahujasid/blender-mcp/main/addon.py")
        addons_dir.mkdir(parents=True, exist_ok=True)
        dest = addons_dir / "blender_mcp_addon.py"
        dest.write_bytes(addon_bytes)
        steps.append(_step("Download BlenderMCP addon.py", True, str(dest)))
    except Exception as exc:
        steps.append(_step("Download BlenderMCP addon.py", False, str(exc)))
    if steps[0]["ok"]:
        steps.append(_warm_package("uvx", "blender-mcp"))
        if with_tripo:
            steps.append(_warm_package("uvx", "tripo-mcp"))
    ok = steps[0]["ok"] and any(s["label"].startswith("Download BlenderMCP") and s["ok"] for s in steps)
    where_note = "Edit -> Preferences -> Add-ons -> enable 'Interface: Blender MCP'" if is_blender_dir else "install the downloaded addon.py in Blender Preferences -> Add-ons"
    usage = f"In Blender: {where_note}, press N -> BlenderMCP -> 'Connect to MCP server', then click Add below and ask chat to use {'Tripo/Blender' if with_tripo else 'Blender'}."
    return _result(steps, "Blender MCP add-on downloaded and ready." if ok else "See setup steps for what still needs attention.", usage, ok=ok)


def _setup_freecad() -> Dict[str, Any]:
    steps: List[Dict[str, Any]] = [_ensure_runtime("uv")]
    dest = _freecad_mod_dir()
    try:
        zbytes = _download_bytes("https://github.com/neka-nat/freecad-mcp/archive/refs/heads/main.zip")
        written = _safe_extract_zip(zbytes, dest, subdir_match="addon/FreeCADMCP")
        if not written:
            written = _safe_extract_zip(zbytes, dest, subdir_match="FreeCADMCP")
        steps.append(_step("Install FreeCADMCP Mod", bool(written), f"{len(written)} files in {dest}"))
    except Exception as exc:
        steps.append(_step("Install FreeCADMCP Mod", False, str(exc)))
    if steps[0]["ok"]:
        steps.append(_warm_package("uvx", "freecad-mcp"))
    ok = steps[0]["ok"] and steps[1]["ok"]
    return _result(steps, f"FreeCADMCP installed to {dest}." if ok else "FreeCAD MCP setup incomplete.",
                   "Restart FreeCAD, select the MCP Addon workbench, click 'Start RPC Server', then click Add below.", ok=ok)


def _setup_ableton() -> Dict[str, Any]:
    steps: List[Dict[str, Any]] = [_ensure_runtime("uv")]
    dest = _ableton_remote_dir()
    try:
        zbytes = _download_bytes("https://github.com/ahujasid/ableton-mcp/archive/refs/heads/main.zip")
        written = _safe_extract_zip(zbytes, dest, subdir_match="AbletonMCP_Remote_Script")
        if not written:
            written = _safe_extract_zip(zbytes, dest, subdir_match="Ableton_Remote_Script")
        steps.append(_step("Install Ableton Remote Script", bool(written), f"{len(written)} files in {dest}"))
    except Exception as exc:
        steps.append(_step("Install Ableton Remote Script", False, str(exc)))
    if steps[0]["ok"]:
        steps.append(_warm_package("uvx", "ableton-mcp"))
    ok = steps[0]["ok"] and steps[1]["ok"]
    return _result(steps, f"AbletonMCP Remote Script installed to {dest}." if ok else "Ableton setup incomplete.",
                   "In Ableton Preferences -> Link, Tempo & MIDI -> Control Surface pick 'AbletonMCP' (Input/Output: None), then click Add below.", ok=ok)


def _setup_ghidra(values: Dict[str, Any]) -> Dict[str, Any]:
    from arena import connectors
    steps: List[Dict[str, Any]] = [_ensure_runtime("uv")]
    ghidra_exe = connectors.detect_app("ghidra")
    steps.append(_step("Detect Ghidra", bool(ghidra_exe), ghidra_exe or "Not found in usual folders"))
    dl_dir = Path.home() / "Downloads" / "GhidraMCP"
    dl_dir.mkdir(parents=True, exist_ok=True)
    plugin_note = ""
    try:
        rel = _github_latest_release("LaurieWired/GhidraMCP")
        assets = [a for a in (rel.get("assets") or []) if str(a.get("name") or "").lower().endswith(".zip")]
        if not assets:
            raise ValueError("No .zip asset found on LaurieWired/GhidraMCP latest release.")
        asset = assets[0]
        zbytes = _download_bytes(asset["browser_download_url"])
        out_zip = dl_dir / Path(asset["name"]).name
        out_zip.write_bytes(zbytes)
        plugin_note = str(out_zip)
        if ghidra_exe:
            ext_dir = Path(ghidra_exe).resolve().parent / "Extensions" / "Ghidra"
            if ext_dir.is_dir():
                try:
                    copied = ext_dir / out_zip.name
                    copied.write_bytes(zbytes)
                    plugin_note = f"{copied} (and {out_zip})"
                except OSError:
                    pass
        steps.append(_step(f"Download GhidraMCP {rel.get('tag_name', '')}".strip(), True, plugin_note))
    except Exception as exc:
        steps.append(_step("Download GhidraMCP release", False, str(exc)))
    if shutil.which("bridge-mcp-ghidra"):
        steps.append(_step("Python bridge (bridge-mcp-ghidra)", True, shutil.which("bridge-mcp-ghidra") or "Ready"))
    elif steps[0]["ok"]:
        steps.append(_warm_package("uvx", "git+https://github.com/LaurieWired/GhidraMCP"))
    probe = _probe_http(str(values.get("url") or "http://127.0.0.1:8080/"), "Ghidra HTTP server")
    steps.append(probe)
    ok = steps[0]["ok"] and any(s["label"].startswith("Download GhidraMCP") and s["ok"] for s in steps)
    return _result(
        steps,
        f"Downloaded GhidraMCP ({plugin_note})." if ok else "GhidraMCP setup incomplete.",
        "In Ghidra: File -> Install Extensions -> '+' -> select the downloaded zip, enable GhidraMCPPlugin (File -> Configure), then click Add below.",
        ok=ok,
    )


def _setup_x64dbg(values: Dict[str, Any]) -> Dict[str, Any]:
    from arena import connectors
    steps: List[Dict[str, Any]] = []
    dbg_exe = connectors.detect_app("x64dbg")
    steps.append(_step("Detect x64dbg", bool(dbg_exe), dbg_exe or "Not found in usual folders"))
    installed_files: List[Path] = []
    try:
        rel = _github_latest_release("SetsunaYukiOvO/x64dbg-mcp")
        assets = [a for a in (rel.get("assets") or []) if str(a.get("name") or "").lower().endswith(".zip")]
        if not assets:
            raise ValueError("No release .zip asset found on SetsunaYukiOvO/x64dbg-mcp.")
        zbytes = _download_bytes(assets[0]["browser_download_url"])
        base_dir = Path(dbg_exe).resolve().parent if dbg_exe else (Path.home() / "Downloads" / "x64dbg-mcp")
        if base_dir.name.lower() in ("x64", "x32") and base_dir.parent.is_dir():
            root_dir = base_dir.parent
        else:
            root_dir = base_dir
        dest_x64 = (root_dir / "x64" / "plugins") if dbg_exe else (Path.home() / "Downloads" / "x64dbg-mcp")
        try:
            installed_files = _safe_extract_zip(zbytes, dest_x64, flatten=False)
            cfg_dir = dest_x64 / "x64dbg-mcp"
            cfg_file = cfg_dir / "config.json"
            if dbg_exe and not cfg_file.exists():
                cfg_dir.mkdir(parents=True, exist_ok=True)
                cfg_file.write_text(json.dumps({"version": "1.0", "host": "127.0.0.1", "port": 3000}, indent=2), encoding="utf-8")
            steps.append(_step("Extract x64dbg-mcp plugin", bool(installed_files), f"{len(installed_files)} file(s) in {dest_x64}"))
        except PermissionError:
            fallback = Path.home() / "Downloads" / "x64dbg-mcp"
            installed_files = _safe_extract_zip(zbytes, fallback, flatten=False)
            steps.append(_step("Extract x64dbg-mcp plugin", bool(installed_files), f"Extracted to {fallback} (x64dbg folder needs Admin write)"))
    except Exception as exc:
        steps.append(_step("Download x64dbg-mcp release", False, str(exc)))
    probe = _probe_http(str(values.get("url") or "http://127.0.0.1:3000/mcp"), "x64dbg MCP HTTP server")
    steps.append(probe)
    ok = any(s["label"].startswith("Extract x64dbg-mcp") and s["ok"] for s in steps)
    return _result(steps, "x64dbg MCP plugin installed." if ok else "x64dbg MCP download incomplete.",
                   "Open x64dbg -> Plugins -> MCP Server -> Start MCP HTTP Server (port 3000), then click Add below.", ok=ok)


def _setup_obsidian() -> Dict[str, Any]:
    steps: List[Dict[str, Any]] = [_ensure_runtime("uv")]
    vaults = _obsidian_vaults()
    steps.append(_step("Detect Obsidian vaults", bool(vaults), f"{len(vaults)} vault(s) found" if vaults else "Open Obsidian once so a vault exists"))
    if vaults:
        try:
            rel = _github_latest_release("coddingtonbear/obsidian-local-rest-api")
            wanted = {"main.js", "manifest.json", "styles.css"}
            assets = {a["name"]: a["browser_download_url"] for a in (rel.get("assets") or []) if a.get("name") in wanted}
            if "main.js" not in assets or "manifest.json" not in assets:
                raise ValueError("Release missing main.js / manifest.json")
            fetched = {name: _download_bytes(url) for name, url in assets.items()}
            for vault in vaults:
                plug_dir = vault / ".obsidian" / "plugins" / "obsidian-local-rest-api"
                plug_dir.mkdir(parents=True, exist_ok=True)
                for fname, content in fetched.items():
                    (plug_dir / fname).write_bytes(content)
            steps.append(_step("Install Local REST API plugin", True, f"Installed into {len(vaults)} vault(s)"))
        except Exception as exc:
            steps.append(_step("Install Local REST API plugin", False, str(exc)))
    if steps[0]["ok"]:
        steps.append(_warm_package("uvx", "mcp-obsidian"))
    steps.append(_probe_tcp("127.0.0.1", 27124, "Obsidian Local REST API port (27124)"))
    ok = steps[0]["ok"]
    return _result(steps, "Obsidian MCP setup completed." if ok else "uv runtime is needed first.",
                   "In Obsidian Settings -> Community plugins enable 'Local REST API', copy its API key into Settings below, then click Add.", ok=ok)


def _setup_unity(workspace: Optional[Path], values: Dict[str, Any]) -> Dict[str, Any]:
    from arena import connectors
    git_pkg_url = "https://github.com/CoplayDev/unity-mcp.git?path=/MCPForUnity#main"
    steps: List[Dict[str, Any]] = [_step("Detect Unity", bool(connectors.detect_app("unity")), connectors.detect_app("unity") or "Optional if Unity Hub is custom")]
    manifest = (workspace / "Packages" / "manifest.json") if workspace else None
    if manifest and manifest.is_file():
        try:
            data = json.loads(manifest.read_text(encoding="utf-8"))
            deps = data.setdefault("dependencies", {})
            if "com.coplaydev.unity-mcp" not in deps:
                deps["com.coplaydev.unity-mcp"] = git_pkg_url
                manifest.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
                steps.append(_step("Add Unity MCP to Packages/manifest.json", True, str(manifest)))
            else:
                steps.append(_step("Unity MCP in Packages/manifest.json", True, "Already present"))
        except Exception as exc:
            steps.append(_step("Update Packages/manifest.json", False, str(exc)))
    else:
        steps.append(_step("Unity Package Git URL", True, git_pkg_url))
    steps.append(_probe_http(str(values.get("url") or "http://127.0.0.1:8080/mcp"), "Unity MCP server"))
    return _result(steps, "Unity MCP package prepared.",
                   f"In Unity Window -> Package Manager -> '+' -> Add package from git URL: {git_pkg_url}, then Start Server and click Add below.", ok=True)


def _setup_specialized_local(pid: str, preset: Dict[str, Any], workspace: Optional[Path], values: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    from arena import connectors
    if pid == "vscode":
        return _setup_vscode(values)
    if pid == "ida":
        steps = [_ensure_runtime("uv")]
        uvx = shutil.which("uvx") or _runtime_path("uv")
        if uvx and Path(uvx).stem.lower() == "uv":
            alt = Path(uvx).with_name("uvx.exe" if os.name == "nt" else "uvx")
            if alt.is_file():
                uvx = str(alt)
        if not uvx:
            return _result(steps, "uv / uvx is missing.", "Install uv first, then run setup again.", ok=False)
        proc = connectors.subprocess.run(
            connectors.McpStdioClient._resolved_command([uvx, "ida-pro-mcp", "--install"]),
            capture_output=True, text=True, timeout=90, creationflags=_cflags(),
        )
        out = ((proc.stdout or "") + "\n" + (proc.stderr or "")).strip()
        if proc.returncode != 0:
            err = f"IDA Pro MCP plugin install failed: {out[:300] or f'exit {proc.returncode}'}"
            steps.append(_step("Install ida-pro-mcp plugin", False, err))
            return _result(steps, err, "Ensure IDA Pro 8.3+ is installed and try again.", ok=False, error=err)
        steps.append(_step("Install ida-pro-mcp plugin", True, out.splitlines()[-1][:200] if out else "Installed"))
        return _result(steps, out.splitlines()[-1][:240] if out else "Installed ida-pro-mcp plugin for IDA Pro.",
                       "Open a binary in IDA Pro (Edit -> Plugins -> MCP), click Add below, and ask in chat to use IDA Pro.", ok=True)
    if pid in ("blender", "tripo"):
        return _setup_blender(with_tripo=(pid == "tripo"))
    if pid == "freecad":
        return _setup_freecad()
    if pid == "ableton":
        return _setup_ableton()
    if pid == "ghidra":
        return _setup_ghidra(values)
    if pid == "x64dbg":
        return _setup_x64dbg(values)
    if pid == "obsidian":
        return _setup_obsidian()
    if pid == "unity":
        return _setup_unity(workspace, values)
    if pid == "unreal":
        ue = connectors.detect_app("unreal")
        probe = _probe_http(str(values.get("url") or "http://127.0.0.1:8000/mcp"), "Unreal Engine MCP server")
        return _result([_step("Detect Unreal Engine", bool(ue), ue or "Not found in default folders"), probe],
                       f"Unreal Engine {'found' if ue else 'check finished'}.",
                       "Enable Unreal Engine 5.8+ Model Context Protocol plugin (or ChiR24/Unreal_mcp), start the server on port 8000, and click Add.", ok=True)
    if pid == "figma":
        fg = connectors.detect_app("figma")
        probe = _probe_http(str(values.get("url") or "http://127.0.0.1:3845/mcp"), "Figma Desktop MCP server")
        return _result([_step("Detect Figma Desktop", bool(fg), fg or "Not found in default folders"), probe],
                       "Figma Desktop checked.",
                       "Open Figma Desktop -> Preferences -> Enable Dev Mode MCP Server (port 3845), then click Add below.", ok=True)
    if pid == "telegram":
        rt = _ensure_runtime("node")
        steps = [rt, _step("Detect Telegram", bool(connectors.detect_app("telegram")), connectors.detect_app("telegram") or "Optional for bot/MTProto session")]
        if rt["ok"]:
            steps.append(_warm_package("npx", "@chaindead/telegram-mcp"))
        return _result(steps, "Telegram MCP prepared." if rt["ok"] else "Node.js is required first.",
                       "Get an API ID & hash at https://my.telegram.org, enter them below, run its one-time phone login when first connecting, and ask chat when needed.", ok=rt["ok"])
    if pid == "github":
        rt = _ensure_runtime("docker")
        steps = [rt]
        if rt["ok"]:
            try:
                info = connectors.subprocess.run(["docker", "info"], capture_output=True, text=True, timeout=15, creationflags=_cflags())
                steps.append(_step("Docker daemon", info.returncode == 0, "Running" if info.returncode == 0 else "Start Docker Desktop"))
                if info.returncode == 0:
                    pull = connectors.subprocess.run(["docker", "pull", "ghcr.io/github/github-mcp-server"], capture_output=True, text=True, timeout=120, creationflags=_cflags())
                    steps.append(_step("Pull ghcr.io/github/github-mcp-server", pull.returncode == 0, "Ready" if pull.returncode == 0 else (pull.stderr or "")[:160]))
            except Exception as exc:
                steps.append(_step("Docker check", False, str(exc)[:160]))
        return _result(steps, "GitHub MCP container checked." if rt["ok"] else "Docker Desktop is required first.",
                       "Set GITHUB_PERSONAL_ACCESS_TOKEN (or enter a token below), ensure Docker Desktop is running, and click Add.", ok=rt["ok"])
    return None


def _safe_preset_config(preset: Dict[str, Any], values: Dict[str, Any]) -> Dict[str, Any]:
    merged = dict(values or {})
    for field in preset.get("Fields") or []:
        key = field.get("key")
        if key and key not in merged:
            merged[key] = field.get("default") or ("demo" if key == "client_id" else "")
    try:
        return preset["config"](merged)
    except Exception:
        return {}


def setup_preset_helper(preset_id: str, workspace: Optional[Path] = None, values: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """Install/prepare runtimes, plugins, or caches for any official connector preset."""
    from arena import connectors

    pid = str(preset_id or "").strip().lower()
    ws = workspace or Path(".")
    vals = dict(values or {})
    preset = next((p for p in connectors.official_presets(ws) if str(p.get("id") or "").lower() == pid), None)
    if preset is None:
        raise ValueError(f"Unknown connector '{pid}'.")

    specialized = _setup_specialized_local(pid, preset, workspace, vals)
    if specialized is not None:
        return specialized

    steps: List[Dict[str, Any]] = []
    needs = connectors.preset_needs(preset)
    for rt_key in needs:
        steps.append(_ensure_runtime(rt_key))

    if pid == "git":
        steps.append(_ensure_extra_cli("git", "Git.Git", "Git CLI", "https://git-scm.com/downloads"))
    elif pid == "mobile":
        steps.append(_ensure_extra_cli("adb", "Google.PlatformTools", "Android Platform Tools (adb)", "https://developer.android.com/tools/releases/platform-tools"))
    elif pid == "kubernetes":
        steps.append(_ensure_extra_cli("kubectl", "Kubernetes.kubectl", "kubectl CLI", "https://kubernetes.io/docs/tasks/tools/"))

    if pid in connectors.APP_LOCATIONS:
        app_path = connectors.detect_app(pid)
        steps.append(_step(f"Detect {preset['name']}", bool(app_path), app_path or "Not found in default folders"))

    cfg = _safe_preset_config(preset, vals)
    cmd = str(cfg.get("command") or "").strip().lower()
    args = [str(a) for a in (cfg.get("args") or []) if str(a).strip()]
    probe_url = str(cfg.get("url") or "").strip()

    if cmd in ("npx", "npx.cmd"):
        pkg = next((a for a in args if a not in ("-y", "--yes") and not a.startswith("-")), "")
        if pkg and all(s.get("ok") for s in steps if "runtime" in s.get("label", "")):
            steps.append(_warm_package("npx", pkg))
        if pkg == "mcp-remote":
            remote_url = next((a for a in args if a.startswith(("http://", "https://"))), "")
            if remote_url:
                probe_url = remote_url
    elif cmd in ("uvx", "uvx.exe"):
        pkg = next((a for a in args if not a.startswith("-")), "")
        if pkg and all(s.get("ok") for s in steps if "runtime" in s.get("label", "")):
            steps.append(_warm_package("uvx", pkg))

    if pid == "obs":
        steps.append(_probe_tcp("127.0.0.1", 4455, "OBS WebSocket port (4455)"))
    elif pid == "minecraft":
        steps.append(_probe_tcp("127.0.0.1", 25565, "Minecraft LAN port (25565)"))
    elif pid == "docker_mcp" and all(s.get("ok") for s in steps if "Docker" in s.get("label", "")):
        try:
            d = connectors.subprocess.run(["docker", "info"], capture_output=True, text=True, timeout=12, creationflags=_cflags())
            steps.append(_step("Docker daemon", d.returncode == 0, "Running" if d.returncode == 0 else "Start Docker Desktop"))
        except Exception as exc:
            steps.append(_step("Docker daemon", False, str(exc)[:160]))
    elif probe_url:
        steps.append(_probe_http(probe_url, f"{preset['name']} endpoint"))

    missing_runtimes = [s for s in steps if "runtime" in s.get("label", "") and not s.get("ok")]
    ok = not missing_runtimes
    extra_hint = ""
    if pid == "browsermcp":
        extra_hint = " Also install the Browser MCP extension in Chrome/Brave (https://browsermcp.io)."
    elif preset.get("Fields"):
        extra_hint = " Fill any settings/keys below if needed, then click Add."
    else:
        extra_hint = " Click Add below to enable it."
    return _result(
        steps,
        f"{preset['name']} is ready for setup.{extra_hint}" if ok else f"Finish installing missing requirements for {preset['name']} first.",
        f"{preset.get('requirements') or 'No extra setup required.'} Once added, mention {preset['name']} in chat whenever you want the model to use it.",
        ok=ok,
    )
