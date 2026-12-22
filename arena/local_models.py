"""Local offline AI model discovery, zero-Ollama Hugging Face GGUF runner,
and Ollama lifecycle helpers.

Designed so ANY user (Arts, Law, Business, or CS students — no terminal or
Ollama install required) can:
  1. Download a curated small Hugging Face `.gguf` model in one click, OR
     point to any `.gguf` file already on their computer;
  2. Have Arena Desktop automatically fetch the official lightweight
     `llama-server` CPU binary from `ggml-org/llama.cpp` if not installed;
  3. Run the model locally at http://127.0.0.1:11435/v1 with zero internet,
     zero Ollama, and zero API key.

Also auto-discovers existing Ollama installs & disk manifests (~/.ollama) when
present.
"""

from __future__ import annotations

import concurrent.futures
import json
import os
import platform
import re
import shutil
import subprocess
import tarfile
import threading
import time
import urllib.error
import urllib.request
import zipfile
from pathlib import Path
from typing import Any, Dict, List, Optional

from arena import hardware as _hardware
from arena import providers
from arena.config import CONFIG_DIR, ensure_config_dir

OLLAMA_BASE = "http://127.0.0.1:11434"
OLLAMA_V1 = f"{OLLAMA_BASE}/v1"

LLAMA_PORT = 11435
LLAMA_BASE = f"http://127.0.0.1:{LLAMA_PORT}"
LLAMA_V1 = f"{LLAMA_BASE}/v1"

MODELS_DIR = CONFIG_DIR / "models"
RUNTIME_DIR = CONFIG_DIR / "runtime" / "llama"

# Comprehensive, live-verified Hugging Face GGUF catalog spanning every hardware tier
# from 4 GB RAM budget student laptops (no GPU) up to 24 GB VRAM workstations.
HF_CATALOG: List[Dict[str, Any]] = [
    {
        "id": "smollm2-360m-q4",
        "name": "SmolLM2 360M (Instant Ultra-Tiny)",
        "filename": "SmolLM2-360M-Instruct-Q4_K_M.gguf",
        "size_mb": 258,
        "ram_gb": 2,
        "category": "Everyday & Quick Notes",
        "audience": "Runs on literally any laptop (2 GB+ RAM) — tiny 258 MB download for instant offline answers",
        "url": "https://huggingface.co/bartowski/SmolLM2-360M-Instruct-GGUF/resolve/main/SmolLM2-360M-Instruct-Q4_K_M.gguf",
    },
    {
        "id": "qwen2.5-0.5b-q4",
        "name": "Qwen 2.5 0.5B (Tiny Study Helper)",
        "filename": "qwen2.5-0.5b-instruct-q4_k_m.gguf",
        "size_mb": 469,
        "ram_gb": 4,
        "category": "Everyday & Study",
        "audience": "Ultra-low data download (469 MB) for quick summaries, definitions, and drafting offline",
        "url": "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf",
    },
    {
        "id": "llama-3.2-1b-q4",
        "name": "Llama 3.2 1B (Budget Student Laptop)",
        "filename": "Llama-3.2-1B-Instruct-Q4_K_M.gguf",
        "size_mb": 770,
        "ram_gb": 4,
        "category": "Arts · Law · Business",
        "audience": "Fast offline writing for essays, Law/Arts notes, emails & WhatsApp business copy (4 GB+ RAM)",
        "url": "https://huggingface.co/bartowski/Llama-3.2-1B-Instruct-GGUF/resolve/main/Llama-3.2-1B-Instruct-Q4_K_M.gguf",
    },
    {
        "id": "qwen2.5-1.5b-q4",
        "name": "Qwen 2.5 1.5B (All-Rounder)",
        "filename": "qwen2.5-1.5b-instruct-q4_k_m.gguf",
        "size_mb": 1066,
        "ram_gb": 4,
        "category": "All Departments",
        "audience": "Best compact all-rounder for study help, business plans, and light coding offline",
        "url": "https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf",
    },
    {
        "id": "qwen2.5-3b-q4",
        "name": "Qwen 2.5 3B (Smart Writing & Code)",
        "filename": "qwen2.5-3b-instruct-q4_k_m.gguf",
        "size_mb": 2007,
        "ram_gb": 8,
        "category": "Writing & Coding",
        "audience": "Stronger reasoning for longer university essays, reports, and coding (8 GB+ RAM / 4 GB GPU)",
        "url": "https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/main/qwen2.5-3b-instruct-q4_k_m.gguf",
    },
    {
        "id": "phi-3.5-mini-q4",
        "name": "Phi-3.5 Mini 3.8B (STEM & Reasoning)",
        "filename": "Phi-3.5-mini-instruct-Q4_K_M.gguf",
        "size_mb": 2282,
        "ram_gb": 8,
        "category": "STEM & Reasoning",
        "audience": "Microsoft's compact reasoning model for math, science, logic, and structured summaries",
        "url": "https://huggingface.co/bartowski/Phi-3.5-mini-instruct-GGUF/resolve/main/Phi-3.5-mini-instruct-Q4_K_M.gguf",
    },
    {
        "id": "qwen2.5-7b-q4",
        "name": "Qwen 2.5 7B (Pro General AI)",
        "filename": "Qwen2.5-7B-Instruct-Q4_K_M.gguf",
        "size_mb": 4466,
        "ram_gb": 12,
        "category": "Pro Writing & Analysis",
        "audience": "High-quality essays, research synthesis, and multi-language writing (12 GB+ RAM or 6 GB+ GPU)",
        "url": "https://huggingface.co/bartowski/Qwen2.5-7B-Instruct-GGUF/resolve/main/Qwen2.5-7B-Instruct-Q4_K_M.gguf",
    },
    {
        "id": "qwen2.5-coder-7b-q4",
        "name": "Qwen 2.5 Coder 7B (Developer)",
        "filename": "qwen2.5-coder-7b-instruct-q4_k_m.gguf",
        "size_mb": 4466,
        "ram_gb": 12,
        "category": "Software & Freelancing",
        "audience": "Specialized offline coding assistant for Python, JS, HTML/CSS, and debugging",
        "url": "https://huggingface.co/Qwen/Qwen2.5-Coder-7B-Instruct-GGUF/resolve/main/qwen2.5-coder-7b-instruct-q4_k_m.gguf",
    },
    {
        "id": "llama-3.1-8b-q4",
        "name": "Llama 3.1 8B (Flagship Local)",
        "filename": "Meta-Llama-3.1-8B-Instruct-Q4_K_M.gguf",
        "size_mb": 4693,
        "ram_gb": 12,
        "category": "Flagship Local",
        "audience": "Meta's flagship 8B model for rich writing, brainstorming, and analysis (16 GB RAM or 8 GB GPU)",
        "url": "https://huggingface.co/bartowski/Meta-Llama-3.1-8B-Instruct-GGUF/resolve/main/Meta-Llama-3.1-8B-Instruct-Q4_K_M.gguf",
    },
    {
        "id": "qwen2.5-14b-q4",
        "name": "Qwen 2.5 14B (Workstation)",
        "filename": "Qwen2.5-14B-Instruct-Q4_K_M.gguf",
        "size_mb": 8572,
        "ram_gb": 16,
        "category": "Workstation",
        "audience": "Near-cloud quality for heavy research & coding (12 GB+ VRAM GPU or 24 GB+ RAM recommended)",
        "url": "https://huggingface.co/bartowski/Qwen2.5-14B-Instruct-GGUF/resolve/main/Qwen2.5-14B-Instruct-Q4_K_M.gguf",
    },
]

