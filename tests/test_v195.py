"""Tests for v1.9.5 fixes: MCP WinError 267 & HTTP errors, Steam Blender / Unreal Engine,
Arena.ai local MCP support without a workspace folder, and Arena.ai Merge mode (#24)."""

import http.server
import json
import os
import re
import threading
from pathlib import Path

import pytest

from arena import connectors, contracts, models, permissions, workspace
from arena.tools.mcp import McpHttpClient, McpStdioClient


_STREAM_LINE = re.compile(r"^[ab][0-9a-k]:")


class _FakeClient:
    def __init__(self):
        self.cookie_str = "arena-auth-prod-v1.0=base64-x"
        self.eval_id = None
        self.sources = []
        self.active_mode = "battle"
        self.active_modality = "chat"

    def get_me(self):
        return {"email": "t@e.st"}, None

    def sync_cookies(self):
        pass


class _FakeResp:
    def __init__(self, lines=(), status=200, text="", finish=True):
        lines = list(lines)
        streamed = [line for line in lines if _STREAM_LINE.match(line)]
        if finish and status == 200 and streamed and not any(line[1:3] == "d:" for line in streamed):
            for lane in sorted({line[0] for line in streamed}):
                lines.append(lane + 'd:{"finishReason":"stop"}')
        self.status_code, self._lines, self._text, self.error = status, lines, text, None
        self.headers = {}

    def iter_text(self):
        for line in self._lines:
            yield line + "\n"

    @property
    def text(self):
        return self._text


def _events(resp):
    return [json.loads(chunk[6:]) for chunk in resp.get_data(as_text=True).split("\n\n") if chunk.startswith("data: ")]


@pytest.fixture
def arena_web(tmp_path, monkeypatch):
    import arena.web.app as appmod

    cfg = {"pacing": False}
    monkeypatch.setattr(appmod, "load_config", lambda: dict(cfg))
    monkeypatch.setattr(appmod, "save_config", lambda c: cfg.update(c))
    monkeypatch.setattr(appmod, "_own_mode", lambda: False)
    monkeypatch.setattr(appmod, "_STATUS_CACHE", {"at": float("inf"), "note": ""})
    catalog = [
        {"id": "max-router", "name": "Arena Max", "arena": "text", "org": "boss-bandit",
         "provider": "boss-bandit", "is_router": True, "user_selectable": True,
         "capabilities": {"inputCapabilities": {"text": True}, "outputCapabilities": {"text": True}}},
        {"id": "m1", "name": "Model One", "arena": "text", "org": "test", "user_selectable": True,
         "capabilities": {"inputCapabilities": {"text": True},
                          "outputCapabilities": {"text": True, "web": True, "search": True}}},
        {"id": "m2", "name": "Model Two", "arena": "text", "org": "test", "user_selectable": True,
         "capabilities": {"inputCapabilities": {"text": True},
                          "outputCapabilities": {"text": True, "web": True, "search": True}}},
    ]
    monkeypatch.setattr(appmod, "sync_models", lambda force=False: [dict(m) for m in catalog])
    monkeypatch.setattr(workspace, "PROJECTS_DIR", tmp_path / "projects")
    monkeypatch.setattr(appmod, "COOKIE_FILE", tmp_path / "cookies.txt")
    monkeypatch.setattr(appmod, "CHATS_DIR", tmp_path / "chats")
    monkeypatch.setattr(appmod, "USAGE_FILE", tmp_path / "usage.json")
    monkeypatch.setattr(appmod, "_USAGE", None)
    monkeypatch.setattr(appmod.ENGINE, "window", None)
    monkeypatch.setattr(appmod, "_client", _FakeClient())
    monkeypatch.setattr(appmod, "_ui_mode", "battle")
    monkeypatch.setattr(appmod, "_ui_modality", "auto")
    monkeypatch.setattr(appmod, "_current_chat_id", None)
    monkeypatch.setattr(appmod, "BROKER", permissions.PermissionBroker())
    mgr = connectors.ConnectorManager(lambda: tmp_path / "projects", config_path=tmp_path / "mcp.json")
    monkeypatch.setattr(appmod, "CONNECTORS", mgr)
    monkeypatch.setattr(connectors, "MCP_CONFIG_FILE", tmp_path / "mcp.json")
    monkeypatch.setattr(appmod, "_active_generations", 0)
    appmod._me_cache.update(t=0.0, user=None, err=None)
    sent = []

    def use(*responses):
        it = iter(responses)

        def fake_send(client, path, body):
            sent.append((path, body))
            return next(it)

        monkeypatch.setattr(appmod, "_send", fake_send)

    appmod.app.config["TESTING"] = True
    return appmod, appmod.app.test_client(), cfg, use, sent, mgr


