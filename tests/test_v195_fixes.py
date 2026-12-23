"""Regression tests for v1.9.5 fixes & features:
- Bug 1: auth / Accounts state mismatch, multi-account cookie rotation, short negative /me cache
- Bug 2: model catalog `premium` flag, 15m TTL, `model_unavailable` error classification
- Sprint QoL: PNG/JPG conversion on /api/media/save, Welcome quick-start templates
"""

import base64
import io
import json
import subprocess
import time
from pathlib import Path

import pytest
from PIL import Image

from arena import contracts, models as arena_models, workspace
from arena.web import app as web_app


def _client_and_headers():
    client = web_app.app.test_client()
    headers = {"X-Arena-Token": web_app._API_TOKEN}
    return client, headers


def test_the_window_and_the_engine_have_the_same_version():
    from pathlib import Path

    package = json.loads((Path(__file__).parent.parent / "desktop" / "package.json").read_text(encoding="utf-8"))
    assert web_app.APP_VERSION == package["version"]


def test_sync_current_account_cookie_updates_non_first_account(tmp_path, monkeypatch):
    acc_file = tmp_path / "accounts.json"
    monkeypatch.setattr(web_app, "ACCOUNTS_FILE", acc_file)
    acc_file.write_text(json.dumps({
        "current": "acc-2",
        "accounts": [
            {"id": "acc-1", "email": "first@example.com", "cookie": "old-1", "expired": False},
            {"id": "acc-2", "email": "second@example.com", "cookie": "old-2", "expired": True},
        ],
    }), encoding="utf-8")

    web_app._sync_current_account_cookie("arena-auth-prod-v1.0=rotated-cookie-value")

    saved = json.loads(acc_file.read_text(encoding="utf-8"))
    rec1 = next(a for a in saved["accounts"] if a["id"] == "acc-1")
    rec2 = next(a for a in saved["accounts"] if a["id"] == "acc-2")
    assert rec1["cookie"] == "old-1"
    assert rec2["cookie"] != "old-2"
    assert rec2["expired"] is False


def test_check_session_uses_short_ttl_for_failures(monkeypatch):
    calls = {"n": 0}

    def fake_get_me(_client):
        calls["n"] += 1
        return None, "Not signed in"

    monkeypatch.setattr(web_app, "_get_me", fake_get_me)
    web_app._me_cache.update(t=0.0, user=None, err=None)

    # First failure populates cache
    u, e = web_app._check_session(object(), force=False)
    assert u is None and e == "Not signed in"
    assert calls["n"] == 1

    # Immediate repeat hits 5s negative cache
    web_app._check_session(object(), force=False)
    assert calls["n"] == 1

    # After 6 seconds (far under 120s), failure cache expires so session can recover promptly
    web_app._me_cache["t"] = time.time() - 6.0
    web_app._check_session(object(), force=False)
    assert calls["n"] == 2


def test_api_status_marks_stale_current_account_expired_when_unauthenticated(tmp_path, monkeypatch):
    acc_file = tmp_path / "accounts.json"
    cookie_file = tmp_path / "cookies.txt"
    monkeypatch.setattr(web_app, "ACCOUNTS_FILE", acc_file)
    monkeypatch.setattr(web_app, "COOKIE_FILE", cookie_file)
    monkeypatch.setattr(web_app, "_client", web_app.ArenaClient(cookie_str=None))
    monkeypatch.setattr(web_app, "_engine_on", lambda: False)
    web_app._me_cache.update(t=0.0, user=None, err=None)

    acc_file.write_text(json.dumps({
        "current": "acc-stale",
        "accounts": [
            {"id": "acc-stale", "email": "user@example.com", "name": "User", "cookie": "", "expired": False},
        ],
    }), encoding="utf-8")

    client, headers = _client_and_headers()
    resp = client.get("/api/status", headers=headers)
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["authenticated"] is False
    assert data["current_account_id"] is None
    assert len(data["accounts"]) == 1
    assert data["accounts"][0]["expired"] is True
    assert data["accounts"][0]["current"] is False