_job_lock = threading.Lock()
_job_state: Dict[str, Any] = {
    "active": False,
    "kind": "",
    "label": "",
    "phase": "idle",
    "done_bytes": 0,
    "total_bytes": 0,
    "pct": 0,
    "error": None,
    "result": None,
}

_llama_lock = threading.Lock()
_llama_proc: Optional[subprocess.Popen] = None
_llama_active_model: str = ""
_llama_active_path: str = ""


def job_status() -> Dict[str, Any]:
    with _job_lock:
        return dict(_job_state)


def _set_job(**kwargs: Any) -> None:
    with _job_lock:
        _job_state.update(kwargs)


# ---------- Standalone llama-server runtime (Zero-Ollama GGUF) ----------

def find_llama_server() -> Optional[str]:
    """Return path to standalone llama-server binary (bundled runtime or PATH)."""
    exe = "llama-server.exe" if platform.system() == "Windows" else "llama-server"
    cands = [RUNTIME_DIR / exe]
    if RUNTIME_DIR.exists():
        cands.extend(sorted(RUNTIME_DIR.rglob(exe)))
    for cand in cands:
        if cand.is_file():
            return str(cand)
    found = shutil.which("llama-server")
    return found


def _port_open(port: int, timeout: float = 0.15) -> bool:
    import socket as _sock
    try:
        with _sock.create_connection(("127.0.0.1", port), timeout=timeout):
            return True
    except OSError:
        return False


def probe_llama_server(timeout: float = 1.2) -> bool:
    """Return True if our local llama-server HTTP endpoint is healthy."""
    if not _port_open(LLAMA_PORT, timeout=0.15):
        return False
    for path in ("/health", "/v1/models"):
        try:
            with urllib.request.urlopen(f"{LLAMA_BASE}{path}", timeout=timeout) as resp:
                if resp.status == 200:
                    return True
        except Exception:
            continue
    return False