# ---------- Issue #32: WinError 267 & HTTP errors ----------

def test_stdio_missing_workspace_creates_or_falls_back_no_winerror_267(tmp_path, monkeypatch):
    seen = {}

    class FakeStdio:
        def __init__(self, command, env=None, cwd=None):
            seen["cwd"] = cwd
            self.process, self.tools, self.last_error = None, [], None

        def start(self, timeout=30):
            return False

    monkeypatch.setattr(connectors, "McpStdioClient", FakeStdio)
    missing_ws = tmp_path / "not_created_yet" / "ws"
    mgr = connectors.ConnectorManager(lambda: missing_ws, config_path=tmp_path / "mcp.json")
    mgr.add_entry("demo", {"command": "tool-x", "args": []})
    mgr.connect("demo", timeout=1)
    assert Path(seen["cwd"]).is_dir()

    # If workspace_provider points at a regular file (mkdir fails), fall back to home dir.
    bad_ws = tmp_path / "a_file"
    bad_ws.write_text("x", encoding="utf-8")
    mgr2 = connectors.ConnectorManager(lambda: bad_ws, config_path=tmp_path / "mcp2.json")
    mgr2.add_entry("demo", {"command": "tool-x", "args": []})
    mgr2.connect("demo", timeout=1)
    assert seen["cwd"] == str(Path.home())


def test_explicit_missing_cwd_reports_clear_error(tmp_path, monkeypatch):
    missing = tmp_path / "no_such_folder"
    mgr = connectors.ConnectorManager(lambda: tmp_path, config_path=tmp_path / "mcp.json")
    mgr.add_entry("demo", {"command": "tool-x", "cwd": str(missing)})
    with pytest.raises(ValueError, match="Working directory does not exist"):
        mgr.connect("demo", timeout=1)

    monkeypatch.setattr("arena.tools.mcp.shutil.which", lambda name: "/bin/tool-x")
    client = McpStdioClient(["tool-x"], cwd=str(missing))
    assert client.start(timeout=1) is False
    assert "Working directory not found" in (client.last_error or "")


def test_http_error_404_and_unreachable_give_actionable_messages(tmp_path):
    class Handler404(http.server.BaseHTTPRequestHandler):
        def do_POST(self):
            body = b"Endpoint /mcp not active"
            self.send_response(404)
            self.send_header("Content-Type", "text/plain")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *a):
            pass

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler404)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        mgr = connectors.ConnectorManager(lambda: tmp_path, config_path=tmp_path / "mcp.json")
        mgr.add_entry("vscode", {"url": f"http://127.0.0.1:{srv.server_address[1]}/mcp"})
        summary = mgr.connect("vscode", timeout=5)
        assert summary["status"] == "error"
        assert "HTTP 404" in summary["error"]
        assert "Endpoint /mcp not active" in summary["error"]
        assert "plugin/extension is enabled" in summary["error"]
    finally:
        srv.shutdown()

    dead = McpHttpClient("http://127.0.0.1:9/mcp")
    assert dead.start(timeout=2) is False
    assert "Could not reach http://127.0.0.1:9/mcp" in (dead.last_error or "")


# ---------- Steam Blender, Unreal Engine, and /api/connectors/detect ----------