def test_get_client_falls_back_to_saved_account_cookie(tmp_path, monkeypatch):
    cookie_file = tmp_path / "cookies.txt"
    acc_file = tmp_path / "accounts.json"
    monkeypatch.setattr(web_app, "COOKIE_FILE", cookie_file)
    monkeypatch.setattr(web_app, "_client", None)
    acc_file.write_text(json.dumps({
        "current": "acc-1",
        "accounts": [
            {"id": "acc-1", "email": "user@example.com", "cookie": "arena-auth-prod-v1.0=abc123", "expired": False},
        ],
    }), encoding="utf-8")

    c = web_app.get_client()
    assert c.cookie_str == "arena-auth-prod-v1.0=abc123"


def test_model_catalog_preserves_premium_flag_and_shorter_ttl(tmp_path, monkeypatch):
    assert arena_models.CACHE_TTL_SECONDS == 900
    monkeypatch.setattr(arena_models, "CONFIG_DIR", tmp_path)
    monkeypatch.setattr(arena_models, "CACHE_FILE", tmp_path / "models_cache.json")

    sample = [{
        "arena": "text",
        "models": [
            {
                "id": "m-prem",
                "displayName": "Flagship Max",
                "organization": "openai",
                "userSelectable": True,
                "premium": True,
                "rank": 1,
                "capabilities": {"inputCapabilities": {"text": True}, "outputCapabilities": {"text": True}},
            },
            {
                "id": "m-free",
                "displayName": "Open Flash",
                "organization": "google",
                "userSelectable": True,
                "premium": False,
                "rank": 2,
                "capabilities": {"inputCapabilities": {"text": True}, "outputCapabilities": {"text": True}},
            },
        ],
    }]
    parsed = arena_models.sync_models(force=True, fetch_json=lambda: sample)
    by_id = {m["id"]: m for m in parsed}
    assert by_id["m-prem"]["premium"] is True
    assert by_id["m-free"]["premium"] is False

    # Verify /api/models exposes `premium`
    monkeypatch.setattr(web_app, "_catalog_models", lambda force=False: parsed)
    client, headers = _client_and_headers()
    resp = client.get("/api/models?mode=direct&modality=text", headers=headers)
    assert resp.status_code == 200
    items = {m["id"]: m for m in resp.get_json()}
    assert items["m-prem"]["premium"] is True
    assert items["m-free"]["premium"] is False


@pytest.mark.parametrize("text", [
    '{"error":"Selected model is not available for user selection"}',
    "Selected model is not available for user selection",
    "Cannot select private models in non-battle mode",
])
def test_classify_error_model_unavailable(text):
    err = contracts.classify_error(400, text)
    assert err["code"] == "model_unavailable"
    assert "Battle mode" in err["message"]
    assert err["retry"] is False


def test_api_media_save_converts_webp_to_png_and_rgba_to_jpg(tmp_path, monkeypatch):
    monkeypatch.setattr(workspace, "PROJECTS_DIR", tmp_path)

    # Create an in-memory WEBP image data URI
    img = Image.new("RGBA", (16, 16), (220, 80, 40, 200))
    webp_buf = io.BytesIO()
    img.save(webp_buf, format="WEBP")
    webp_uri = "data:image/webp;base64," + base64.b64encode(webp_buf.getvalue()).decode("ascii")

    client, headers = _client_and_headers()

    # Convert WEBP -> PNG
    r_png = client.post("/api/media/save", json={"url": webp_uri, "format": "png"}, headers=headers)
    assert r_png.status_code == 200
    d_png = r_png.get_json()
    assert d_png["ok"] is True
    assert d_png["format"] == "png"
    png_path = Path(d_png["path"])
    assert png_path.suffix == ".png"
    assert png_path.read_bytes().startswith(b"\x89PNG\r\n\x1a\n")

    # Convert RGBA WEBP -> JPG (alpha flattened cleanly)
    r_jpg = client.post("/api/media/save", json={"url": webp_uri, "format": "jpg"}, headers=headers)
    assert r_jpg.status_code == 200
    d_jpg = r_jpg.get_json()
    assert d_jpg["ok"] is True
    assert d_jpg["format"] == "jpg"
    jpg_path = Path(d_jpg["path"])
    assert jpg_path.suffix == ".jpg"
    assert jpg_path.read_bytes().startswith(b"\xff\xd8\xff")

    # Invalid image bytes rejected cleanly when format conversion requested
    bad_uri = "data:text/plain;base64," + base64.b64encode(b"not an image").decode("ascii")
    r_bad = client.post("/api/media/save", json={"url": bad_uri, "format": "png"}, headers=headers)
    assert r_bad.status_code == 400
    assert r_bad.get_json()["ok"] is False


