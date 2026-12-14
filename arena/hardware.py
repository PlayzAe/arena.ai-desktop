"""Cross-platform PC hardware scanner and Local LLM compatibility recommender.

Detects CPU vendor/model/cores (Intel, AMD, Apple Silicon), total & free RAM,
and laptop/desktop GPUs + VRAM (NVIDIA RTX/GTX/MX, AMD Radeon RX/Vega, Intel
Arc/Iris/UHD, Apple Silicon unified memory, or CPU-only systems) on Windows,
Linux, and macOS with zero third-party packages.

Tallies GPU VRAM + System RAM + CPU to score every offline Hugging Face `.gguf`
model as `recommended`, `compatible`, `tight`, or `too_heavy` so non-technical
users never waste mobile data downloading a model their laptop cannot run.
"""

from __future__ import annotations

import json
import os
import platform
import re
import shutil
import subprocess
import time
from typing import Any, Dict, List

_HW_CACHE: Dict[str, Any] = {"t": 0.0, "data": None}
_HW_TTL = 60.0

# Known discrete & workstation GPU VRAM fallbacks (desktop, laptop, Quadro/Pro, Blackwell, Arc, Radeon)
_KNOWN_GPU_VRAM_GB = [
    # NVIDIA Blackwell & Ada workstation / consumer
    (r"rtx\s*pro\s*6000|rtx\s*6000\s*ada|a6000|l40|h100|h200", 48.0),
    (r"rtx\s*5000\s*ada|a5000|a5500", 24.0), (r"rtx\s*4000\s*ada|a4000|a4500", 20.0),
    (r"rtx\s*2000\s*ada|a2000", 12.0), (r"quadro\s*rtx\s*8000", 48.0), (r"quadro\s*rtx\s*6000", 24.0),
    (r"quadro\s*rtx\s*5000", 16.0), (r"quadro\s*rtx\s*4000", 8.0), (r"quadro\s*rtx\s*3000", 6.0),
    (r"rtx\s*5090\s*laptop", 24.0), (r"rtx\s*5090", 32.0),
    (r"rtx\s*5080\s*laptop", 16.0), (r"rtx\s*5080", 16.0),
    (r"rtx\s*5070\s*ti\s*laptop", 12.0), (r"rtx\s*5070\s*ti", 16.0),
    (r"rtx\s*5070\s*laptop", 8.0), (r"rtx\s*5070", 12.0),
    (r"rtx\s*5060\s*ti\s*16", 16.0), (r"rtx\s*5060", 8.0), (r"rtx\s*5050", 8.0),
    (r"rtx\s*4090\s*laptop", 16.0), (r"rtx\s*4090", 24.0), (r"rtx\s*4080\s*laptop", 12.0), (r"rtx\s*4080", 16.0),
    (r"rtx\s*4070\s*ti", 12.0), (r"rtx\s*4070\s*super", 12.0), (r"rtx\s*4070\s*laptop", 8.0), (r"rtx\s*4070", 12.0),
    (r"rtx\s*4060\s*ti\s*16", 16.0), (r"rtx\s*4060", 8.0), (r"rtx\s*4050", 6.0),
    (r"rtx\s*3090", 24.0), (r"rtx\s*3080\s*ti", 12.0), (r"rtx\s*3080\s*laptop", 8.0), (r"rtx\s*3080", 10.0),
    (r"rtx\s*3070", 8.0), (r"rtx\s*3060\s*ti", 8.0), (r"rtx\s*3060\s*laptop", 6.0), (r"rtx\s*3060", 12.0),
    (r"rtx\s*3050\s*6", 6.0), (r"rtx\s*3050", 4.0),
    (r"rtx\s*2080\s*ti", 11.0), (r"rtx\s*2080", 8.0), (r"rtx\s*2070", 8.0), (r"rtx\s*2060\s*super", 8.0), (r"rtx\s*2060", 6.0),
    (r"gtx\s*1660", 6.0), (r"gtx\s*1650", 4.0), (r"gtx\s*1080\s*ti", 11.0), (r"gtx\s*1080", 8.0),
    (r"gtx\s*1070", 8.0), (r"gtx\s*1060", 6.0), (r"gtx\s*1050", 4.0),
    # AMD Radeon RX 9000 / 7000 / 6000 / Pro
    (r"rx\s*9070\s*xt|rx\s*9070", 16.0), (r"rx\s*9060\s*xt", 16.0),
    (r"w7900", 48.0), (r"w7800", 32.0), (r"w7700", 16.0), (r"w6800", 32.0),
    (r"rx\s*7900\s*xtx", 24.0), (r"rx\s*7900\s*xt", 20.0), (r"rx\s*7900\s*gre", 16.0),
    (r"rx\s*7800\s*xt", 16.0), (r"rx\s*7700\s*xt", 12.0), (r"rx\s*7600\s*xt", 16.0), (r"rx\s*7600", 8.0),
    (r"rx\s*6950|rx\s*6900|rx\s*6800", 16.0), (r"rx\s*6750|rx\s*6700", 12.0), (r"rx\s*6650|rx\s*6600", 8.0),
    (r"rx\s*6500|rx\s*6400|rx\s*5500", 4.0), (r"rx\s*5700|rx\s*5600", 8.0),
    # Intel Arc discrete (Alchemist & Battlemage) + Data Center Flex/Max
    (r"arc\s*b580", 12.0), (r"arc\s*b570", 10.0), (r"arc\s*pro\s*b60", 24.0), (r"arc\s*pro\s*b50", 16.0),
    (r"arc\s*a770", 16.0), (r"arc\s*a750|arc\s*a580", 8.0), (r"arc\s*a380", 6.0), (r"arc\s*a310", 4.0),
    (r"data\s*center\s*gpu\s*max", 48.0), (r"data\s*center\s*gpu\s*flex\s*170", 16.0),
]