def _pick_llama_asset(assets: List[Dict[str, Any]], gpu: bool = False) -> Optional[Dict[str, Any]]:
    """The llama.cpp build for this computer. With a graphics card that is the Vulkan build, which works on
    NVIDIA, AMD and Intel and falls back to the processor. The Mac build always uses the graphics chip."""
    sys_name = platform.system().lower()
    if gpu and platform.machine().lower() in ("amd64", "x86_64"):
        want = {"windows": "win-vulkan-x64.zip", "linux": "ubuntu-vulkan-x64.tar.gz"}.get(sys_name)
        hit = next((a for a in assets if want and str(a.get("name") or "").lower().startswith("llama-")
                    and str(a.get("name") or "").lower().endswith(want)), None)
        if hit:
            return hit
    machine = platform.machine().lower()
    is_arm = any(k in machine for k in ("arm64", "aarch64"))
    for a in assets:
        name = str(a.get("name") or "").lower()
        if not name.startswith("llama-"):
            continue
        if sys_name == "windows":
            want = "win-cpu-arm64.zip" if is_arm else "win-cpu-x64.zip"
            if name.endswith(want):
                return a
        elif sys_name == "linux":
            if "ubuntu-x64.tar.gz" in name and not any(g in name for g in ("cuda", "rocm", "vulkan", "sycl")):
                return a
        elif sys_name == "darwin":
            want = "macos-arm64.tar.gz" if is_arm else "macos-x64.tar.gz"
            if name.endswith(want):
                return a
    return None


_cancel = threading.Event()


def cancel_job() -> None:
    _cancel.set()


def delete_model(filename: str) -> Dict[str, Any]:
    """Delete one model this app downloaded. Files anywhere else on the PC are never touched."""
    path = MODELS_DIR / Path(str(filename or "")).name
    if path.suffix.lower() != ".gguf" or not path.is_file():
        return {"ok": False, "error": "That model isn't in the app's own models folder."}
    if Path(_llama_active_path or "") == path:
        stop_llama_server()
    try:
        path.unlink()
    except OSError as e:
        return {"ok": False, "error": f"The file is in use: {e}"}
    return {"ok": True}