def test_welcome_starters_and_png_button_present_in_static_assets():
    html = Path("arena/web/static/index.html").read_text(encoding="utf-8")
    app_js = Path("arena/web/static/app.js").read_text(encoding="utf-8")
    assert 'id="welcomeStarters"' in html
    assert 'id="terminalDrawer"' in html
    assert 'id="gitBranchChip"' in html
    assert 'id="workspaceEnvStrip"' in html
    assert "WELCOME_STARTERS" in app_js
    assert "data-save-format" in app_js
    assert "model_unavailable" in app_js
    assert "toggleTerminalDrawer" in app_js
    assert "openUsagePopover" in app_js
    assert "Local Models & Agent" in app_js


def test_silent_memory_block_prevents_model_replying_to_memory(tmp_path, monkeypatch):
    gmem = tmp_path / "memory.md"
    gmem.write_text("User prefers concise Python answers.", encoding="utf-8")
    monkeypatch.setattr(web_app, "GLOBAL_MEMORY_FILE", gmem)
    block, h = web_app._memory_block(None)
    assert h is not None
    assert '<background_memory mode="silent">' in block
    assert "Do NOT reply to" in block
    assert "User prefers concise Python answers." in block


def test_local_models_disk_manifest_scan_and_api(tmp_path, monkeypatch):
    from arena import local_models
    m_dir = tmp_path / "registry.ollama.ai" / "library" / "qwen2.5"
    m_dir.mkdir(parents=True)
    (m_dir / "1.5b").write_text(json.dumps({"layers": [{"size": 1_073_741_824}]}), encoding="utf-8")
    scanned = local_models.scan_ollama_disk_models(manifests_root=tmp_path)
    assert len(scanned) == 1
    assert scanned[0]["id"] == "qwen2.5:1.5b"
    assert scanned[0]["size_gb"] == 1.0

    client, headers = _client_and_headers()
    monkeypatch.setattr(local_models, "discover_local_models", lambda: {
        "ollama_installed": True,
        "ollama_running": False,
        "models": scanned,
        "gguf_models": [],
        "total_models": 1,
        "offline_ready": True,
    })
    resp = client.get("/api/local-models", headers=headers)
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["offline_ready"] is True
    assert data["models"][0]["id"] == "qwen2.5:1.5b"


def test_workspace_git_info_and_url_normalization(tmp_path):
    assert web_app._normalize_github_url("git@github.com:PlayzAe/arena.ai-desktop.git") == "https://github.com/PlayzAe/arena.ai-desktop"
    assert web_app._normalize_github_url("https://github.com/PlayzAe/arena.ai-desktop.git") == "https://github.com/PlayzAe/arena.ai-desktop"
    for remote in ("https://x-token@github.com/a/b.git", "ssh://git@github.com/a/b.git", "https://www.github.com/a/b/"):
        assert web_app._normalize_github_url(remote) == "https://github.com/a/b"
    for remote in ("", "https://github.com/", "https://evil.example/github.com/a/b", "https://notgithub.com/a/b", "https://github.com.evil.example/a/b"):
        assert web_app._normalize_github_url(remote) is None

    # A repository of its own: this one has another address in a fork, and no branch name in a pull request.
    git = lambda *a: subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@local.invalid", *a], cwd=tmp_path, check=True, capture_output=True)
    git("init", "-b", "work")
    git("remote", "add", "origin", "git@github.com:someone/shop.git")
    git("commit", "--allow-empty", "-m", "first")
    info = web_app._workspace_git_info(tmp_path)
    assert (info["is_repo"], info["branch"], info["github_url"]) == (True, "work", "https://github.com/someone/shop")
    git("checkout", "--detach")
    assert web_app._workspace_git_info(tmp_path)["is_repo"] is True