def _is_shared_gpu_cpu(gpu_name: str, cpu_name: str) -> bool:
    """True for modern shared-memory GPU/CPU architectures (Intel Core Ultra Arc iGPU,
    AMD Ryzen AI / Radeon 780M/880M/890M/Strix Halo, Apple Silicon unified memory)."""
    g = (gpu_name or "").lower()
    c = (cpu_name or "").lower()
    if "apple" in g or "apple" in c:
        return True
    if "intel" in g and ("arc" in g and not re.search(r"arc\s*[ab]\d{3}", g) or "core ultra" in c or "140v" in g or "130v" in g or "iris xe" in g):
        return True
    if ("amd" in g or "radeon" in g) and any(k in g or k in c for k in ("780m", "880m", "890m", "8060s", "8050s", "ryzen ai", "strix")):
        return True
    return False


def _gpu_vendor(name: str) -> str:
    low = (name or "").lower()
    if any(k in low for k in ("nvidia", "geforce", "rtx", "gtx", "quadro", "tesla")):
        return "NVIDIA"
    if any(k in low for k in ("amd", "radeon", "rx ")):
        return "AMD"
    if "intel" in low:
        return "Intel"
    if "apple" in low:
        return "Apple"
    return "Other"


def _is_discrete_gpu(name: str, vendor: str) -> bool:
    low = (name or "").lower()
    if vendor == "NVIDIA":
        return True
    if vendor == "AMD":
        # Integrated AMD GPUs are usually "AMD Radeon(TM) Graphics" or Vega/680M/780M
        if re.search(r"rx\s*\d{3,4}|firepro|radeon pro|w\d{4}", low):
            return True
        return False
    if vendor == "Intel":
        return bool(re.search(r"arc\s*[ab]\d{3}", low))
    return False


def _infer_vram_gb(name: str, reported_gb: float) -> float:
    low = (name or "").lower()
    for pat, vram in _KNOWN_GPU_VRAM_GB:
        if re.search(pat, low):
            return max(reported_gb, vram) if reported_gb < 4.1 else reported_gb
    return reported_gb


def _cpu_vendor(name: str, manufacturer: str = "") -> str:
    both = f"{name} {manufacturer}".lower()
    if "intel" in both:
        return "Intel"
    if "amd" in both or "ryzen" in both or "authenticamd" in both:
        return "AMD"
    if "apple" in both:
        return "Apple"
    return "Other"