def test_steam_blender_and_unreal_detection_and_preset(tmp_path, monkeypatch):
    monkeypatch.setattr(connectors.shutil, "which", lambda name: None)
    if os.name == "nt":
        steam_blender = tmp_path / "x86" / "Steam" / "steamapps" / "common" / "Blender" / "blender.exe"
        steam_blender.parent.mkdir(parents=True)
        steam_blender.write_text("", encoding="utf-8")

        ue_editor = tmp_path / "pf" / "Epic Games" / "UE_5.8" / "Engine" / "Binaries" / "Win64" / "UnrealEditor.exe"
        ue_editor.parent.mkdir(parents=True)
        ue_editor.write_text("", encoding="utf-8")

        monkeypatch.setenv("ProgramFiles", str(tmp_path / "pf"))
        monkeypatch.setenv("ProgramFiles(x86)", str(tmp_path / "x86"))
        monkeypatch.setenv("LOCALAPPDATA", str(tmp_path / "none"))
        monkeypatch.setenv("APPDATA", str(tmp_path / "none"))

        assert connectors.detect_app("blender") == str(steam_blender)
        assert connectors.detect_app("unreal") == str(ue_editor)
    else:
        linux_blender = tmp_path / ".local" / "share" / "Steam" / "steamapps" / "common" / "Blender" / "blender"
        linux_blender.parent.mkdir(parents=True)
        linux_blender.write_text("", encoding="utf-8")

        linux_ue = tmp_path / "Epic Games" / "UE_5.8" / "Engine" / "Binaries" / "Linux" / "UnrealEditor"
        linux_ue.parent.mkdir(parents=True)
        linux_ue.write_text("", encoding="utf-8")

        monkeypatch.setenv("HOME", str(tmp_path))
        assert connectors.detect_app("blender") == str(linux_blender)
        assert connectors.detect_app("unreal") == str(linux_ue)

    presets = {p["id"]: p for p in connectors.official_presets(tmp_path)}
    assert "unreal" in presets
    assert presets["unreal"]["category"] == "Design & 3D"
    assert connectors.preset_logo_url(presets["unreal"]).endswith("domain=unrealengine.com&sz=64")
    name, entry = connectors.build_preset_entry("unreal", tmp_path, {})
    assert name == "unreal" and entry["url"] == "http://127.0.0.1:8000/mcp"


def test_connectors_detect_route(arena_web, monkeypatch):
    _appmod, client, *_ = arena_web
    monkeypatch.setattr(connectors, "detect_app", lambda pid: "/opt/blender" if pid == "blender" else "")
    res = client.get("/api/connectors/detect/blender")
    assert res.status_code == 200
    data = res.get_json()
    assert data["ok"] is True and data["detectable"] is True and data["found"] == "/opt/blender"

    res2 = client.get("/api/connectors/detect/unknown_app")
    assert res2.status_code == 200
    assert res2.get_json()["detectable"] is False and res2.get_json()["found"] == ""


# ---------- Arena.ai accounts with local MCP servers ----------

def test_arena_account_uses_enabled_mcp_without_workspace_folder(arena_web, monkeypatch, tmp_path):
    appmod, client, cfg, use, sent, mgr = arena_web
    assert appmod._has_enabled_mcp() is False

    mgr.add_entry("blender", {"command": "uvx", "args": ["blender-mcp"]})
    assert appmod._has_enabled_mcp() is True

    # Fake an active MCP tool on CONNECTORS without spawning a real external process.
    class FakeToolClient:
        tools = [{"name": "get_scene_info", "description": "Get Blender scene", "inputSchema": {"type": "object"}}]
        last_error = None
        server_info = {"name": "blender-mcp"}

        class _Proc:
            @staticmethod
            def poll():
                return None

        process = _Proc()

        @staticmethod
        def call_tool(name, args, timeout=90):
            return json.dumps({"objects": ["Cube", "Camera"]})

        @staticmethod
        def stop():
            pass

    monkeypatch.setattr(mgr, "ensure_started", lambda timeout=30: mgr.tool_map())
    mgr._clients["blender"] = FakeToolClient()
    mgr._signatures["blender"] = mgr._signature(mgr._servers()["blender"])

    cfg["permission_mode"] = "bypassPermissions"
    use(
        _FakeResp(["a0:" + json.dumps('<tool name="mcp__blender__get_scene_info"><arguments>{}</arguments></tool>')]),
        _FakeResp(["a0:" + json.dumps("The Blender scene has Cube and Camera.")]),
    )
    resp = client.post("/api/chat", json={"message": "check scene", "mode": "direct", "modality": "text", "model_id": "m1"})
    evs = _events(resp)
    assert any(e.get("type") == "agent" and "blender" in (e.get("connectors") or []) for e in evs)
    assert any(e.get("type") == "text" and "Cube and Camera" in e.get("text", "") for e in evs)
    assert "mcp__blender__get_scene_info" in sent[0][1]["userMessage"]["content"]