def test_builtin_terminal_session_executes_and_tracks_cd(tmp_path):
    from arena.terminal import TerminalSession
    sub = tmp_path / "subproj"
    sub.mkdir()
    sess = TerminalSession(cwd=tmp_path)
    try:
        q, _ = sess.subscribe()
        assert sess.alive is True
        assert sess.write("echo ARENA_TERM_OK\n") is True
        buf = ""
        deadline = time.time() + 10.0
        while time.time() < deadline and "ARENA_TERM_OK" not in buf:
            try:
                ev = q.get(timeout=0.5)
                if ev.get("type") == "output":
                    buf += ev.get("data") or ""
            except Exception:
                pass
        assert "ARENA_TERM_OK" in buf

        # Verify persistent `cd` inside the same shell session
        assert sess.write(f'cd "{sub}"\n') is True
        assert sess.write("echo AFTER_CD_OK\n") is True
        buf2 = ""
        deadline2 = time.time() + 10.0
        while time.time() < deadline2 and "AFTER_CD_OK" not in buf2:
            try:
                ev = q.get(timeout=0.5)
                if ev.get("type") == "output":
                    buf2 += ev.get("data") or ""
            except Exception:
                pass
        assert "AFTER_CD_OK" in buf2
        sess.unsubscribe(q)
    finally:
        sess.close()


def test_terminal_api_routes_roundtrip(tmp_path, monkeypatch):
    from arena import terminal as term_mod
    monkeypatch.setattr(web_app, "_chosen_ws", lambda: tmp_path)
    client, headers = _client_and_headers()
    try:
        r_start = client.post("/api/terminal/start", json={}, headers=headers)
        assert r_start.status_code == 200
        d = r_start.get_json()
        assert d["ok"] is True and d["session"]["alive"] is True

        r_in = client.post("/api/terminal/input", json={"data": "echo HI\n"}, headers=headers)
        assert r_in.status_code == 200 and r_in.get_json()["ok"] is True

        r_reset = client.post("/api/terminal/reset", json={}, headers=headers)
        assert r_reset.status_code == 200 and r_reset.get_json()["ok"] is True
    finally:
        term_mod.TERMINAL.close_all()


def test_hf_gguf_catalog_validation_and_asset_picker(tmp_path, monkeypatch):
    from arena import local_models
    assert len(local_models.HF_CATALOG) >= 3
    for item in local_models.HF_CATALOG:
        assert item["url"].startswith("https://huggingface.co/")
        assert item["filename"].endswith(".gguf")

    # Asset picker selects the right official CPU release for each OS
    sample_assets = [
        {"name": "llama-b13267-bin-win-cpu-x64.zip", "browser_download_url": "https://example/win.zip"},
        {"name": "llama-b13267-bin-ubuntu-x64.tar.gz", "browser_download_url": "https://example/lin.tar.gz"},
        {"name": "llama-b13267-bin-macos-arm64.tar.gz", "browser_download_url": "https://example/mac.tar.gz"},
    ]
    picked = local_models._pick_llama_asset(sample_assets)
    assert picked is not None

    # Invalid file path rejected cleanly by /api/local-models/run-gguf
    client, headers = _client_and_headers()
    bad = client.post("/api/local-models/run-gguf", json={"path": str(tmp_path / "nope.txt")}, headers=headers)
    assert bad.status_code == 400
    assert bad.get_json()["ok"] is False

    # Non-HuggingFace URL rejected cleanly by /api/local-models/download
    bad_url = client.post("/api/local-models/download", json={"url": "https://evil.invalid/a.gguf"}, headers=headers)
    assert bad_url.status_code == 400
    assert bad_url.get_json()["ok"] is False

    # /api/local-models/job responds cleanly
    job_r = client.get("/api/local-models/job", headers=headers)
    assert job_r.status_code == 200
    assert "active" in job_r.get_json()


def test_hardware_scanner_and_model_fit_tiers():
    from arena import hardware, local_models
    hw = hardware.detect_hardware(force=True)
    assert hw["ram_total_gb"] > 0
    assert hw["cores"] >= 1
    assert hw["tier"] in ("ultra_light", "cpu_8gb", "cpu_16gb", "gpu_entry", "gpu_mid", "gpu_high", "workstation")

    # 4 GB RAM / no GPU budget laptop should mark 14B as too_heavy and 360M/1B as recommended
    budget_hw = {"ram_total_gb": 4.0, "best_vram_gb": 0.0, "has_discrete_gpu": False, "cpu_vendor": "Intel", "primary_gpu": None}
    tiny = next(m for m in local_models.HF_CATALOG if m["id"] == "smollm2-360m-q4")
    huge = next(m for m in local_models.HF_CATALOG if m["id"] == "qwen2.5-14b-q4")
    assert hardware.score_model_for_hardware(tiny, budget_hw)["fit"] == "recommended"
    assert hardware.score_model_for_hardware(huge, budget_hw)["fit"] == "too_heavy"

    # 16 GB VRAM RTX desktop should mark 7B/8B as recommended
    rtx_hw = {"ram_total_gb": 32.0, "best_vram_gb": 16.0, "has_discrete_gpu": True, "cpu_vendor": "AMD",
              "primary_gpu": {"name": "NVIDIA GeForce RTX 4080"}}
    q7b = next(m for m in local_models.HF_CATALOG if m["id"] == "qwen2.5-7b-q4")
    assert hardware.score_model_for_hardware(q7b, rtx_hw)["fit"] == "recommended"