def _probe_nvidia_smi() -> List[Dict[str, Any]]:
    nv = shutil.which("nvidia-smi")
    if not nv:
        return []
    kw: Dict[str, Any] = {}
    if os.name == "nt":
        kw["creationflags"] = getattr(subprocess, "CREATE_NO_WINDOW", 0x08000000)
    try:
        r = subprocess.run(
            [nv, "--query-gpu=name,memory.total,memory.free", "--format=csv,noheader,nounits"],
            capture_output=True, text=True, timeout=4, **kw,
        )
        if r.returncode != 0:
            return []
    except Exception:
        return []
    out: List[Dict[str, Any]] = []
    for line in (r.stdout or "").splitlines():
        parts = [p.strip() for p in line.split(",")]
        if len(parts) >= 2:
            name = parts[0]
            try:
                vram_mb = float(parts[1])
            except ValueError:
                vram_mb = 0.0
            try:
                free_mb = float(parts[2]) if len(parts) >= 3 else 0.0
            except ValueError:
                free_mb = 0.0
            out.append({
                "name": name,
                "vendor": "NVIDIA",
                "vram_gb": round(vram_mb / 1024.0, 2),
                "vram_free_gb": round(free_mb / 1024.0, 2) if free_mb else None,
                "discrete": True,
                "form_factor": "laptop" if ("laptop" in name.lower() or "mobile" in name.lower() or "max-q" in name.lower()) else "desktop",
            })
    return out


def _detect_windows() -> Dict[str, Any]:
    ps = (
        "$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1 Name, NumberOfCores, NumberOfLogicalProcessors, Manufacturer; "
        "$cs = Get-CimInstance Win32_ComputerSystem | Select-Object TotalPhysicalMemory; "
        "$os = Get-CimInstance Win32_OperatingSystem | Select-Object FreePhysicalMemory; "
        "$gpus = Get-CimInstance Win32_VideoController | Select-Object Name, AdapterRAM; "
        "@{ cpu=$cpu; ram_bytes=$cs.TotalPhysicalMemory; free_kb=$os.FreePhysicalMemory; gpus=@($gpus) } | ConvertTo-Json -Depth 4"
    )
    info: Dict[str, Any] = {
        "cpu_name": platform.processor() or "Unknown CPU",
        "cpu_vendor": "Other",
        "cores": os.cpu_count() or 4,
        "threads": os.cpu_count() or 4,
        "ram_total_gb": 8.0,
        "ram_free_gb": 4.0,
        "gpus": [],
    }
    try:
        r = subprocess.run(
            ["powershell.exe", "-NoProfile", "-Command", ps],
            capture_output=True, text=True, timeout=8,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0x08000000),
        )
        if r.returncode == 0 and (r.stdout or "").strip():
            d = json.loads(r.stdout)
            cpu = d.get("cpu") or {}
            info["cpu_name"] = str(cpu.get("Name") or info["cpu_name"]).strip()
            info["cpu_vendor"] = _cpu_vendor(info["cpu_name"], str(cpu.get("Manufacturer") or ""))
            info["cores"] = int(cpu.get("NumberOfCores") or info["cores"])
            info["threads"] = int(cpu.get("NumberOfLogicalProcessors") or info["threads"])
            if d.get("ram_bytes"):
                info["ram_total_gb"] = round(float(d["ram_bytes"]) / (1024 ** 3), 1)
            if d.get("free_kb"):
                info["ram_free_gb"] = round(float(d["free_kb"]) / (1024 ** 2), 1)
            raw_gpus = d.get("gpus") or []
            if isinstance(raw_gpus, dict):
                raw_gpus = [raw_gpus]
            for g in raw_gpus:
                if not isinstance(g, dict):
                    continue
                name = str(g.get("Name") or "").strip()
                if not name:
                    continue
                vendor = _gpu_vendor(name)
                rep_gb = round(float(g.get("AdapterRAM") or 0) / (1024 ** 3), 2)
                vram_gb = _infer_vram_gb(name, rep_gb)
                discrete = _is_discrete_gpu(name, vendor)
                form = "laptop" if ("laptop" in name.lower() or "mobile" in name.lower()) else ("discrete" if discrete else "integrated")
                info["gpus"].append({
                    "name": name, "vendor": vendor, "vram_gb": vram_gb,
                    "discrete": discrete, "form_factor": form,
                })
    except Exception:
        pass

    # Overlay exact NVIDIA VRAM from nvidia-smi (avoids 4GB WMI uint32 truncation)
    nv_gpus = _probe_nvidia_smi()
    if nv_gpus:
        non_nv = [g for g in info["gpus"] if g.get("vendor") != "NVIDIA"]
        info["gpus"] = nv_gpus + non_nv
    return info


