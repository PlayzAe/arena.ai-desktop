# Arena Desktop web backend, part 13 of 13: developer & offline tools.
# Local offline models (Ollama auto-scan & one-click start), built-in
# cross-platform terminal, and Git / GitHub workspace status inspection.
#
# Not a standalone module: arena/web/app.py runs the parts in order
# inside its own namespace, so names from earlier parts are in scope.

import shutil
import subprocess

from arena import hardware as _hardware
from arena import local_models as _local_models
from arena import skills as _skills
from arena import terminal as _terminal


# ---------- Hardware Scanner ----------

@app.route("/api/hardware")
def api_hardware():
    """Return detected CPU, RAM, GPU(s), VRAM, and recommended local LLM tier."""
    return jsonify(_hardware.detect_hardware(force=request.args.get("force") == "1"))


# ---------- Live Context Breakdown (Messages / Memory / MCP / Local n_ctx) ----------

def _query_local_context_limit() -> tuple[int, str]:
    """Query actual live context window from llama-server /props or Ollama /api/show when active."""
    import urllib.request as _ureq
    # 1. Standalone llama-server (Hugging Face GGUF)
    if _local_models.probe_llama_server(timeout=0.5):
        try:
            with _ureq.urlopen(f"{_local_models.LLAMA_BASE}/props", timeout=1.0) as r:
                props = json.loads(r.read().decode("utf-8", errors="replace"))
                n_ctx = int((props.get("default_generation_settings") or {}).get("n_ctx") or 0)
                if n_ctx > 0:
                    return n_ctx, "Local GGUF (llama-server)"
        except Exception:
            pass
        return 4096, "Local GGUF (llama-server)"
    # 2. Ollama running
    running, live = _local_models.probe_ollama_running(timeout=0.5)
    if running and live:
        try:
            name = live[0]["id"]
            req = _ureq.Request(
                f"{_local_models.OLLAMA_BASE}/api/show",
                data=json.dumps({"name": name}).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with _ureq.urlopen(req, timeout=1.5) as r:
                info = json.loads(r.read().decode("utf-8", errors="replace"))
                mi = info.get("model_info") if isinstance(info.get("model_info"), dict) else {}
                for k, v in mi.items():
                    if k.endswith("context_length") and isinstance(v, (int, float)) and v > 0:
                        return int(v), f"Ollama ({name})"
        except Exception:
            pass
    return 128_000, "Cloud model estimate"


def _auto_compact_limit_tokens(setting: str, model_limit: int) -> int:
    """Resolve auto_compact_at ('auto', '128k', '256k', '500k', '1m', '5m') to a token threshold."""
    s = str(setting or "auto").strip().lower()
    table = {
        "60k": 60_000,
        "80k": 80_000,
        "120k": 120_000,
        "128k": 128_000,
        "256k": 256_000,
        "500k": 500_000,
        "1m": 1_000_000,
        "5m": 5_000_000,
    }
    if s in table:
        return table[s]
    # Auto: 85% of the active model's real window
    return max(2048, int(model_limit * 0.85))


def _active_messages_after_compact(chat: Optional[dict]) -> tuple[list, int]:
    """Return messages after the most recent compact marker + pending_digest chars."""
    if not isinstance(chat, dict):
        return [], 0
    msgs = list(chat.get("messages") or [])
    last_compact = -1
    for i, m in enumerate(msgs):
        if isinstance(m, dict) and m.get("compact"):
            last_compact = i
    digest_chars = len(str(chat.get("pending_digest") or ""))
    if last_compact >= 0:
        return msgs[last_compact + 1:], digest_chars
    return msgs, digest_chars


def _compute_context_breakdown(chat_id: Optional[str] = None) -> dict:
    chat = _load_chat(chat_id) if (chat_id and _validate_chat_id(chat_id)) else None
    ws = Path((chat or {}).get("workspace") or _chosen_ws() or _workspace_dir())

    active_msgs, digest_chars = _active_messages_after_compact(chat)
    msg_chars = _history_chars(active_msgs) + digest_chars
    messages_tokens = msg_chars // 4

    mem_files = []
    mem_chars = 0
    if _memory_enabled():
        g = _read_memory_file(GLOBAL_MEMORY_FILE, 25_000)
        if g:
            mem_chars += len(g)
            mem_files.append({"name": "memory.md (global)", "chars": len(g)})
        if ws and ws.exists():
            a = _read_memory_file(ws / "AGENTS.md", 15_000)
            if a:
                mem_chars += len(a)
                mem_files.append({"name": "AGENTS.md", "chars": len(a)})
            p = _read_memory_file(ws / MEMORY_FILE_NAME, 25_000)
            if p:
                mem_chars += len(p)
                mem_files.append({"name": "MEMORY.md (project)", "chars": len(p)})
    memory_tokens = mem_chars // 4

    # Real MCP tool schema tokens (from live connected servers) + deferred enabled servers
    mcp_enabled = 0
    mcp_live_tools = 0
    mcp_live_chars = 0
    mcp_deferred_servers = 0
    mcp_list = []
    try:
        configured = connectors.configured_servers() or {}
        live_tools = {}
        try:
            live_tools = connectors.active_tools() if hasattr(connectors, "active_tools") else {}
        except Exception:
            live_tools = {}
        if not live_tools:
            try:
                status_rows = connectors.status() or []
                for row in status_rows:
                    if not isinstance(row, dict):
                        continue
                    nm = str(row.get("name") or "")
                    if row.get("enabled"):
                        mcp_enabled += 1
                        tools_arr = row.get("tools") if isinstance(row.get("tools"), list) else []
                        if tools_arr:
                            mcp_live_tools += len(tools_arr)
                            t_chars = sum(len(json.dumps(t, ensure_ascii=False)) for t in tools_arr)
                            mcp_live_chars += t_chars
                            mcp_list.append({"name": nm, "tools": len(tools_arr), "active": True})
                        else:
                            mcp_deferred_servers += 1
                            mcp_list.append({"name": nm, "tools": 0, "active": False})
            except Exception:
                for nm, srv in configured.items():
                    if srv.get("enabled"):
                        mcp_enabled += 1
                        mcp_deferred_servers += 1
                        mcp_list.append({"name": nm, "tools": 0, "active": False})
        else:
            for nm, srv in configured.items():
                if srv.get("enabled"):
                    mcp_enabled += 1
            for alias, entry in live_tools.items():
                mcp_live_tools += 1
                mcp_live_chars += len(json.dumps(entry, ensure_ascii=False))
    except Exception:
        pass
    # Real live MCP tool schemas + compact passive headers for deferred servers (~80 tok each)
    mcp_tokens = (mcp_live_chars // 4) + (mcp_deferred_servers * 80)

    # Real enabled Skills index tokens (passive frontmatter index, ~25-40 tokens per enabled skill)
    enabled_skills = _skills.list_skills(workspace=ws, include_disabled=False)
    skills_index_chars = sum(len(s.get("name", "")) + len(s.get("description", "")) + 12 for s in enabled_skills)
    skills_tokens = skills_index_chars // 4
    skills_deferred_tokens = sum(int(s.get("tokens_est") or 0) for s in enabled_skills)

    # Real system prompt & system tools tokens
    has_tools_guide = bool((chat or {}).get("tools_guide") or _chosen_ws())
    try:
        sys_tools_chars = len(getattr(agent, "TOOLS_GUIDE", "") or "") if has_tools_guide else 0
    except Exception:
        sys_tools_chars = 1400 if has_tools_guide else 0
    system_tools_tokens = sys_tools_chars // 4
    system_prompt_tokens = 220

    cfg = load_config()
    own_active = (providers.onboarding() == "own") or ((chat or {}).get("source") == "byok")
    hw_limit, hw_label = _query_local_context_limit() if own_active else (128_000, "Arena / Cloud window")
    auto_setting = str(cfg.get("auto_compact_at") or "auto").lower()
    user_cap = {
        "128k": 128_000, "256k": 256_000, "500k": 500_000, "1m": 1_000_000, "5m": 5_000_000,
    }.get(auto_setting)
    # Honor the user's explicit context/auto-compact target in percentage calculation
    # while still disclosing the local llama-server / Ollama hardware n_ctx cleanly.
    if user_cap:
        limit_tokens = user_cap
        source_label = f"{hw_label} · hw ctx {hw_limit / 1000:.1f}K" if own_active and hw_limit < user_cap else hw_label
    else:
        limit_tokens = hw_limit
        source_label = hw_label
    auto_compact_limit = _auto_compact_limit_tokens(auto_setting, limit_tokens)

    total_used = (
        messages_tokens + memory_tokens + mcp_tokens + skills_tokens
        + system_tools_tokens + system_prompt_tokens
    )
    free_tokens = max(0, limit_tokens - total_used)
    pct_used = min(100.0, round((total_used / max(1, limit_tokens)) * 100.0, 1))

    compacted_at = None
    compacted_from = None
    if isinstance(chat, dict):
        for m in reversed(chat.get("messages") or []):
            if isinstance(m, dict) and m.get("compact"):
                compacted_at = m.get("compacted_at") or chat.get("updated_at")
                compacted_from = m.get("from_tokens")
                break

    return {
        "chat_id": chat_id or "",
        "limit_tokens": limit_tokens,
        "auto_compact_limit": auto_compact_limit,
        "source_label": source_label,
        "total_tokens": total_used,
        "free_tokens": free_tokens,
        "pct_used": pct_used,
        "auto_compact_at": auto_setting,
        "should_auto_compact": bool(active_msgs and total_used >= auto_compact_limit),
        "compacted_at": compacted_at,
        "compacted_from_tokens": compacted_from,
        "breakdown": {
            "messages": messages_tokens,
            "mcp": mcp_tokens,
            "system_tools": system_tools_tokens,
            "memory": memory_tokens,
            "skills": skills_tokens,
            "system": system_prompt_tokens,
            "skills_deferred": skills_deferred_tokens,
        },
        "counts": {
            "memory_files": len(mem_files),
            "mcp_servers": mcp_enabled,
            "mcp_tools": mcp_live_tools,
            "skills": len(enabled_skills),
        },
        "memory_files": mem_files,
        "mcp_servers": mcp_list,
        "skills": [{"slug": s["slug"], "name": s["name"], "tokens_est": s["tokens_est"]} for s in enabled_skills],
    }


@app.route("/api/context")
@app.route("/api/chats/<chat_id>/context")
def api_chat_context(chat_id=None):
    return jsonify(_compute_context_breakdown(chat_id))


@app.route("/api/chats/<chat_id>/pin", methods=["POST"])
def api_chat_pin(chat_id):
    if not _validate_chat_id(chat_id):
        return jsonify({"ok": False, "error": "Invalid chat id."}), 400
    chat = _load_chat(chat_id)
    if not chat:
        return jsonify({"ok": False, "error": "Chat not found."}), 404
    data = request.get_json(silent=True) or {}
    pinned = bool(data.get("pinned")) if "pinned" in data else (not bool(chat.get("pinned")))
    chat["pinned"] = pinned
    try:
        write_private(CHATS_DIR / chat_id / "chat.json", json.dumps(chat, ensure_ascii=False, indent=2))
    except OSError as e:
        return jsonify({"ok": False, "error": str(e)}), 500
    return jsonify({"ok": True, "id": chat_id, "pinned": pinned})


# ---------- Local Offline Models (Ollama / GGUF) ----------

@app.route("/api/local-models")
def api_local_models():
    """Scan this PC for installed offline runtimes (Ollama) and local models."""
    return jsonify(_local_models.discover_local_models())


@app.route("/api/local-models/start", methods=["POST"])
def api_local_models_start():
    """Start the local Ollama daemon in the background (no console window)."""
    res = _local_models.start_ollama(wait_seconds=12.0)
    return jsonify(res), (200 if res.get("ok") else 400)


@app.route("/api/local-models/activate", methods=["POST"])
def api_local_models_activate():
    """Start Ollama if needed and register its local models as an offline provider."""
    data = request.get_json(silent=True) or {}
    res = _local_models.activate_ollama_provider(start_if_needed=data.get("start", True) is not False)
    if not res.get("ok"):
        return jsonify(res), 400
    if data.get("switch_to_own"):
        providers.set_onboarding("own")
    return jsonify(res)


@app.route("/api/local-models/job")
def api_local_models_job():
    """Return live progress for a Hugging Face .gguf download or llama-server setup job."""
    st = _local_models.job_status()
    return jsonify(st)


@app.route("/api/local-models/cancel", methods=["POST"])
def api_local_models_cancel():
    _local_models.cancel_job()
    return jsonify({"ok": True})


@app.route("/api/local-models/stop", methods=["POST"])
def api_local_models_stop():
    """Unload the running model and give its memory back."""
    _local_models.stop_llama_server()
    return jsonify({"ok": True})


@app.route("/api/local-models/file/<name>", methods=["DELETE"])
def api_local_models_delete(name):
    res = _local_models.delete_model(name)
    return jsonify(res), (200 if res.get("ok") else 400)


@app.route("/api/local-models/search")
def api_local_models_search():
    """Search Hugging Face GGUF models live and score each result against THIS PC's hardware."""
    q = str(request.args.get("q") or "").strip()
    try:
        lim = int(request.args.get("limit") or 10)
    except ValueError:
        lim = 10
    res = _local_models.search_hf_gguf_models(q, limit=lim)
    return jsonify(res), (200 if res.get("ok") else 400)


@app.route("/api/local-models/download", methods=["POST"])
def api_local_models_download():
    """Download a curated Hugging Face .gguf model (or direct HF URL), install llama-server if needed, and launch it."""
    data = request.get_json(silent=True) or {}
    res = _local_models.start_hf_download_and_run(
        catalog_id=data.get("catalog_id"),
        url=data.get("url"),
        switch_to_own=data.get("switch_to_own", True) is not False,
    )
    return jsonify(res), (200 if res.get("ok") else 400)


@app.route("/api/local-models/run-gguf", methods=["POST"])
def api_local_models_run_gguf():
    """Point Arena Desktop at any .gguf file on this PC — auto-installs llama-server if needed and runs it."""
    data = request.get_json(silent=True) or {}
    path = str(data.get("path") or "").strip()
    res = _local_models.start_gguf_file_job(path, switch_to_own=data.get("switch_to_own", True) is not False)
    return jsonify(res), (200 if res.get("ok") else 400)


@app.route("/api/local-models/pick-gguf", methods=["POST"])
def api_local_models_pick_gguf():
    """Open a native OS file picker filtered to *.gguf so non-technical users can point to a downloaded model."""
    chosen = ""
    if os.name == "nt":
        ps = (
            "Add-Type -AssemblyName System.Windows.Forms; "
            "$d = New-Object System.Windows.Forms.OpenFileDialog; "
            "$d.Title = 'Select a Hugging Face .gguf AI model file'; "
            "$d.Filter = 'GGUF AI Models (*.gguf)|*.gguf|All Files (*.*)|*.*'; "
            "if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $d.FileName }"
        )
        try:
            r = subprocess.run(
                ["powershell.exe", "-NoProfile", "-STA", "-Command", ps],
                capture_output=True, text=True, timeout=120,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0x08000000),
            )
            chosen = (r.stdout or "").strip()
        except Exception:
            chosen = ""
    else:
        for cmd in (
            ["zenity", "--file-selection", "--title=Select a .gguf AI model file", "--file-filter=GGUF models | *.gguf"],
            ["kdialog", "--getopenfilename", str(Path.home()), "*.gguf|GGUF models"],
        ):
            if shutil.which(cmd[0]):
                try:
                    r = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
                    chosen = (r.stdout or "").strip()
                    break
                except Exception:
                    pass
    if not chosen:
        return jsonify({"ok": False, "cancelled": True})
    return jsonify({"ok": True, "path": chosen})


# ---------- Git & GitHub Workspace Awareness ----------

def _normalize_github_url(remote_url: str) -> Optional[str]:
    u = (remote_url or "").strip()
    if not u:
        return None
    if u.startswith("git@github.com:"):
        slug = u[len("git@github.com:"):].removesuffix(".git").strip("/")
        return f"https://github.com/{slug}" if slug else None
    if "github.com/" in u:
        idx = u.find("github.com/")
        slug = u[idx + len("github.com/"):].removesuffix(".git").strip("/")
        return f"https://github.com/{slug}" if slug else None
    return None


def _find_git():
    """git, also when only GitHub Desktop brought it along."""
    git_bin = shutil.which("git")
    if not git_bin and os.name == "nt":
        # Check common GitHub Desktop / Git for Windows locations
        for cand in (
            Path(os.environ.get("ProgramFiles", "")) / "Git" / "cmd" / "git.exe",
            Path(os.environ.get("LOCALAPPDATA", "")) / "GitHubDesktop",
        ):
            if cand.is_file():
                git_bin = str(cand)
                break
            if cand.is_dir():
                matches = sorted(cand.glob("app-*/resources/app/git/cmd/git.exe"), reverse=True)
                if matches:
                    git_bin = str(matches[0])
                    break
    return git_bin


def _workspace_git_info(folder: Path) -> dict:
    base = {
        "is_repo": False,
        "branch": "",
        "dirty": False,
        "changed_files": 0,
        "ahead": 0,
        "behind": 0,
        "remote_url": "",
        "github_url": None,
        "repo_name": "",
        "folder": str(folder),
    }
    if not folder or not folder.exists():
        return base
    git_bin = _find_git()
    if not git_bin:
        return base

    def _run(*args: str) -> tuple[int, str]:
        kw = {}
        if os.name == "nt":
            kw["creationflags"] = getattr(subprocess, "CREATE_NO_WINDOW", 0x08000000)
        try:
            r = subprocess.run(
                [git_bin, *args],
                cwd=str(folder),
                capture_output=True,
                text=True,
                timeout=3,
                **kw,
            )
            return r.returncode, (r.stdout or "").strip()
        except Exception:
            return 1, ""

    rc, inside = _run("rev-parse", "--is-inside-work-tree")
    if rc != 0 or inside.lower() != "true":
        return base

    base["is_repo"] = True
    rc_b, branch = _run("rev-parse", "--abbrev-ref", "HEAD")
    if rc_b == 0 and branch:
        if branch == "HEAD":
            _, short_sha = _run("rev-parse", "--short", "HEAD")
            base["branch"] = f"detached@{short_sha}" if short_sha else "HEAD"
        else:
            base["branch"] = branch

    rc_s, porcelain = _run("status", "--porcelain")
    if rc_s == 0:
        lines = [ln for ln in porcelain.splitlines() if ln.strip()]
        base["changed_files"] = len(lines)
        base["dirty"] = len(lines) > 0

    rc_r, remote = _run("remote", "get-url", "origin")
    if rc_r == 0 and remote:
        base["remote_url"] = remote
        gh = _normalize_github_url(remote)
        if gh:
            base["github_url"] = gh
            base["repo_name"] = gh.replace("https://github.com/", "")

    rc_ab, counts = _run("rev-list", "--left-right", "--count", "@{u}...HEAD")
    if rc_ab == 0 and counts:
        parts = counts.split()
        if len(parts) == 2 and parts[0].isdigit() and parts[1].isdigit():
            base["behind"] = int(parts[0])
            base["ahead"] = int(parts[1])
    return base


@app.route("/api/workspace/git")
def api_workspace_git():
    """Return Git branch, dirty state, and GitHub remote info for the current workspace."""
    ws = _chosen_ws() or _workspace_dir()
    return jsonify(_workspace_git_info(Path(ws)))


def _git(git_bin, args, cwd, timeout=600):
    """Run git without a window or a hidden password question. Returns (ok, output)."""
    kw = {"creationflags": 0x08000000} if os.name == "nt" else {}
    try:
        r = subprocess.run([git_bin, *args], cwd=str(cwd), capture_output=True, text=True, encoding="utf-8", errors="replace",
                           timeout=timeout, env=dict(os.environ, GIT_TERMINAL_PROMPT="0"), **kw)
    except (OSError, subprocess.TimeoutExpired) as e:
        return False, str(e)
    return r.returncode == 0, ((r.stdout or "") + (r.stderr or "")).strip()


@app.route("/api/coding/copy", methods=["POST"])
def api_coding_copy():
    """Bring a GitHub repository, or one pull request of it, into a folder on this PC.
    A copy that is already there is updated. Work the user hasn't saved in git is never overwritten."""
    data = request.get_json(silent=True) or {}
    repo, number = str(data.get("repo") or ""), data.get("pr")
    if not re.fullmatch(r"\w[\w.-]*/[\w.-]+", repo) or not (number is None or isinstance(number, int) and number > 0):
        return jsonify({"error": "That isn't a GitHub repository."}), 400
    base = Path(str(data.get("path") or "")).expanduser()
    if not base.is_absolute() or not base.is_dir():
        return jsonify({"error": "Pick a folder on this PC first."}), 400
    git_bin = _find_git()
    if not git_bin:
        return jsonify({"error": "Git isn't installed on this PC. Get it from git-scm.com, then try again.", "code": "no_git"}), 400
    url, short = f"https://github.com/{repo}.git", repo.split("/")[1]

    def is_copy(folder):
        ok, out = _git(git_bin, ["remote", "get-url", "origin"], folder, 20) if (folder / ".git").exists() else (False, "")
        return ok and re.sub(r"\.git$", "", out.strip().lower().replace("\\", "/")).endswith(repo.lower())

    target = base if is_copy(base) else base / short
    if not is_copy(target):
        if target.exists() and any(target.iterdir()):
            return jsonify({"error": f"There's already a different folder called {short} there. Pick another place."}), 409
        ok, out = _git(git_bin, ["clone", url, str(target)], base)
        if not ok:
            hint = " If it's private, sign in to GitHub once in GitHub Desktop or with git." if re.search(r"not found|auth|403|username", out, re.I) else ""
            return jsonify({"error": f"GitHub didn't hand over {repo}.{hint}", "detail": out[-600:]}), 502
    ok, out = _git(git_bin, ["status", "--porcelain"], target, 60)
    if out.strip():
        return jsonify({"error": f"You have unsaved changes in {target}. Commit them first, so nothing gets lost.", "folder": str(target)}), 409
    if number:
        ok, out = _git(git_bin, ["fetch", "origin", f"pull/{number}/head"], target)
        ok, out = _git(git_bin, ["checkout", "-B", f"arena/pr-{number}", "FETCH_HEAD"], target, 120) if ok else (ok, out)
    else:
        ok, out = _git(git_bin, ["pull", "--ff-only"], target)
    if not ok:
        return jsonify({"error": "Git couldn't bring the changes over.", "detail": out[-600:]}), 502
    return jsonify({"ok": True, "folder": str(target), "runs": _project_runner(target) is not None})


@app.route("/api/workspace/git/changes")
def api_workspace_git_changes():
    """Return modified/untracked files and optional file diff for the side-panel Changes view."""
    ws = Path(_chosen_ws() or _workspace_dir())
    rel = str(request.args.get("path") or "").strip()
    info = _workspace_git_info(ws)
    if not info.get("is_repo"):
        return jsonify({"ok": True, "is_repo": False, "files": [], "diff": ""})
    git_bin = _find_git()
    if not git_bin:
        return jsonify({"ok": True, "is_repo": False, "files": [], "diff": ""})

    kw = {"creationflags": getattr(subprocess, "CREATE_NO_WINDOW", 0x08000000)} if os.name == "nt" else {}
    files = []
    try:
        r = subprocess.run(
            [git_bin, "-c", "core.quotepath=false", "status", "--porcelain"],
            cwd=str(ws), capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=4, **kw,
        )
        for ln in (r.stdout or "").splitlines():
            if len(ln) >= 4:
                code = ln[:2].strip() or "M"
                fpath = ln[3:].strip().strip('"')
                files.append({"status": code, "path": fpath})
    except Exception:
        pass

    diff_text = ""
    image_info = None
    if rel:
        target = (ws / rel).resolve()
        if ws.resolve() not in target.parents:
            return jsonify({"ok": False, "error": "That file is outside the project folder."}), 403
        ext = target.suffix.lower()
        if ext in (".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".svg") and target.is_file():
            try:
                raw_bytes = target.read_bytes()
                if len(raw_bytes) <= 4_000_000:
                    mime = {
                        ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
                        ".webp": "image/webp", ".gif": "image/gif", ".bmp": "image/bmp", ".svg": "image/svg+xml",
                    }.get(ext, "image/png")
                    w_px, h_px = None, None
                    if ext != ".svg":
                        try:
                            from PIL import Image
                            with Image.open(io.BytesIO(raw_bytes)) as im:
                                w_px, h_px = im.size
                        except Exception:
                            pass
                    image_info = {
                        "data_url": f"data:{mime};base64,{base64.b64encode(raw_bytes).decode('ascii')}",
                        "width": w_px,
                        "height": h_px,
                        "size_bytes": len(raw_bytes),
                    }
            except Exception:
                pass
        else:
            try:
                r = subprocess.run(
                    [git_bin, "-c", "core.quotepath=false", "diff", "--", rel],
                    cwd=str(ws), capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=5, **kw,
                )
                diff_text = (r.stdout or "")[:40_000]
                if not diff_text:
                    r2 = subprocess.run(
                        [git_bin, "-c", "core.quotepath=false", "diff", "--cached", "--", rel],
                        cwd=str(ws), capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=5, **kw,
                    )
                    diff_text = (r2.stdout or "")[:40_000]
                if not diff_text and target.is_file() and target.stat().st_size <= 120_000:
                    # Untracked text file: show synthetic + lines like GitHub Desktop
                    txt = target.read_text(encoding="utf-8", errors="replace")[:20_000]
                    diff_text = f"--- /dev/null\n+++ b/{rel}\n@@ -0,0 +1,{len(txt.splitlines())} @@\n" + "\n".join("+" + l for l in txt.splitlines()[:300])
            except Exception:
                diff_text = ""
    return jsonify({
        "ok": True,
        "is_repo": True,
        "branch": info.get("branch", ""),
        "files": files[:200],
        "diff": diff_text,
        "image": image_info,
    })


# ---------- Installable Agent Skills (SKILL.md) ----------
# Note: GET/POST /api/skills lives in byok.py and returns enriched skills from arena.skills.


@app.route("/api/skills/<slug>", methods=["GET", "PATCH", "DELETE"])
def api_skill_item(slug):
    ws = _chosen_ws() or _workspace_dir()
    if request.method == "GET":
        sk = _skills.get_skill(slug, workspace=Path(ws) if ws else None)
        if not sk:
            return jsonify({"ok": False, "error": "Skill not found."}), 404
        return jsonify({"ok": True, "skill": sk})
    if request.method == "PATCH":
        data = request.get_json(silent=True) or {}
        res = _skills.update_skill(
            slug,
            enabled=bool(data["enabled"]) if "enabled" in data else None,
            name=str(data["name"]) if "name" in data else None,
        )
        return jsonify(res), (200 if res.get("ok") else 404)
    res = _skills.delete_skill(slug)
    return jsonify(res), (200 if res.get("ok") else 400)


@app.route("/api/skills/import", methods=["POST"])
def api_skills_import():
    if request.files and "file" in request.files:
        f = request.files["file"]
        raw = f.read().decode("utf-8", errors="replace")
        res = _skills.import_skill(content=raw, name=request.form.get("name") or "", filename=f.filename or "SKILL.md")
    else:
        data = request.get_json(silent=True) or {}
        res = _skills.import_skill(
            content=str(data.get("content") or ""),
            name=str(data.get("name") or ""),
            filename=str(data.get("filename") or ""),
            source_path=str(data.get("path") or ""),
        )
    return jsonify(res), (200 if res.get("ok") else 400)


@app.route("/api/skills/look", methods=["POST"])
def api_skills_look():
    """Read a SKILL.md from a GitHub link and hand it back. Nothing is installed until the user says so."""
    url = str((request.get_json(silent=True) or {}).get("url") or "").strip()
    m = re.fullmatch(r"https://github\.com/([\w.-]+)/([\w.-]+?)(?:\.git)?/?(?:(?:tree|blob)/([\w.-]+)/?([\w./ -]*))?", url)
    if not m or ".." in url:
        return jsonify({"error": "Paste a link to a repository, folder or SKILL.md on github.com."}), 400
    owner, repo, ref, path = m.group(1), m.group(2), m.group(3) or "HEAD", (m.group(4) or "").strip("/")
    tries = [path] if path.lower().endswith(".md") else [f"{path}/SKILL.md".strip("/"), f"skills/{repo}/SKILL.md"]
    for rel in tries:
        try:
            r = requests.get(f"https://raw.githubusercontent.com/{owner}/{repo}/{ref}/{urllib.parse.quote(rel)}", timeout=15)
        except requests.RequestException as e:
            return jsonify({"error": f"GitHub can't be reached: {type(e).__name__}"}), 502
        if r.status_code == 200 and len(r.content) <= 200_000:
            return jsonify({"ok": True, "content": r.text, "filename": f"{owner}/{repo}"})
    return jsonify({"error": "There's no SKILL.md at that link. Open the skill's own folder on GitHub and copy that link."}), 404


@app.route("/api/skills/pick", methods=["POST"])
def api_skills_pick():
    """Open a native OS file picker for SKILL.md files."""
    chosen = ""
    if os.name == "nt":
        ps = (
            "Add-Type -AssemblyName System.Windows.Forms; "
            "$d = New-Object System.Windows.Forms.OpenFileDialog; "
            "$d.Title = 'Select a SKILL.md file to install'; "
            "$d.Filter = 'Skill Markdown (*.md)|*.md|All Files (*.*)|*.*'; "
            "if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $d.FileName }"
        )
        try:
            r = subprocess.run(
                ["powershell.exe", "-NoProfile", "-STA", "-Command", ps],
                capture_output=True, text=True, timeout=120,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0x08000000),
            )
            chosen = (r.stdout or "").strip()
        except Exception:
            chosen = ""
    else:
        for cmd in (
            ["zenity", "--file-selection", "--title=Select SKILL.md", "--file-filter=Markdown | *.md"],
            ["kdialog", "--getopenfilename", str(Path.home()), "*.md|Markdown files"],
        ):
            if shutil.which(cmd[0]):
                try:
                    r = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
                    chosen = (r.stdout or "").strip()
                    break
                except Exception:
                    pass
    if not chosen:
        return jsonify({"ok": False, "cancelled": True})
    res = _skills.import_skill(source_path=chosen)
    return jsonify(res), (200 if res.get("ok") else 400)


# ---------- Free Academic Paper Search (OpenAlex + Crossref, zero API key) ----------

@app.route("/api/research/papers")
def api_research_papers():
    q = str(request.args.get("q") or "").strip()
    limit = request.args.get("limit", "6")
    try:
        n = int(limit)
    except ValueError:
        n = 6
    res = _skills.search_academic_papers(q, limit=n)
    return jsonify(res), (200 if res.get("ok") else 400)


# ---------- Built-in Cross-Platform Terminal ----------

@app.route("/api/consoles", methods=["GET", "POST"])
def api_consoles():
    """GET: the shells this PC has and the open ones. POST {shell, cols, rows}: open one in the current folder."""
    have = _terminal.shells()
    if request.method == "POST":
        data = request.get_json(silent=True) or {}
        shell = next((s for s in have if s["id"] == data.get("shell")), None)
        if shell is None:
            return jsonify({"error": "That shell isn't on this PC."}), 400
        if len(_terminal.CONSOLES) >= 12:
            return jsonify({"error": "Close a terminal first. Twelve are open."}), 409
        cwd = _chosen_ws()
        try:
            console = _terminal.Console(shell, str(cwd if cwd and Path(cwd).is_dir() else Path.home()),
                                        *_console_size(data))
        except Exception as e:  # noqa: BLE001
            LOG.exception("could not open a console")
            return jsonify({"error": f"{shell['name']} didn't open: {e}"}), 500
        _terminal.CONSOLES[console.id] = console
        return jsonify({"ok": True, "id": console.id, "cwd": console.cwd})
    return jsonify({"shells": [{"id": s["id"], "name": s["name"]} for s in have],
                    "open": [{"id": c.id, "shell": c.shell} for c in _terminal.CONSOLES.values() if c.alive]})


def _console_size(data):
    size = []
    for key, low, high, default in (("cols", 20, 500, 100), ("rows", 4, 200, 24)):
        value = data.get(key)
        size.append(max(low, min(high, value)) if isinstance(value, int) else default)
    return size


@app.route("/api/consoles/<cid>", methods=["GET", "POST", "DELETE"])
def api_console(cid):
    """GET: its output as it comes. POST {data} types into it, {cols, rows} resizes it. DELETE closes it."""
    console = _terminal.CONSOLES.get(cid)
    if console is None:
        return jsonify({"error": "This terminal is closed."}), 404
    if request.method == "DELETE":
        _terminal.CONSOLES.pop(cid, None)
        console.close()
        return jsonify({"ok": True})
    if request.method == "POST":
        data = request.get_json(silent=True) or {}
        if not console.alive:
            return jsonify({"error": "This terminal is closed."}), 409
        if isinstance(data.get("data"), str):
            console.write(data["data"][:100_000])
        if "cols" in data:
            console.resize(*_console_size(data))
        return jsonify({"ok": True})
    q, past = console.subscribe()

    def gen():
        try:
            if past:
                yield f"data: {json.dumps({'v': past})}\n\n"
            while console.alive or not q.empty():
                try:
                    text = q.get(timeout=20)
                except queue.Empty:
                    yield ": still here\n\n"
                    continue
                if text is None:
                    break
                yield f"data: {json.dumps({'v': text})}\n\n"
            yield f"data: {json.dumps({'end': True})}\n\n"
        finally:
            console.unsubscribe(q)

    return Response(gen(), mimetype="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@app.route("/api/terminal/start", methods=["POST"])
def api_terminal_start():
    data = request.get_json(silent=True) or {}
    ws = _chosen_ws() or _workspace_dir()
    shell = data.get("shell") if isinstance(data.get("shell"), str) else None
    sess = _terminal.TERMINAL.get_or_start(Path(ws), shell=shell)
    return jsonify({"ok": True, "session": sess.info()})


@app.route("/api/terminal/reset", methods=["POST"])
def api_terminal_reset():
    data = request.get_json(silent=True) or {}
    ws = _chosen_ws() or _workspace_dir()
    shell = data.get("shell") if isinstance(data.get("shell"), str) else None
    sess = _terminal.TERMINAL.reset(Path(ws), shell=shell)
    return jsonify({"ok": True, "session": sess.info()})


@app.route("/api/terminal/input", methods=["POST"])
def api_terminal_input():
    data = request.get_json(silent=True) or {}
    text = data.get("data")
    if not isinstance(text, str):
        return jsonify({"ok": False, "error": "Terminal input must be a string."}), 400
    if len(text) > 16384:
        return jsonify({"ok": False, "error": "Terminal input too large."}), 400
    ws = _chosen_ws() or _workspace_dir()
    sess = _terminal.TERMINAL.get_or_start(Path(ws))
    ok = sess.write(text)
    return jsonify({"ok": ok, "session": sess.info()}), (200 if ok else 409)


@app.route("/api/terminal/interrupt", methods=["POST"])
def api_terminal_interrupt():
    sess = _terminal.TERMINAL.current()
    if sess is None:
        return jsonify({"ok": False, "error": "No active terminal session."}), 404
    ok = sess.interrupt()
    return jsonify({"ok": ok})


@app.route("/api/terminal/stream")
def api_terminal_stream():
    ws = _chosen_ws() or _workspace_dir()
    sess = _terminal.TERMINAL.get_or_start(Path(ws))
    q, backlog = sess.subscribe()

    def gen():
        try:
            yield f"data: {json.dumps({'type': 'meta', 'session': sess.info()})}\n\n"
            if backlog:
                yield f"data: {json.dumps({'type': 'output', 'data': ''.join(backlog)})}\n\n"
            while True:
                try:
                    ev = q.get(timeout=20.0)
                    yield f"data: {json.dumps(ev)}\n\n"
                    if ev.get("type") == "exit":
                        break
                except queue.Empty:
                    yield ": keepalive\n\n"
                    if not sess.alive:
                        break
        finally:
            sess.unsubscribe(q)

    return Response(gen(), mimetype="text/event-stream",
                    headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