def _stream_download(url: str, dest: Path, label: str, phase: str) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + ".part")
    req = urllib.request.Request(url, headers={"User-Agent": "ArenaDesktop/1.9.5"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        total = int(resp.headers.get("Content-Length") or 0)
        done = 0
        _set_job(active=True, label=label, phase=phase, done_bytes=0, total_bytes=total, pct=0, error=None)
        _cancel.clear()
        with tmp.open("wb") as out:
            while True:
                if _cancel.is_set():
                    out.close()
                    tmp.unlink(missing_ok=True)
                    raise RuntimeError("Cancelled.")
                chunk = resp.read(256 * 1024)
                if not chunk:
                    break
                out.write(chunk)
                done += len(chunk)
                pct = int(min(99, (done * 100) // total)) if total > 0 else 0
                _set_job(done_bytes=done, total_bytes=total, pct=pct)
    tmp.replace(dest)


def ensure_llama_server() -> tuple[Optional[str], Optional[str]]:
    """Ensure llama-server is installed locally; download official CPU build if absent."""
    existing = find_llama_server()
    if existing:
        return existing, None
    ensure_config_dir()
    _set_job(active=True, phase="checking_runtime", label="Fetching offline AI engine (llama.cpp)…", pct=5, error=None)
    try:
        req = urllib.request.Request(
            "https://api.github.com/repos/ggml-org/llama.cpp/releases?per_page=5",
            headers={"User-Agent": "ArenaDesktop/1.9.5", "Accept": "application/vnd.github+json"},
        )
        releases = json.loads(urllib.request.urlopen(req, timeout=20).read().decode("utf-8"))
        asset = None
        gpu = bool(_hardware.detect_hardware().get("gpus"))
        for rel in releases if isinstance(releases, list) else []:
            asset = _pick_llama_asset(rel.get("assets") or [], gpu)
            if asset:
                break
        if not asset:
            return None, "Could not find a prebuilt llama.cpp CPU package for this OS."
        archive = RUNTIME_DIR / str(asset["name"])
        _stream_download(asset["browser_download_url"], archive, f"Downloading offline AI engine ({asset['name']})…", "downloading_runtime")
        _set_job(phase="extracting_runtime", label="Extracting offline AI engine…", pct=95)
        if archive.suffix == ".zip":
            with zipfile.ZipFile(archive, "r") as zf:
                zf.extractall(RUNTIME_DIR)
        else:
            with tarfile.open(archive, "r:*") as tf:
                tf.extractall(RUNTIME_DIR, filter="data")
        try:
            archive.unlink()
        except OSError:
            pass
        found = find_llama_server()
        if not found:
            return None, "Downloaded offline AI engine, but llama-server executable was not found inside."
        if platform.system() != "Windows":
            try:
                os.chmod(found, 0o755)
            except OSError:
                pass
        return found, None
    except Exception as e:
        return None, f"Could not install offline AI engine: {e}"


def stop_llama_server() -> None:
    global _llama_proc, _llama_active_model, _llama_active_path
    with _llama_lock:
        if _llama_proc is not None:
            try:
                _llama_proc.terminate()
                _llama_proc.wait(timeout=2.0)
            except Exception:
                try:
                    _llama_proc.kill()
                except Exception:
                    pass
            _llama_proc = None
        _llama_active_model = ""
        _llama_active_path = ""


def run_gguf_model(model_path: str | Path, switch_to_own: bool = True) -> Dict[str, Any]:
    """Ensure llama-server exists, launch it with `model_path`, and register it in providers."""
    global _llama_proc, _llama_active_model, _llama_active_path
    p = Path(str(model_path)).expanduser()
    if not p.is_file() or p.suffix.lower() != ".gguf":
        return {"ok": False, "error": "Choose a valid .gguf model file downloaded from Hugging Face."}

    server_bin, err = ensure_llama_server()
    if err or not server_bin:
        return {"ok": False, "error": err or "Offline AI engine is unavailable."}

    model_name = p.stem
    with _llama_lock:
        if _llama_proc is not None and _llama_proc.poll() is None and _llama_active_path == str(p) and probe_llama_server():
            pass
        else:
            if _llama_proc is not None:
                try:
                    _llama_proc.terminate()
                    _llama_proc.wait(timeout=2.0)
                except Exception:
                    try:
                        _llama_proc.kill()
                    except Exception:
                        pass
                _llama_proc = None
            _set_job(active=True, phase="starting_model", label=f"Loading {p.name} into memory…", pct=98, error=None)
            file_gb = p.stat().st_size / (1024 ** 3)
            ctx_sz = "8192" if file_gb >= 1.4 else "4096"
            cmd = [
                server_bin,
                "--model", str(p),
                "--alias", model_name,
                "--host", "127.0.0.1",
                "--port", str(LLAMA_PORT),
                "--ctx-size", ctx_sz,
            ]
            kwargs: Dict[str, Any] = {
                "cwd": str(Path(server_bin).parent),
                "stdout": subprocess.DEVNULL,
                "stderr": subprocess.DEVNULL,
                "stdin": subprocess.DEVNULL,
            }
            if platform.system() == "Windows":
                kwargs["creationflags"] = getattr(subprocess, "CREATE_NO_WINDOW", 0x08000000)
            else:
                kwargs["start_new_session"] = True
            try:
                _llama_proc = subprocess.Popen(cmd, **kwargs)
            except OSError as e:
                return {"ok": False, "error": f"Could not start offline AI engine: {e}"}

            deadline = time.time() + 30.0
            ready = False
            while time.time() < deadline:
                if _llama_proc.poll() is not None:
                    return {"ok": False, "error": "The offline AI engine exited while loading the model (file may be corrupt or RAM too low)."}
                if probe_llama_server(timeout=1.0):
                    ready = True
                    break
                time.sleep(0.4)
            if not ready:
                return {"ok": False, "error": "Offline AI engine took too long to load this model."}
            _llama_active_model = model_name
            _llama_active_path = str(p)

    # Register (or update) in providers so Arena Desktop chats with it immediately
    existing = next(
        (p for p in providers.all_providers() if str(p.get("base_url") or "").startswith(LLAMA_BASE)),
        None,
    )
    payload: Dict[str, Any] = {
        "preset": "custom",
        "name": "Local Offline AI (GGUF)",
        "base_url": LLAMA_V1,
        "key": "",
        "manual_models": [model_name],
        "enabled": True,
    }
    if existing:
        payload["id"] = existing["id"]
    saved = providers.upsert(payload)
    try:
        providers.refresh_models(saved["id"])
    except Exception:
        pass
    if switch_to_own:
        providers.set_onboarding("own")
    return {
        "ok": True,
        "provider": saved,
        "model": model_name,
        "path": str(p),
        "base_url": LLAMA_V1,
        "switch_to_own": switch_to_own,
    }


def start_hf_download_and_run(catalog_id: Optional[str] = None, url: Optional[str] = None,
                              switch_to_own: bool = True) -> Dict[str, Any]:
    """Background job: download a Hugging Face .gguf model, install llama-server if needed, and start it."""
    with _job_lock:
        if _job_state.get("active"):
            return {"ok": False, "error": "Another local model download/setup is already in progress."}
    item = None
    if catalog_id:
        item = next((c for c in HF_CATALOG if c["id"] == catalog_id), None)
        if not item:
            return {"ok": False, "error": f"Unknown local model preset: {catalog_id}"}
        dl_url = item["url"]
        filename = item["filename"]
        label = item["name"]
    elif url:
        dl_url = str(url).strip()
        if not (dl_url.startswith("https://huggingface.co/") and ".gguf" in dl_url.lower()):
            return {"ok": False, "error": "Paste a direct https://huggingface.co/… .gguf download link."}
        filename = Path(dl_url.split("?")[0]).name or "model.gguf"
        label = filename
    else:
        return {"ok": False, "error": "Specify a catalog model or a Hugging Face .gguf URL."}

    ensure_config_dir()
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    dest = MODELS_DIR / filename

    _set_job(active=True, kind="hf_setup", label=f"Preparing {label}…", phase="starting",
             done_bytes=0, total_bytes=0, pct=1, error=None, result=None)

    def _worker():
        try:
            if not dest.is_file() or dest.stat().st_size < 1024 * 1024:
                _stream_download(dl_url, dest, f"Downloading {label}…", "downloading_model")
            res = run_gguf_model(dest, switch_to_own=switch_to_own)
            if not res.get("ok"):
                _set_job(active=False, phase="error", error=res.get("error") or "Setup failed", result=None)
                return
            _set_job(active=False, phase="done", pct=100, label=f"{label} is ready offline!", error=None, result=res)
        except Exception as e:
            _set_job(active=False, phase="error", error=str(e), result=None)

    threading.Thread(target=_worker, daemon=True, name="local-gguf-setup").start()
    return {"ok": True, "started": True, "filename": filename}


def start_gguf_file_job(model_path: str, switch_to_own: bool = True) -> Dict[str, Any]:
    """Background job: auto-install llama-server if missing and load an existing local .gguf file."""
    p = Path(str(model_path or "")).expanduser()
    if not p.is_file() or p.suffix.lower() != ".gguf":
        return {"ok": False, "error": "Select a valid .gguf file on this computer."}
    with _job_lock:
        if _job_state.get("active"):
            return {"ok": False, "error": "Another local model setup is already running."}
    _set_job(active=True, kind="gguf_load", label=f"Setting up {p.name}…", phase="starting",
             done_bytes=0, total_bytes=0, pct=5, error=None, result=None)

    def _worker():
        try:
            res = run_gguf_model(p, switch_to_own=switch_to_own)
            if not res.get("ok"):
                _set_job(active=False, phase="error", error=res.get("error") or "Setup failed", result=None)
                return
            _set_job(active=False, phase="done", pct=100, label=f"{p.stem} is ready offline!", error=None, result=res)
        except Exception as e:
            _set_job(active=False, phase="error", error=str(e), result=None)

    threading.Thread(target=_worker, daemon=True, name="local-gguf-load").start()
    return {"ok": True, "started": True, "path": str(p)}


# ---------- Ollama Detection & Lifecycle ----------

def find_ollama_binary() -> Optional[str]:
    found = shutil.which("ollama")
    if found:
        return found
    candidates: List[Path] = []
    if platform.system() == "Windows":
        local_app = os.environ.get("LOCALAPPDATA") or ""
        prog_files = os.environ.get("ProgramFiles") or ""
        if local_app:
            candidates.append(Path(local_app) / "Programs" / "Ollama" / "ollama.exe")
        if prog_files:
            candidates.append(Path(prog_files) / "Ollama" / "ollama.exe")
    else:
        candidates.extend([
            Path("/usr/local/bin/ollama"),
            Path("/opt/homebrew/bin/ollama"),
            Path("/usr/bin/ollama"),
            Path.home() / ".local" / "bin" / "ollama",
        ])
    for cand in candidates:
        if cand.is_file():
            return str(cand)
    return None


def _ollama_manifests_root() -> Path:
    custom = os.environ.get("OLLAMA_MODELS")
    if custom:
        return Path(custom) / "manifests"
    return Path.home() / ".ollama" / "models" / "manifests"


def scan_ollama_disk_models(manifests_root: Optional[Path] = None) -> List[Dict[str, Any]]:
    root = manifests_root if manifests_root is not None else _ollama_manifests_root()
    if not root.exists():
        return []
    found: List[Dict[str, Any]] = []
    seen = set()
    for path in sorted(root.rglob("*")):
        if not path.is_file():
            continue
        try:
            rel = path.relative_to(root).parts
        except ValueError:
            continue
        if len(rel) < 3:
            continue
        tag, model, namespace = rel[-1], rel[-2], rel[-3]
        name = f"{model}:{tag}" if namespace == "library" else f"{namespace}/{model}:{tag}"
        if name in seen:
            continue
        seen.add(name)
        size_bytes = 0
        try:
            manifest = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(manifest, dict):
                for layer in manifest.get("layers") or []:
                    if isinstance(layer, dict):
                        size_bytes += int(layer.get("size") or 0)
        except Exception:
            pass
        found.append({
            "id": name,
            "name": name,
            "runtime": "ollama",
            "source": "disk",
            "size_bytes": size_bytes,
            "size_gb": round(size_bytes / (1024 ** 3), 2) if size_bytes else None,
        })
    return found


def probe_ollama_running(timeout: float = 1.5) -> tuple[bool, List[Dict[str, Any]]]:
    if not _port_open(11434, timeout=0.15):
        return False, []
    req = urllib.request.Request(f"{OLLAMA_BASE}/api/tags", headers={"Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            if resp.status != 200:
                return False, []
            data = json.loads(resp.read().decode("utf-8", errors="replace"))
    except Exception:
        return False, []
    out: List[Dict[str, Any]] = []
    for item in (data.get("models") or []) if isinstance(data, dict) else []:
        if not isinstance(item, dict):
            continue
        name = str(item.get("name") or item.get("model") or "").strip()
        if not name:
            continue
        size_bytes = int(item.get("size") or 0)
        details = item.get("details") if isinstance(item.get("details"), dict) else {}
        out.append({
            "id": name,
            "name": name,
            "runtime": "ollama",
            "source": "live",
            "size_bytes": size_bytes,
            "size_gb": round(size_bytes / (1024 ** 3), 2) if size_bytes else None,
            "parameter_size": details.get("parameter_size") or "",
            "family": details.get("family") or "",
            "quantization": details.get("quantization_level") or "",
        })
    return True, out


def scan_gguf_models() -> List[Dict[str, Any]]:
    """Detect standalone .gguf files in Arena Desktop models/, Downloads, LM Studio, or ~/models."""
    home = Path.home()
    roots = [
        MODELS_DIR,
        home / ".cache" / "lm-studio" / "models",
        home / ".lmstudio" / "models",
        home / "models",
    ]
    out: List[Dict[str, Any]] = []
    seen = set()
    # Non-recursive check in Downloads so user-downloaded Hugging Face .gguf files show automatically
    downloads = home / "Downloads"
    if downloads.is_dir():
        for p in sorted(downloads.glob("*.gguf")):
            if p.is_file() and str(p) not in seen:
                seen.add(str(p))
                try:
                    sz = p.stat().st_size
                except OSError:
                    sz = 0
                out.append({
                    "id": p.stem, "name": p.name, "runtime": "gguf", "source": "disk",
                    "path": str(p), "size_bytes": sz,
                    "size_gb": round(sz / (1024 ** 3), 2) if sz else None,
                })
    for root in roots:
        if not root.exists():
            continue
        for p in sorted(root.rglob("*.gguf")):
            if not p.is_file() or str(p) in seen:
                continue
            seen.add(str(p))
            try:
                sz = p.stat().st_size
            except OSError:
                sz = 0
            out.append({
                "id": p.stem,
                "name": p.name,
                "runtime": "gguf",
                "source": "disk",
                "path": str(p),
                "size_bytes": sz,
                "size_gb": round(sz / (1024 ** 3), 2) if sz else None,
            })
            if len(out) >= 40:
                return out
    return out


def discover_local_models() -> Dict[str, Any]:
    binary = find_ollama_binary()
    running, live_models = probe_ollama_running()
    disk_models = scan_ollama_disk_models()
    by_id: Dict[str, Dict[str, Any]] = {}
    for m in disk_models:
        by_id[m["id"]] = dict(m)
    for m in live_models:
        merged = dict(by_id.get(m["id"]) or {})
        merged.update(m)
        by_id[m["id"]] = merged
    gguf_models = scan_gguf_models()
    ollama_models = sorted(by_id.values(), key=lambda x: x["name"].lower())

    saved_ollama = None
    try:
        for p in providers.all_providers():
            if p.get("preset") == "ollama" or str(p.get("base_url") or "").startswith(OLLAMA_BASE):
                saved_ollama = p
                break
    except Exception:
        saved_ollama = None

    llama_bin = find_llama_server()
    llama_running = probe_llama_server()

    hw = _hardware.detect_hardware()
    downloaded_filenames = {Path(m["path"]).name.lower() for m in gguf_models if m.get("path")}
    catalog = [
        {
            **c,
            "downloaded": c["filename"].lower() in downloaded_filenames,
            **_hardware.score_model_for_hardware(c, hw),
        }
        for c in HF_CATALOG
    ]

    return {
        "hardware": hw,
        "llama_installed": bool(llama_bin),
        "llama_running": llama_running,
        "llama_active_model": _llama_active_model if llama_running else "",
        "llama_url": LLAMA_V1,
        "models_dir": str(MODELS_DIR),
        "catalog": catalog,
        "gguf_models": gguf_models,
        "ollama_installed": bool(binary),
        "ollama_path": binary or "",
        "ollama_running": running,
        "ollama_url": OLLAMA_V1,
        "ollama_configured": saved_ollama is not None,
        "ollama_provider_id": (saved_ollama or {}).get("id"),
        "models": ollama_models,
        "total_models": len(ollama_models) + len(gguf_models),
        "offline_ready": bool(ollama_models or gguf_models),
        "job": job_status(),
    }


def start_ollama(wait_seconds: float = 12.0) -> Dict[str, Any]:
    running, live = probe_ollama_running(timeout=1.5)
    if running:
        return {"ok": True, "already_running": True, "models": live}
    binary = find_ollama_binary()
    if not binary:
        return {
            "ok": False,
            "error": "Ollama is not installed. You don't need Ollama — use Direct Hugging Face (.gguf) models above instead!",
            "install_url": "https://ollama.com/download",
        }
    kwargs: Dict[str, Any] = {
        "stdout": subprocess.DEVNULL,
        "stderr": subprocess.DEVNULL,
        "stdin": subprocess.DEVNULL,
    }
    if platform.system() == "Windows":
        kwargs["creationflags"] = (
            getattr(subprocess, "CREATE_NO_WINDOW", 0x08000000)
            | getattr(subprocess, "DETACHED_PROCESS", 0x00000008)
        )
    else:
        kwargs["start_new_session"] = True
    try:
        subprocess.Popen([binary, "serve"], **kwargs)
    except OSError as e:
        return {"ok": False, "error": f"Could not start Ollama: {e}"}

    deadline = time.time() + max(2.0, float(wait_seconds))
    while time.time() < deadline:
        time.sleep(0.4)
        running, live = probe_ollama_running(timeout=1.0)
        if running:
            return {"ok": True, "already_running": False, "models": live}
    return {"ok": False, "error": "Ollama did not respond on 127.0.0.1:11434 (you can use Direct Hugging Face .gguf models without Ollama)."}


def _gguf_files(repo_id: str, timeout: float) -> Optional[List[tuple]]:
    """(name, bytes) of every model file in a Hugging Face repository, or None when it can't be read."""
    req = urllib.request.Request(f"https://huggingface.co/api/models/{repo_id}?blobs=true",
                                 headers={"User-Agent": "ArenaDesktop", "Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            siblings = json.loads(resp.read().decode("utf-8", errors="replace")).get("siblings") or []
    except Exception:
        return None
    return [(str(s.get("rfilename") or ""), int(s.get("size") or 0)) for s in siblings
            if str(s.get("rfilename") or "").lower().endswith(".gguf") and "mmproj" not in str(s.get("rfilename") or "").lower()]


_SPLIT_RE = re.compile(r"-\d{5}-of-\d{5}\.gguf$", re.I)


def search_hf_gguf_models(query: str, limit: int = 10, timeout: float = 10.0) -> Dict[str, Any]:
    """Search Hugging Face Hub live for GGUF models, parse params/traits
    (uncensored, coder, reasoning, vision, tiny/mini) and score every result against THIS PC's hardware."""
    import urllib.parse
    q = str(query or "").strip()
    if not q:
        return {"ok": False, "error": "Type a model name or keyword (e.g. phi-3.5, qwen coder, llama uncensored).", "results": []}
    n = max(1, min(15, int(limit or 10)))
    hw = _hardware.detect_hardware()
    try:
        url = (
            "https://huggingface.co/api/models?"
            + urllib.parse.urlencode({
                "search": q,
                "filter": "gguf",
                "sort": "downloads",
                "direction": "-1",
                "limit": n,
                "full": "true",
            })
        )
        req = urllib.request.Request(url, headers={"User-Agent": "ArenaDesktop/1.9.5", "Accept": "application/json"})
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = json.loads(resp.read().decode("utf-8", errors="replace"))
    except Exception as e:
        return {"ok": False, "error": f"Could not reach Hugging Face: {e}", "results": [], "hardware": hw}

    out: List[Dict[str, Any]] = []
    found = [i for i in (raw if isinstance(raw, list) else [])[:n] if isinstance(i, dict)]
    # The search itself names the files but not their sizes, so each repository is asked for them.
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        sizes = list(pool.map(lambda i: _gguf_files(str(i.get("id") or i.get("modelId") or ""), timeout), found))
    for item, files in zip(found, sizes):
        repo_id = str(item.get("id") or item.get("modelId") or "").strip()
        if not repo_id:
            continue
        tags = [str(t).lower() for t in (item.get("tags") or [])]
        low = (repo_id + " " + " ".join(tags)).lower()

        # Pick best Q4_K_M / Q4_K_S / Q5_K_M .gguf sibling if listed
        siblings = item.get("siblings") or []
        gguf_files = [str(s.get("rfilename") or "") for s in siblings if str(s.get("rfilename") or "").lower().endswith(".gguf") and "mmproj" not in str(s.get("rfilename") or "").lower()]
        gguf_files = [f for f in gguf_files if not _SPLIT_RE.search(f)] or gguf_files  # one whole file beats one in parts
        chosen_file = ""
        for pref in ("q4_k_m", "q4_k_s", "q4_0", "q5_k_m", "q8_0"):
            hit = next((f for f in gguf_files if pref in f.lower()), "")
            if hit:
                chosen_file = hit
                break
        if not chosen_file and gguf_files:
            chosen_file = gguf_files[0]

        # Parse parameter count (e.g., 0.5B, 1.5B, 3.8B, 7B, 8B, 14B, 32B, 70B)
        pm = re.search(r"(?<![a-z0-9])(\d+(?:\.\d+)?)\s*([bm])(?![a-z0-9])", low)
        params_b = 3.0
        params_label = ""
        if pm:
            val = float(pm.group(1))
            unit = pm.group(2)
            params_b = (val / 1000.0) if unit == "m" else val
            params_label = f"{pm.group(1)}{unit.upper()}"
        elif "mini" in low or "tiny" in low or "small" in low:
            params_b, params_label = 3.0, "~3B"

        # Estimate Q4_K_M download size (~0.62 GB per billion params, min 220 MB)
        est_mb = max(220, int(round(params_b * 620)))
        split = bool(_SPLIT_RE.search(chosen_file))
        stem = _SPLIT_RE.sub("", chosen_file)
        real = sum(size for name, size in files or [] if name == chosen_file or (split and _SPLIT_RE.sub("", name) == stem))
        if real:
            est_mb = max(1, round(real / 1_048_576))
        traits = []
        if any(k in low for k in ("uncensored", "abliterated", "dolphin", "heretic")):
            traits.append("Uncensored")
        if any(k in low for k in ("coder", "code", "starcoder", "deepseek-coder")):
            traits.append("Coder")
        if any(k in low for k in ("r1", "reason", "think", "qwq")):
            traits.append("Reasoning")
        if any(k in low for k in ("vision", "vl", "llava", "pixtral")):
            traits.append("Vision")
        if params_b <= 2.0:
            traits.append("Tiny / Fast")
        elif params_b >= 24.0:
            traits.append("Large")

        fit = _hardware.score_model_for_hardware({"size_mb": est_mb}, hw)
        # A model in several files can't be fetched in one go, so it only gets a link to its page.
        dl_url = f"https://huggingface.co/{repo_id}/resolve/main/{chosen_file}" if chosen_file and not split else ""
        out.append({
            "id": repo_id,
            "name": repo_id.split("/")[-1],
            "author": repo_id.split("/")[0] if "/" in repo_id else "",
            "params": params_label or "Unknown",
            "params_b": round(params_b, 2),
            "size_mb": est_mb,
            "size_known": bool(real),
            "traits": traits,
            "downloads": int(item.get("downloads") or 0),
            "likes": int(item.get("likes") or 0),
            "filename": chosen_file,
            "url": dl_url,
            "page_url": f"https://huggingface.co/{repo_id}",
            **fit,
        })

    rank = {"recommended": 0, "compatible": 1, "tight": 2, "too_heavy": 3}
    out.sort(key=lambda m: (rank.get(m.get("fit"), 9), -(m.get("downloads") or 0)))
    return {"ok": True, "query": q, "results": out, "hardware": hw}


def activate_ollama_provider(start_if_needed: bool = True) -> Dict[str, Any]:
    if start_if_needed:
        st = start_ollama(wait_seconds=12.0)
        if not st.get("ok"):
            return st
    info = discover_local_models()
    model_entries = [
        {"id": m["id"], "name": m["name"], "tools": "likely", "vision": False}
        for m in info.get("models") or []
    ]
    if not model_entries:
        return {
            "ok": False,
            "error": "Ollama is running, but no models are downloaded yet.",
            "discovery": info,
        }
    existing = next(
        (p for p in providers.all_providers()
         if p.get("preset") == "ollama" or str(p.get("base_url") or "").startswith(OLLAMA_BASE)),
        None,
    )
    payload: Dict[str, Any] = {
        "preset": "ollama",
        "name": "Ollama (Offline Local)",
        "base_url": OLLAMA_V1,
        "key": "",
        "manual_models": [m["id"] for m in model_entries],
        "enabled": True,
    }
    if existing:
        payload["id"] = existing["id"]
    saved = providers.upsert(payload)
    try:
        providers.refresh_models(saved["id"])
    except Exception:
        pass
    return {
        "ok": True,
        "provider": saved,
        "models": model_entries,
        "discovery": discover_local_models(),
    }