# ---------- Issue #24: Merge mode for Arena.ai accounts ----------

def test_merge_contracts_and_model_catalog():
    assert contracts.validate_ui_selection("merge", "text") == ("side-by-side", "chat")
    assert contracts.validate_ui_selection("merge", "search") == ("side-by-side", "search")
    with pytest.raises(ValueError):
        contracts.validate_ui_selection("merge", "code")
    with pytest.raises(ValueError):
        contracts.validate_ui_selection("merge", "video")

    catalog = [
        {"id": "max-router", "name": "Arena Max", "arena": "text", "org": "boss-bandit",
         "provider": "boss-bandit", "is_router": True, "user_selectable": True,
         "capabilities": {"inputCapabilities": {"text": True}, "outputCapabilities": {"text": True}}},
        {"id": "m1", "name": "M1", "user_selectable": True,
         "capabilities": {"inputCapabilities": {"text": True}, "outputCapabilities": {"text": True}}},
    ]
    ids = [m["id"] for m in models.get_models_for_modality(catalog, "chat", mode="merge")]
    assert ids == ["m1"]


def test_arena_merge_mode_streams_lanes_and_merged_answer(arena_web):
    appmod, client, _cfg, use, sent, _mgr = arena_web
    use(
        _FakeResp(['a0:"Answer A"', 'b0:"Answer B"']),
        _FakeResp(['a0:"Combined answer"']),
    )
    resp = client.post("/api/chat", json={
        "message": "compare X", "mode": "merge", "modality": "text", "model_id": "m1", "model_id_b": "m2",
    })
    evs = _events(resp)
    lanes = {}
    for e in evs:
        if e.get("type") == "text":
            lanes[e.get("model")] = lanes.get(e.get("model"), "") + e["text"]
    assert lanes == {"a": "Answer A", "b": "Answer B", "m": "Combined answer"}
    assert sent[0][1]["mode"] == "side-by-side"
    assert sent[1][1]["mode"] == "direct-battle" and sent[1][1]["modelAId"] == "m1"
    cid = next(e["chat_id"] for e in evs if e.get("type") == "done")
    saved = appmod._load_chat(cid)
    assert saved["mode"] == "merge" and saved["messages"][-1]["text_m"] == "Combined answer"


# ---------- Phase 2 fixes: bypassPermissions, cookie paste, smart titles, passive MCP, setup, memory ----------

def test_bypass_permissions_allows_outside_workspace_and_blocks_catastrophic():
    assert permissions.decide("bypassPermissions", "read_file", False) == "allow"
    assert permissions.decide("bypassPermissions", "write_file", False) == "allow"
    assert permissions.decide("bypassPermissions", "run_cmd", False, "npm test") == "allow"
    assert permissions.decide("bypassPermissions", "run_cmd", False, "rm -rf /") == "deny"
    assert permissions.decide("bypassPermissions", "run_cmd", True, "shutdown /s") == "deny"