def test_improved_smart_title_strips_filler_and_paths():
    assert web_app._smart_title("Help me out, there's an issue with my Python login auth") == "My Python login auth"
    assert web_app._smart_title(r"Fix C:\Users\Moses\Documents\project\app.py crash") == "Fix app.py crash"
    assert web_app._smart_title("<background_memory mode=\"silent\">secret</background_memory>Summarize chapter 4") == "Summarize chapter 4"


def test_context_breakdown_and_chat_pin_api(tmp_path, monkeypatch):
    monkeypatch.setattr(web_app, "CHATS_DIR", tmp_path)
    cid = "01900000-0000-7000-8000-000000000001"
    chat_dir = tmp_path / cid
    chat_dir.mkdir()
    (chat_dir / "chat.json").write_text(json.dumps({
        "id": cid,
        "title": "Study notes",
        "pinned": False,
        "messages": [{"role": "user", "text": "hello " * 200}],
    }), encoding="utf-8")

    client, headers = _client_and_headers()
    r_ctx = client.get(f"/api/chats/{cid}/context", headers=headers)
    assert r_ctx.status_code == 200
    ctx = r_ctx.get_json()
    assert ctx["breakdown"]["messages"] >= 200
    assert ctx["limit_tokens"] > 0

    r_pin = client.post(f"/api/chats/{cid}/pin", json={"pinned": True}, headers=headers)
    assert r_pin.status_code == 200 and r_pin.get_json()["pinned"] is True
    saved = json.loads((chat_dir / "chat.json").read_text(encoding="utf-8"))
    assert saved["pinned"] is True



def test_skills_crud_and_long_skill_progressive_chunking(tmp_path, monkeypatch):
    from arena import config as cfg_mod, skills as skills_mod
    monkeypatch.setattr(cfg_mod, "CONFIG_DIR", tmp_path)

    # Built-ins seed automatically
    items = skills_mod.list_skills()
    slugs = {s["slug"] for s in items}
    assert "final-year-project" in slugs
    assert "universal-deep-research" in slugs

    # Import a synthetic 12,000-line SKILL.md and verify progressive chunking caps it cleanly
    big_sections = ["---\nname: giant-manual\ndescription: Huge multi-section skill\n---\n\n# Mission\nCore overview.\n"]
    for i in range(1, 220):
        big_sections.append(f"## Section {i} {'Methodology Citations' if i == 42 else 'Details'}\n" + ("word " * 120) + "\n")
    big_text = "\n".join(big_sections)
    assert len(big_text) > 100_000

    imp = skills_mod.import_skill(content=big_text)
    assert imp["ok"] is True
    slug = imp["skill"]["slug"]
    assert slug == "giant-manual"

    rendered_arena = skills_mod.render_skill_for_prompt(slug, "methodology citations chapter 3", max_chars=9_000)
    assert rendered_arena is not None
    assert rendered_arena["chunked"] is True
    assert len(rendered_arena["text"]) <= 9_000
    assert "Section 42" in rendered_arena["text"]

    # Rename, toggle disable/enable, and delete via API
    client, headers = _client_and_headers()
    r_list = client.get("/api/skills?all=1", headers=headers)
    assert r_list.status_code == 200 and any(s["slug"] == slug for s in r_list.get_json()["skills"])

    r_patch = client.patch(f"/api/skills/{slug}", json={"name": "Giant Renamed", "enabled": False}, headers=headers)
    assert r_patch.status_code == 200
    assert r_patch.get_json()["skill"]["title"] == "Giant Renamed"
    assert r_patch.get_json()["skill"]["enabled"] is False

    # Disabled skill is ignored by slash extractor
    msg, picked = skills_mod.extract_slash_skill(f"/{slug} do work")
    assert picked is None

    r_del = client.delete(f"/api/skills/{slug}", headers=headers)
    assert r_del.status_code == 200 and r_del.get_json()["ok"] is True