def _detect_linux() -> Dict[str, Any]:
    cpu_name = platform.processor() or "Unknown CPU"
    cores = os.cpu_count() or 4
    ram_total_gb = 8.0
    ram_free_gb = 4.0
    try:
        with open("/proc/cpuinfo", "r", encoding="utf-8", errors="replace") as f:
            for line in f:
                if line.lower().startswith("model name"):
                    cpu_name = line.split(":", 1)[1].strip()
                    break
    except OSError:
        pass
    try:
        with open("/proc/meminfo", "r", encoding="utf-8", errors="replace") as f:
            mem = {}
            for line in f:
                if ":" in line:
                    k, v = line.split(":", 1)
                    num = v.strip().split()[0]
                    if num.isdigit():
                        mem[k.strip()] = int(num)
            if "MemTotal" in mem:
                ram_total_gb = round(mem["MemTotal"] / (1024 ** 2), 1)
            avail = mem.get("MemAvailable") or mem.get("MemFree")
            if avail:
                ram_free_gb = round(avail / (1024 ** 2), 1)
    except OSError:
        pass

    gpus = _probe_nvidia_smi()
    if not gpus and shutil.which("lspci"):
        try:
            r = subprocess.run(["lspci"], capture_output=True, text=True, timeout=3)
            for line in (r.stdout or "").splitlines():
                if any(k in line for k in ("VGA compatible", "3D controller", "Display controller")):
                    name = line.split(":", 2)[-1].strip()
                    vendor = _gpu_vendor(name)
                    discrete = _is_discrete_gpu(name, vendor)
                    vram = _infer_vram_gb(name, 1.0 if not discrete else 4.0)
                    gpus.append({"name": name, "vendor": vendor, "vram_gb": vram, "discrete": discrete,
                                 "form_factor": "discrete" if discrete else "integrated"})
        except Exception:
            pass
    return {
        "cpu_name": cpu_name,
        "cpu_vendor": _cpu_vendor(cpu_name),
        "cores": cores,
        "threads": cores,
        "ram_total_gb": ram_total_gb,
        "ram_free_gb": ram_free_gb,
        "gpus": gpus,
    }


def _detect_macos() -> Dict[str, Any]:
    cpu_name = platform.processor() or "Apple Silicon"
    cores = os.cpu_count() or 8
    ram_total_gb = 8.0
    try:
        cpu_name = subprocess.check_output(["sysctl", "-n", "machdep.cpu.brand_string"], text=True, timeout=3).strip()
    except Exception:
        pass
    try:
        ram_bytes = int(subprocess.check_output(["sysctl", "-n", "hw.memsize"], text=True, timeout=3).strip())
        ram_total_gb = round(ram_bytes / (1024 ** 3), 1)
    except Exception:
        pass
    is_apple = "apple" in cpu_name.lower() or platform.machine().lower() == "arm64"
    gpus = [{
        "name": f"{cpu_name} GPU (Unified Memory)",
        "vendor": "Apple",
        "vram_gb": round(ram_total_gb * 0.7, 1),
        "discrete": True,
        "form_factor": "unified",
    }] if is_apple else []
    return {
        "cpu_name": cpu_name,
        "cpu_vendor": "Apple" if is_apple else _cpu_vendor(cpu_name),
        "cores": cores,
        "threads": cores,
        "ram_total_gb": ram_total_gb,
        "ram_free_gb": round(ram_total_gb * 0.5, 1),
        "gpus": gpus,
    }