def test_parse_cookie_input_formats_and_domain_filter():
    from arena import auth

    table = (
        "Name\tValue\tDomain\tPath\n"
        "NID\tskip-google\t.google.com\t/\n"
        "theme\tdark\n"
        "arena-auth-prod-v1.0\tbase64-synth0\tarena.ai\t/\n"
        "arena-auth-prod-v1.1\tbase64-synth1\t.arena.ai\t/\n"
    )
    _hdr, c_table, _ = auth.parse_cookie_input(table)
    assert c_table == {"arena-auth-prod-v1.0": "base64-synth0", "arena-auth-prod-v1.1": "base64-synth1"}

    curl_bash = "curl 'https://arena.ai/api/auth' -H 'user-agent: x' -H 'cookie: arena-auth-prod-v1.0=base64-c1; arena-auth-prod-v1.1=base64-c2'"
    _, c_bash, _ = auth.parse_cookie_input(curl_bash)
    assert c_bash["arena-auth-prod-v1.0"] == "base64-c1" and c_bash["arena-auth-prod-v1.1"] == "base64-c2"

    curl_cmd = 'curl ^"https://arena.ai/api/auth^" -H ^"cookie: arena-auth-prod-v1.0=base64-w1; user_country_code=NG^"'
    _, c_cmd, _ = auth.parse_cookie_input(curl_cmd)
    assert c_cmd["arena-auth-prod-v1.0"] == "base64-w1"

    _, c_hdr, _ = auth.parse_cookie_input("Cookie: arena-auth-prod-v1.0=base64-h1")
    assert c_hdr == {"arena-auth-prod-v1.0": "base64-h1"}

    json_arr = json.dumps([
        {"name": "NID", "value": "bad", "domain": ".google.com"},
        {"name": "arena-auth-prod-v1.0", "value": "base64-j1", "domain": ".arena.ai"},
    ])
    _, c_arr, _ = auth.parse_cookie_input(json_arr)
    assert c_arr == {"arena-auth-prod-v1.0": "base64-j1"}


def test_cookie_login_document_cookie_hint(arena_web):
    _appmod, client, *_ = arena_web
    res = client.post("/api/login", json={
        "method": "cookie",
        "cookie": "user_country_code=NG; arena_visit_id=123; _dd_s=456",
    })
    assert res.status_code == 400
    msg = (res.get_json() or {}).get("error", "")
    assert "HttpOnly" in msg and "Application -> Cookies" in msg


def test_smart_title_ignores_pasted_code(arena_web):
    appmod, *_ = arena_web
    assert appmod._smart_title("Fix this listener bug:\n```js\n} state.submitListener = null; } // cleanup\n```") == "Fix this listener bug"
    assert appmod._smart_title("```js\n} state.submitListener = null;\n```") == "Code snippet"
    assert appmod._smart_title("} state.submitListener = null; } // cleanup") == "Code snippet"


def test_mcp_prompt_guides_are_passive_unless_asked(arena_web):
    appmod, *_ = arena_web
    guide = connectors.ConnectorManager.guide({"mcp__blender__get_scene": {"description": "scene", "input_schema": {}}})
    assert "passive" in guide.lower() and "explicitly asks" in guide.lower()
    prompt = appmod._byok_system_prompt(None, "auto", True, {})
    assert "passive" in prompt.lower() and "explicitly asks" in prompt.lower()


def test_connectors_setup_vscode_and_routes(arena_web, monkeypatch):
    _appmod, client, *_ = arena_web
    res = client.get("/api/connectors")
    assert res.status_code == 200
    presets = {p["id"]: p for p in (res.get_json() or {}).get("presets", [])}
    assert presets["vscode"]["has_setup"] is True
    assert presets["ida"]["has_setup"] is True

    calls = []

    class _Done:
        def __init__(self, stdout=""):
            self.returncode = 0
            self.stdout = stdout
            self.stderr = ""

    monkeypatch.setattr(connectors, "detect_app", lambda pid: r"C:\VSCode\bin\code.cmd" if pid == "vscode" else "")
    monkeypatch.setattr(connectors.McpStdioClient, "_resolved_command", classmethod(lambda cls, cmd: cmd))

    def fake_run(cmd, **kw):
        calls.append(cmd)
        if "--list-extensions" in cmd:
            return _Done("juehang.vscode-mcp-server\n")
        return _Done("Extension installed.\n")

    monkeypatch.setattr(connectors.subprocess, "run", fake_run)
    res_ok = client.post("/api/connectors/setup/vscode", json={})
    assert res_ok.status_code == 200
    body = res_ok.get_json()
    assert body["ok"] is True and body["installed"] is True
    assert any("--install-extension" in c and "juehang.vscode-mcp-server" in c for c in calls)

    res_bad = client.post("/api/connectors/setup/unknown_connector", json={})
    assert res_bad.status_code == 400