def test_inplace_compact_preserves_chat_id_source_and_shrinks_context(tmp_path, monkeypatch):
    monkeypatch.setattr(web_app, "CHATS_DIR", tmp_path)
    cid = "01900000-0000-7000-8000-000000000099"
    long_msg = "Photosynthesis light reactions and Calvin cycle study notes. " * 90
    web_app._save_chat(
        cid,
        title="Biology final year",
        messages=[
            {"role": "user", "text": "Summarize chapter 2: " + long_msg},
            {"role": "assistant", "text": "Chapter 2 covers chloroplasts: " + long_msg},
        ],
        mode="direct",
        modality="text",
        model_a="byok:test:local",
        source="byok",
    )
    client, headers = _client_and_headers()
    before = client.get(f"/api/chats/{cid}/context", headers=headers).get_json()
    res = client.post(f"/api/chats/{cid}/compact", json={"use_ai": False}, headers=headers)
    assert res.status_code == 200
    body = res.get_json()
    assert body["ok"] is True
    assert body["chat_id"] == cid
    assert body["from_tokens"] >= before["breakdown"]["messages"]
    assert body["to_tokens"] < body["from_tokens"]

    # Same chat on disk still has source='byok' and compact marker
    saved = json.loads((tmp_path / cid / "chat.json").read_text(encoding="utf-8"))
    assert saved["source"] == "byok"
    assert any(m.get("compact") for m in saved["messages"])

    # Context breakdown after compact drops active messages tokens cleanly
    after = client.get(f"/api/chats/{cid}/context", headers=headers).get_json()
    assert after["breakdown"]["messages"] < before["breakdown"]["messages"]
    assert after["compacted_at"] is not None

    # BYOK history builder skips pre-compact messages and prepends the digest
    convo = web_app._byok_history(saved["messages"], pending_digest=saved.get("pending_digest") or "")
    assert len(convo) == 1 and convo[0]["role"] == "system"
    assert "Compacted summary" in convo[0]["content"]


def test_auto_compact_thresholds_and_git_changes_api():
    assert web_app._auto_compact_limit_tokens("128k", 128_000) == 128_000
    assert web_app._auto_compact_limit_tokens("256k", 256_000) == 256_000
    assert web_app._auto_compact_limit_tokens("500k", 500_000) == 500_000
    assert web_app._auto_compact_limit_tokens("1m", 1_000_000) == 1_000_000
    assert web_app._auto_compact_limit_tokens("5m", 5_000_000) == 5_000_000
    assert web_app._auto_compact_limit_tokens("auto", 4096) == int(4096 * 0.85)

    client, headers = _client_and_headers()
    r = client.get("/api/workspace/git/changes", headers=headers)
    assert r.status_code == 200
    assert r.get_json()["ok"] is True


def test_academic_papers_api_validation_and_formatting(monkeypatch):
    from arena import skills as skills_mod
    client, headers = _client_and_headers()
    empty_r = client.get("/api/research/papers?q=", headers=headers)
    assert empty_r.status_code == 400

    monkeypatch.setattr(skills_mod, "search_academic_papers", lambda q, limit=6: {
        "ok": True,
        "query": q,
        "source": "openalex",
        "count": 1,
        "papers": [{
            "title": "AI in University Education",
            "authors": ["Ada Lovelace", "Alan Turing"],
            "year": 2026,
            "venue": "Journal of Computing",
            "doi": "10.1000/test",
            "url": "https://doi.org/10.1000/test",
            "cited_by": 12,
            "abstract": "Study of AI tutors.",
            "apa": "Ada Lovelace & Alan Turing (2026). AI in University Education. *Journal of Computing*. https://doi.org/10.1000/test",
        }],
    })
    ok_r = client.get("/api/research/papers?q=AI+education&limit=3", headers=headers)
    assert ok_r.status_code == 200
    data = ok_r.get_json()
    assert data["ok"] is True and data["count"] == 1
    assert "10.1000/test" in data["papers"][0]["apa"]