def detect_hardware(force: bool = False) -> Dict[str, Any]:
    """Return cached hardware profile for this computer (CPU, RAM, GPUs, VRAM, tier)."""
    if not force and _HW_CACHE["data"] is not None and (time.time() - _HW_CACHE["t"]) < _HW_TTL:
        return dict(_HW_CACHE["data"])

    sys_name = platform.system()
    if sys_name == "Windows":
        raw = _detect_windows()
    elif sys_name == "Darwin":
        raw = _detect_macos()
    else:
        raw = _detect_linux()

    gpus = raw.get("gpus") or []
    cpu_name = str(raw.get("cpu_name") or "")
    discrete_gpus = [g for g in gpus if g.get("discrete")]
    primary_gpu = max(discrete_gpus, key=lambda g: g.get("vram_gb") or 0) if discrete_gpus else (gpus[0] if gpus else None)
    best_vram = float((primary_gpu or {}).get("vram_gb") or 0.0) if (primary_gpu and primary_gpu.get("discrete")) else 0.0
    ram_gb = float(raw.get("ram_total_gb") or 8.0)
    shared_gpu = bool(primary_gpu and not primary_gpu.get("discrete") and _is_shared_gpu_cpu(primary_gpu.get("name", ""), cpu_name))
    shared_vram_gb = round(ram_gb * 0.5, 1) if shared_gpu else 0.0

    if best_vram >= 20:
        tier, tier_label = "workstation", f"High-VRAM GPU Workstation ({best_vram:.0f} GB VRAM)"
    elif best_vram >= 10:
        tier, tier_label = "gpu_high", f"Strong Dedicated GPU ({best_vram:.0f} GB VRAM)"
    elif best_vram >= 6:
        tier, tier_label = "gpu_mid", f"Mid-Range Dedicated GPU ({best_vram:.0f} GB VRAM)"
    elif best_vram >= 3.5:
        tier, tier_label = "gpu_entry", f"Entry Dedicated GPU ({best_vram:.0f} GB VRAM · {ram_gb:.0f} GB RAM)"
    elif shared_gpu and shared_vram_gb >= 6:
        tier, tier_label = "gpu_mid", f"Shared GPU/CPU Memory ({shared_vram_gb:.0f} GB shared · {ram_gb:.0f} GB RAM)"
    elif ram_gb >= 14:
        tier, tier_label = "cpu_16gb", f"{raw.get('cpu_vendor', 'CPU')} · {ram_gb:.0f} GB RAM (CPU mode)"
    elif ram_gb >= 7:
        tier, tier_label = "cpu_8gb", f"{raw.get('cpu_vendor', 'CPU')} · {ram_gb:.0f} GB RAM (CPU mode)"
    else:
        tier, tier_label = "ultra_light", f"Lightweight PC ({ram_gb:.0f} GB RAM · CPU mode)"

    summary_bits = [raw.get("cpu_name") or "CPU", f"{ram_gb:.0f} GB RAM"]
    if primary_gpu:
        if primary_gpu.get("discrete") and primary_gpu.get("vram_gb"):
            vtxt = f" ({primary_gpu['vram_gb']:.0f} GB VRAM)"
        elif shared_gpu:
            vtxt = f" (~{shared_vram_gb:.0f} GB Shared GPU/CPU)"
        else:
            vtxt = " (Integrated)"
        summary_bits.append(f"{primary_gpu['name']}{vtxt}")
    else:
        summary_bits.append("No dedicated GPU (CPU mode)")

    result = {
        **raw,
        "os": sys_name,
        "arch": platform.machine(),
        "primary_gpu": primary_gpu,
        "has_discrete_gpu": bool(discrete_gpus),
        "has_shared_gpu": shared_gpu,
        "shared_vram_gb": shared_vram_gb,
        "best_vram_gb": best_vram,
        "tier": tier,
        "tier_label": tier_label,
        "summary": " · ".join(summary_bits),
    }
    _HW_CACHE.update(t=time.time(), data=result)
    return dict(result)