def test_memory_block_allows_large_memories(arena_web, tmp_path, monkeypatch):
    appmod, *_ = arena_web
    gmem = tmp_path / "global_mem.md"
    large_general = "rule-" + ("x" * 7500) + "-end"
    gmem.write_text(large_general, encoding="utf-8")
    ws_dir = tmp_path / "ws"
    ws_dir.mkdir()
    large_proj = "proj-" + ("y" * 7500) + "-tail"
    (ws_dir / appmod.MEMORY_FILE_NAME).write_text(large_proj, encoding="utf-8")
    monkeypatch.setattr(appmod, "GLOBAL_MEMORY_FILE", gmem)
    block, _ = appmod._memory_block(str(ws_dir))
    assert "-end" in block and "-tail" in block and len(block) > 15000


def _zip_bytes(entries: dict) -> bytes:
    import io
    import zipfile

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        for name, data in entries.items():
            zf.writestr(name, data)
    return buf.getvalue()


def test_all_presets_have_setup_and_execute_cleanly(arena_web, tmp_path, monkeypatch):
    from arena import connector_setup

    _appmod, client, *_ = arena_web
    monkeypatch.setattr(Path, "home", classmethod(lambda cls: tmp_path))
    monkeypatch.setenv("APPDATA", str(tmp_path / "appdata"))

    res = client.get("/api/connectors")
    assert res.status_code == 200
    presets = (res.get_json() or {}).get("presets", [])
    official = connectors.official_presets(tmp_path)
    assert len(presets) == len(official) and len(presets) >= 112
    assert all(p.get("has_setup") is True and p.get("setup_label") for p in presets)

    monkeypatch.setattr(
        connectors,
        "runtime_status",
        lambda: {
            "node": {"found": True, "path": "C:/bin/npx", "label": "Node.js"},
            "uv": {"found": True, "path": "C:/bin/uvx", "label": "uv"},
            "docker": {"found": True, "path": "C:/bin/docker", "label": "Docker"},
        },
    )
    monkeypatch.setattr(connectors, "detect_app", lambda pid: "")
    monkeypatch.setattr(connectors.McpStdioClient, "_resolved_command", classmethod(lambda cls, cmd: cmd))

    class _Done:
        returncode = 0
        stdout = ""
        stderr = ""

    monkeypatch.setattr(connectors.subprocess, "run", lambda cmd, **kw: _Done())
    monkeypatch.setattr(connector_setup.shutil, "which", lambda exe: f"/mock/{exe}")
    monkeypatch.setattr(
        connector_setup,
        "_github_latest_release",
        lambda repo: {
            "tag_name": "v1.0",
            "assets": [{"name": "plugin.zip", "browser_download_url": "https://example.com/plugin.zip"}],
        },
    )
    monkeypatch.setattr(
        connector_setup,
        "_download_bytes",
        lambda url, timeout=30.0: (
            b"# addon"
            if url.endswith(".py")
            else _zip_bytes({
                "freecad-mcp-main/addon/FreeCADMCP/Init.py": b"ok",
                "ableton-mcp-main/AbletonMCP_Remote_Script/__init__.py": b"ok",
                "x64dbg_mcp.dp64": b"MZ",
            })
        ),
    )
    monkeypatch.setattr(
        connector_setup,
        "_probe_http",
        lambda url, label="Endpoint check", timeout=3.5: {"label": label, "ok": True, "detail": f"Mock OK ({url})"},
    )
    monkeypatch.setattr(
        connector_setup,
        "_probe_tcp",
        lambda host, port, label="Local socket check", timeout=1.5: {"label": label, "ok": True, "detail": f"{host}:{port}"},
    )

    for p in official:
        out = connectors.setup_preset_helper(p["id"], workspace=tmp_path, values={})
        assert isinstance(out, dict), p["id"]
        assert "steps" in out and isinstance(out["steps"], list), p["id"]
        assert out.get("detail") and out.get("usage"), p["id"]