def score_model_for_hardware(model: Dict[str, Any], hw: Dict[str, Any]) -> Dict[str, Any]:
    """Rate how comfortably a GGUF model fits this exact PC's GPU VRAM + RAM + CPU."""
    size_gb = float(model.get("size_mb") or 0) / 1024.0
    # Runtime memory footprint is ~1.25x file size + ~0.6 GB KV cache overhead
    needed_gb = round(size_gb * 1.25 + 0.6, 1)
    ram_gb = float(hw.get("ram_total_gb") or 8.0)
    vram_gb = float(hw.get("best_vram_gb") or 0.0)
    shared_gb = float(hw.get("shared_vram_gb") or 0.0)
    has_gpu = bool(hw.get("has_discrete_gpu")) and vram_gb >= 3.5
    has_shared = bool(hw.get("has_shared_gpu")) and shared_gb >= 4.0
    gpu_name = (hw.get("primary_gpu") or {}).get("name") or "GPU"
    cpu_vendor = hw.get("cpu_vendor") or "CPU"

    if has_gpu and needed_gb <= vram_gb * 0.92:
        return {
            "fit": "recommended",
            "fit_label": "Recommended · Fast GPU",
            "speed": "~25–60 tok/s",
            "reason": f"Fits fully on your {gpu_name} ({vram_gb:.0f} GB VRAM) — needs ~{needed_gb:.1f} GB.",
            "needed_gb": needed_gb,
        }
    if has_shared and needed_gb <= shared_gb * 0.85:
        return {
            "fit": "recommended" if size_gb <= 4.5 else "compatible",
            "fit_label": "Recommended · Shared GPU/CPU" if size_gb <= 4.5 else "Compatible · Shared GPU/CPU",
            "speed": "~12–28 tok/s",
            "reason": f"Fits in {gpu_name} shared GPU/CPU memory (~{shared_gb:.0f} GB shared pool) — needs ~{needed_gb:.1f} GB.",
            "needed_gb": needed_gb,
        }
    if has_gpu and needed_gb <= (vram_gb + ram_gb * 0.45) and needed_gb <= ram_gb * 0.72:
        return {
            "fit": "recommended" if size_gb <= 2.5 else "compatible",
            "fit_label": "Recommended · Hybrid GPU" if size_gb <= 2.5 else "Compatible · Hybrid GPU+RAM",
            "speed": "Fast" if size_gb <= 2.5 else "Medium",
            "reason": f"Runs smoothly across {gpu_name} + {ram_gb:.0f} GB RAM (needs ~{needed_gb:.1f} GB).",
            "needed_gb": needed_gb,
        }
    if needed_gb <= ram_gb * 0.55:
        return {
            "fit": "recommended" if size_gb <= 2.2 else "compatible",
            "fit_label": f"Recommended · {cpu_vendor} CPU" if size_gb <= 2.2 else f"Compatible · {cpu_vendor} CPU",
            "speed": "Fast" if size_gb <= 1.2 else "Medium",
            "reason": f"Runs comfortably on your {cpu_vendor} CPU & {ram_gb:.0f} GB RAM (needs ~{needed_gb:.1f} GB).",
            "needed_gb": needed_gb,
        }
    if needed_gb <= ram_gb * 0.78:
        return {
            "fit": "tight",
            "fit_label": "Tight · Slower",
            "speed": "Slow",
            "reason": f"Needs ~{needed_gb:.1f} GB out of {ram_gb:.0f} GB RAM — close heavy browser tabs first.",
            "needed_gb": needed_gb,
        }
    return {
        "fit": "too_heavy",
        "fit_label": "Too heavy for this PC",
        "speed": "Not recommended",
        "reason": f"Needs ~{needed_gb:.1f} GB memory, which exceeds your {ram_gb:.0f} GB RAM / {vram_gb:.0f} GB VRAM.",
        "needed_gb": needed_gb,
    }