def test_dedicated_app_installers_and_zip_slip_protection(tmp_path, monkeypatch):
    from arena import connector_setup

    monkeypatch.setattr(Path, "home", classmethod(lambda cls: tmp_path))
    appdata = tmp_path / "appdata"
    monkeypatch.setenv("APPDATA", str(appdata))
    monkeypatch.setattr(
        connectors,
        "runtime_status",
        lambda: {
            "node": {"found": True, "path": "/bin/npx", "label": "Node.js"},
            "uv": {"found": True, "path": "/bin/uvx", "label": "uv"},
            "docker": {"found": True, "path": "/bin/docker", "label": "Docker"},
        },
    )
    monkeypatch.setattr(connectors.McpStdioClient, "_resolved_command", classmethod(lambda cls, cmd: cmd))

    class _Done:
        returncode = 0
        stdout = ""
        stderr = ""

    monkeypatch.setattr(connectors.subprocess, "run", lambda cmd, **kw: _Done())
    monkeypatch.setattr(connector_setup.shutil, "which", lambda exe: f"/mock/{exe}")
    monkeypatch.setattr(
        connector_setup,
        "_probe_http",
        lambda url, label="Endpoint check", timeout=3.5: {"label": label, "ok": True, "detail": "Mock OK"},
    )
    monkeypatch.setattr(
        connector_setup,
        "_probe_tcp",
        lambda host, port, label="Local socket check", timeout=1.5: {"label": label, "ok": True, "detail": "Mock OK"},
    )

    # Security: Zip Slip path traversal must be rejected.
    evil_zip = _zip_bytes({"../evil.txt": b"pwned"})
    with pytest.raises(ValueError):
        connector_setup._safe_extract_zip(evil_zip, tmp_path / "extract")
    assert not (tmp_path / "evil.txt").exists()

    # Blender addon placement (use platform-appropriate Blender user directory).
    import sys
    if os.name == "nt":
        blender_ver_dir = appdata / "Blender Foundation" / "Blender" / "4.3"
    elif sys.platform == "darwin":
        blender_ver_dir = tmp_path / "Library" / "Application Support" / "Blender" / "4.3"
    else:
        blender_ver_dir = tmp_path / ".config" / "blender" / "4.3"
    blender_ver_dir.mkdir(parents=True)

    # FreeCAD / Ableton user directories depend on OS; test each cleanly.
    dbg_root = tmp_path / "x64dbg_app"
    (dbg_root / "x64").mkdir(parents=True)
    dbg_exe = dbg_root / "x64" / "x64dbg.exe"
    dbg_exe.write_bytes(b"")

    vault = tmp_path / "ObsVault"
    vault.mkdir()
    if os.name == "nt":
        obs_cfg = appdata / "obsidian" / "obsidian.json"
    elif sys.platform == "darwin":
        obs_cfg = tmp_path / "Library" / "Application Support" / "obsidian" / "obsidian.json"
    else:
        obs_cfg = tmp_path / ".config" / "obsidian" / "obsidian.json"
    obs_cfg.parent.mkdir(parents=True, exist_ok=True)
    obs_cfg.write_text(json.dumps({"vaults": {"1": {"path": str(vault)}}}), encoding="utf-8")

    monkeypatch.setattr(connectors, "detect_app", lambda pid: str(dbg_exe) if pid == "x64dbg" else ("/opt/blender" if pid == "blender" else ""))

    def fake_release(repo):
        if repo == "coddingtonbear/obsidian-local-rest-api":
            return {
                "tag_name": "1.0",
                "assets": [
                    {"name": "main.js", "browser_download_url": "https://example.com/main.js"},
                    {"name": "manifest.json", "browser_download_url": "https://example.com/manifest.json"},
                    {"name": "styles.css", "browser_download_url": "https://example.com/styles.css"},
                ],
            }
        return {"tag_name": "2.0", "assets": [{"name": "rel.zip", "browser_download_url": "https://example.com/rel.zip"}]}

    def fake_dl(url, timeout=30.0):
        if url.endswith("addon.py"):
            return b"# blender mcp addon"
        if "freecad-mcp" in url:
            return _zip_bytes({"freecad-mcp-main/addon/FreeCADMCP/Init.py": b"freecad"})
        if "ableton-mcp" in url:
            return _zip_bytes({"ableton-mcp-main/AbletonMCP_Remote_Script/__init__.py": b"ableton"})
        if url.endswith(("main.js", "manifest.json", "styles.css")):
            return b"obs"
        return _zip_bytes({"x64dbg_mcp.dp64": b"plugin"})

    monkeypatch.setattr(connector_setup, "_github_latest_release", fake_release)
    monkeypatch.setattr(connector_setup, "_download_bytes", fake_dl)

    out_bl = connectors.setup_preset_helper("blender")
    assert out_bl["ok"] and (blender_ver_dir / "scripts" / "addons" / "blender_mcp_addon.py").read_bytes() == b"# blender mcp addon"

    out_fc = connectors.setup_preset_helper("freecad")
    assert out_fc["ok"] and any("FreeCADMCP" in s["label"] and s["ok"] for s in out_fc["steps"])

    out_ab = connectors.setup_preset_helper("ableton")
    assert out_ab["ok"] and any("Ableton Remote Script" in s["label"] and s["ok"] for s in out_ab["steps"])

    out_dbg = connectors.setup_preset_helper("x64dbg")
    assert out_dbg["ok"] and (dbg_root / "x64" / "plugins" / "x64dbg_mcp.dp64").is_file()
    assert (dbg_root / "x64" / "plugins" / "x64dbg-mcp" / "config.json").is_file()

    out_gh = connectors.setup_preset_helper("ghidra")
    assert out_gh["ok"] and (tmp_path / "Downloads" / "GhidraMCP" / "rel.zip").is_file()

    out_ob = connectors.setup_preset_helper("obsidian")
    assert out_ob["ok"] and (vault / ".obsidian" / "plugins" / "obsidian-local-rest-api" / "main.js").is_file()

    unity_ws = tmp_path / "unity_proj"
    (unity_ws / "Packages").mkdir(parents=True)
    (unity_ws / "Packages" / "manifest.json").write_text(json.dumps({"dependencies": {}}), encoding="utf-8")
    out_un = connectors.setup_preset_helper("unity", workspace=unity_ws)
    assert out_un["ok"] and "com.coplaydev.unity-mcp" in json.loads((unity_ws / "Packages" / "manifest.json").read_text())["dependencies"]

    for extra_pid in ("telegram", "github", "canva", "huggingface"):
        r = connectors.setup_preset_helper(extra_pid)
        assert r["ok"] and r["steps"]

    # Broken npm (MODULE_NOT_FOUND) must surface repair_node=True and fail clearly.
    class _BrokenNpm:
        returncode = 1
        stdout = ""
        stderr = "Error: Cannot find module 'minipass'\nnpm error code MODULE_NOT_FOUND\nnpm error A complete log of this run can be found in C:\\log"

    monkeypatch.setattr(connectors.subprocess, "run", lambda cmd, **kw: _BrokenNpm())
    r_broken = connectors.setup_preset_helper("telegram")
    assert r_broken["ok"] is False and r_broken.get("repair_node") is True and "MODULE_NOT_FOUND" in r_broken.get("error", "")
