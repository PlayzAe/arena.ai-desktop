"""What version 2 changed in the engine that the new screens rely on."""


CHAT = "11111111-1111-4111-8111-111111111111"


def test_arena_chat_is_named_after_the_users_words(monkeypatch):
    import arena.web.app as web
    from arena import history_sync

    sent = []
    monkeypatch.setattr(web.contracts, "build_chat", lambda **kw: sent.append(kw["content"]) or (_ for _ in ()).throw(ValueError("stop here")))
    conv = {"new": True, "eval_id": "e", "mode": "direct", "modality": "chat", "title": "Fix my login page", "chat_id": "c"}
    guide = "[Arena Desktop] The user is chatting through Arena Desktop.\nUser message:\nplease fix my login page"
    list(web._turn(None, guide, conv))
    assert sent[0].startswith("Fix my login page\n\n[Arena Desktop]") and sent[0].endswith("\nplease fix my login page")
    list(web._turn(None, "hello", conv))
    assert sent[1] == "hello", "a plain message goes out exactly as it was typed"

    assert history_sync.clean_title("Fix my login page [Arena Desktop] The user is") == "Fix my login page"
    assert history_sync.own_words(sent[0]) == "please fix my login page"
    assert history_sync.own_words("why does it say [Arena Desktop] here?") == "why does it say [Arena Desktop] here?"


def test_persona_is_sent_and_memory_can_be_off(monkeypatch, tmp_path):
    import arena.web.app as web

    cfg = {"persona_text": "Be brief.", "memory_enabled": False}
    notes = tmp_path / "MEMORY.md"
    notes.write_text("Uses tabs.", encoding="utf-8")
    monkeypatch.setattr(web, "load_config", lambda: cfg)
    monkeypatch.setattr(web, "GLOBAL_MEMORY_FILE", notes)
    block, first = web._memory_block(None)
    assert "Be brief." in block and "Uses tabs." not in block
    cfg["memory_enabled"] = True
    block, second = web._memory_block(None)
    assert "Be brief." in block and "Uses tabs." in block and first != second
    cfg.clear()
    notes.unlink()
    assert web._memory_block(None) == ("", None)


def test_skill_links_only_go_to_github(monkeypatch):
    import arena.web.app as web

    asked = []

    class Reply:
        status_code, text, content = 200, "---\nname: x\n---", b"---"

    monkeypatch.setattr(web.requests, "get", lambda url, **kw: asked.append(url) or Reply())
    client, head = web.app.test_client(), {"X-Arena-Token": web._API_TOKEN}
    look = lambda url: client.post("/api/skills/look", json={"url": url}, headers=head).status_code
    assert look("https://github.com/a/b/tree/main/skills/x") == 200
    assert asked == ["https://raw.githubusercontent.com/a/b/main/skills/x/SKILL.md"]
    assert [look(u) for u in ("http://github.com/a/b", "https://evil.com/a/b", "https://github.com/a/b/tree/main/../../c", "file:///c:/x")] == [400] * 4


def test_a_long_prompt_never_becomes_the_title():
    import arena.web.app as web

    prompt = ("My shop sells plants and we have had a busy year with many orders coming in from all over. "
              "Customers keep asking about delivery times. Please build a page that shows when each order arrives. Keep it simple.")
    assert web._smart_title(prompt) == "Build a page that shows when each order…"
    messages = [{"role": "user", "text": prompt}]
    assert web._echoes_prompt(prompt[:100], messages) is True
    assert web._echoes_prompt("Delivery time page for a plant shop", messages) is False
    assert web._echoes_prompt("hi hello!", [{"role": "user", "text": "hi hello! how are you"}]) is False


def _arena_session():
    call = lambda i, name, **args: {"type": "tool-call", "toolCallId": i, "toolName": name, "args": args}
    result = lambda i, name, **out: {"type": "tool-result", "toolCallId": i, "toolName": name, "result": out}
    return {"id": "s", "title": "Timer", "mode": "direct-battle", "modality": "webdev", "messages": [
        {"id": "u1", "role": "user", "content": [{"type": "text", "text": "Make a timer"}], "createdAt": "2026-11-01T10:00:00Z"},
        {"id": "a1", "role": "assistant", "participantPosition": "a", "createdAt": "2026-11-01T10:00:01Z", "content": [
            {"type": "text", "text": "Setting up."},
            call("1", "create_file", path="src/a.ts", content="one\ntwo"), result("1", "create_file", status="success", message="Created src/a.ts."),
            {"type": "text", "text": "Building."},
            call("2", "bash", command="npm run build"), result("2", "bash", status="error", stdout="", stderr="no script"),
            {"type": "text", "text": "Done."}]}]}


def test_old_arena_chats_keep_their_steps_in_order():
    from arena import history_sync

    got = history_sync.session_to_local(_arena_session())
    reply = got["messages"][1]
    text, steps = reply["text"], reply["sandbox"]
    assert text == "Setting up.\n\nBuilding.\n\nDone."
    assert [text[:s["at"]].rstrip().rsplit("\n", 1)[-1] for s in steps] == ["Setting up.", "Building."]
    assert (steps[0]["path"], steps[0]["add"], steps[0]["ok"], steps[0]["output"]) == ("src/a.ts", 2, True, "Created src/a.ts.")
    assert (steps[1]["detail"], steps[1]["ok"], steps[1]["output"]) == ("npm run build", False, "no script")


def test_a_project_never_lands_on_top_of_other_files(monkeypatch, tmp_path):
    import json

    import arena.web.app as web

    full = tmp_path / "Documents"
    full.mkdir()
    (full / "thesis.docx").write_text("mine", encoding="utf-8")
    chat = {"id": CHAT, "title": "Focus timer", "eval_id": "e", "mode": "battle", "modality": "code", "messages": []}
    seen = {}

    def pull(conv, lane):
        root = web._code_root(conv["chat_id"], conv["title"], lane, conv["mode"])
        seen.update(root=root, lane=lane)
        (root / "index.html").write_text("<h1>hi</h1>", encoding="utf-8")
        yield "data: " + json.dumps({"type": "files_written", "written": 1}) + "\n\n"

    monkeypatch.setattr(web, "_load_chat", lambda cid: dict(chat))
    monkeypatch.setattr(web, "_save_chat", lambda cid, **kw: seen.update(saved=kw["workspace"]))
    monkeypatch.setattr(web, "_sync_from_manifest", pull)
    client, head = web.app.test_client(), {"X-Arena-Token": web._API_TOKEN}
    r = client.post(f"/api/chats/{CHAT}/sync-project", json={"path": str(full), "lane": "b"}, headers=head).get_json()
    assert r["folder"] == str(full / "focus-timer") == str(seen["root"]) == seen["saved"] and seen["lane"] == "b" and r["runs"]
    assert (full / "thesis.docx").read_text(encoding="utf-8") == "mine"
    r = client.post(f"/api/chats/{CHAT}/sync-project", json={"path": str(full)}, headers=head).get_json()
    assert r["folder"] == str(full / "focus-timer-2")
    empty = tmp_path / "new"
    monkeypatch.setattr(web, "_sync_from_manifest", lambda conv, lane: iter(()))
    r = client.post(f"/api/chats/{CHAT}/sync-project", json={"path": str(empty)}, headers=head)
    assert r.status_code == 404 and not empty.exists()


def test_model_search_uses_real_sizes(monkeypatch):
    import io
    import json

    from arena import local_models

    repo = {"id": "x/Mixtral-8x7B-GGUF", "siblings": [{"rfilename": "m.Q4_K_M-00001-of-00002.gguf"}, {"rfilename": "m.Q4_K_M-00002-of-00002.gguf"}, {"rfilename": "m.Q4_K_S.gguf"}]}
    split = {"id": "x/Huge-GGUF", "siblings": repo["siblings"][:2]}
    size = {"m.Q4_K_M-00001-of-00002.gguf": 20 << 30, "m.Q4_K_M-00002-of-00002.gguf": 10 << 30, "m.Q4_K_S.gguf": 26 << 30}

    def reply(req, timeout=0):
        one = "blobs=true" in req.full_url
        data = {"siblings": [{"rfilename": n, "size": s} for n, s in size.items()]} if one else [repo, split]
        return io.BytesIO(json.dumps(data).encode())

    monkeypatch.setattr(local_models.urllib.request, "urlopen", reply)
    monkeypatch.setattr(local_models._hardware, "detect_hardware", lambda: {"ram_total_gb": 16, "best_vram_gb": 8, "has_discrete_gpu": True})
    got = {r["id"]: r for r in local_models.search_hf_gguf_models("mixtral")["results"]}
    assert (got["x/Mixtral-8x7B-GGUF"]["size_mb"], got["x/Mixtral-8x7B-GGUF"]["fit"]) == (26 * 1024, "too_heavy")
    assert got["x/Mixtral-8x7B-GGUF"]["filename"] == "m.Q4_K_S.gguf"
    assert (got["x/Huge-GGUF"]["size_mb"], got["x/Huge-GGUF"]["url"]) == (30 * 1024, "")


def test_graphics_cards_get_the_graphics_build(monkeypatch):
    from arena import local_models

    monkeypatch.setattr(local_models.platform, "system", lambda: "Windows")
    monkeypatch.setattr(local_models.platform, "machine", lambda: "AMD64")
    assets = [{"name": f"llama-b1-bin-win-{k}-x64.zip"} for k in ("cpu", "cuda-13.5", "vulkan")]
    assert "vulkan" in local_models._pick_llama_asset(assets, True)["name"]
    assert "cpu" in local_models._pick_llama_asset(assets)["name"]
    assert "cpu" in local_models._pick_llama_asset(assets[:2], True)["name"], "no such build: the plain one still works"


def test_changes_panel_stays_in_the_project(monkeypatch, tmp_path):
    import subprocess

    import arena.web.app as web

    (tmp_path / "secret.txt").write_text("private", encoding="utf-8")
    project = tmp_path / "p"
    project.mkdir()
    subprocess.run(["git", "init", "-q"], cwd=project, check=True)
    (project / "a.txt").write_text("mine", encoding="utf-8")
    monkeypatch.setattr(web, "_chosen_ws", lambda: project)
    client, head = web.app.test_client(), {"X-Arena-Token": web._API_TOKEN}
    assert client.get("/api/workspace/git/changes?path=a.txt", headers=head).status_code == 200
    for path in ("../secret.txt", str(tmp_path / "secret.txt")):
        r = client.get("/api/workspace/git/changes", query_string={"path": path}, headers=head)
        assert r.status_code == 403 and "private" not in r.get_data(as_text=True)


def test_only_the_apps_own_models_can_be_deleted(monkeypatch, tmp_path):
    from arena import local_models

    models = tmp_path / "models"
    models.mkdir()
    (models / "a.gguf").write_text("x", encoding="utf-8")
    (tmp_path / "mine.gguf").write_text("x", encoding="utf-8")
    monkeypatch.setattr(local_models, "MODELS_DIR", models)
    assert local_models.delete_model("../mine.gguf")["ok"] is False and (tmp_path / "mine.gguf").exists()
    assert local_models.delete_model(str(tmp_path / "mine.gguf"))["ok"] is False and (tmp_path / "mine.gguf").exists()
    assert local_models.delete_model("a.gguf")["ok"] is True and not (models / "a.gguf").exists()


def test_the_terminal_is_a_real_shell(tmp_path, monkeypatch):
    import json
    import time

    import arena.web.app as web
    from arena import terminal

    monkeypatch.setattr(web, "_chosen_ws", lambda: tmp_path)
    client, head = web.app.test_client(), {"X-Arena-Token": web._API_TOKEN}
    have = [s["id"] for s in client.get("/api/consoles", headers=head).get_json()["shells"]]
    shell = "cmd" if "cmd" in have else have[0]
    cid = client.post("/api/consoles", json={"shell": shell}, headers=head).get_json()["id"]
    try:
        client.post(f"/api/consoles/{cid}", json={"cols": 90, "rows": 20}, headers=head)
        client.post(f"/api/consoles/{cid}", json={"data": "echo made-it> here.txt\r"}, headers=head)
        end = time.time() + 15
        while not (tmp_path / "here.txt").exists() and time.time() < end:
            time.sleep(0.1)
        assert "made-it" in (tmp_path / "here.txt").read_text(encoding="utf-8")
        client.post(f"/api/consoles/{cid}", json={"data": "exit\r"}, headers=head)
        out = client.get(f"/api/consoles/{cid}", headers=head).get_data(as_text=True)
        assert "made-it" in out and json.loads(out.strip().rsplit("data: ", 1)[1]) == {"end": True}
    finally:
        terminal.close_consoles()
    assert client.post("/api/consoles", json={"shell": "format c:"}, headers=head).status_code == 400
    assert client.get("/api/consoles", headers={"X-Arena-Token": "wrong"}).status_code == 403


def test_agent_starts_on_the_picked_repository(monkeypatch):
    import json

    import arena.web.app as web

    assert web._coding_repo({}) is None
    assert web._coding_repo({"repo": {"id": 5, "name": "../../etc"}}) is None
    repo = web._coding_repo({"repo": {"id": 5, "name": "me/shop", "branch": "main", "extra": 1}})
    assert repo == {"id": 5, "owner": "me", "name": "shop", "branch": "main"}

    sent = []

    class Reply:
        headers, error = {}, None

        def __init__(self, status, body):
            self.status_code, self.text = status, json.dumps(body)

    class Engine:
        reply = Reply(200, {"sessionId": "s1"})

        def wait_ready(self, _):
            return True

        def native_preflight(self, _):
            return {"cx": "from the page"}

        def request(self, path, body=None, **kw):
            sent.append((path, body))
            return self.reply

    engine = Engine()
    monkeypatch.setattr(web, "ENGINE", engine)
    boot, error = web._coding_create_session("fix it", repo, ["linear"])
    assert (boot["session_id"], error) == ("s1", None)
    path, body = sent[0]
    assert path == "/api/coding-agent/sessions" and body["cx"] == "from the page"
    assert (body["repoId"], body["repoOwner"], body["repoName"], body["baseBranch"], body["message"], body["enabledConnectors"]) == (5, "me", "shop", "main", "fix it", ["linear"])
    engine.reply = Reply(400, {"error": "branch_not_found"})
    assert web._coding_create_session("fix it", repo, [])[1] == "That branch doesn't exist any more. Pick another one."


def test_notes_to_the_model_never_lead_a_message():
    from arena import history_sync

    note = "<background_memory mode=\"silent\">\nUses tabs.\n</background_memory>\n\nbuild a shop"
    led = history_sync.led_by("Build a shop", note)
    assert led.startswith("Build a shop\n\n<background") and history_sync.own_words(led) == "build a shop"
    assert history_sync.clean_title("Build a shop <background_memory mode=") == "Build a shop"
    assert history_sync.led_by("T", "plain words") == "plain words"


def test_copying_a_repository_keeps_unsaved_work(monkeypatch, tmp_path):
    import subprocess

    import arena.web.app as web

    run = lambda cwd, *a: subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@t", *a], cwd=cwd, check=True, capture_output=True)
    origin = tmp_path / "me" / "shop.git"
    seed = tmp_path / "seed"
    seed.mkdir()
    run(seed, "init", "-q", "-b", "main")
    (seed / "a.txt").write_text("one", encoding="utf-8")
    run(seed, "add", "."), run(seed, "commit", "-qm", "1")
    run(tmp_path, "clone", "-q", "--bare", str(seed), str(origin))
    (seed / "a.txt").write_text("fixed", encoding="utf-8")
    run(seed, "commit", "-qam", "2"), run(seed, "push", "-q", str(origin), "HEAD:refs/pull/7/head")
    real = web._git
    monkeypatch.setattr(web, "_git", lambda g, args, cwd, timeout=600: real(g, [str(origin) if str(a).startswith("https://github.com/") else a for a in args], cwd, timeout))
    client, head = web.app.test_client(), {"X-Arena-Token": web._API_TOKEN}
    here = tmp_path / "code"
    here.mkdir()
    copy = lambda **kw: client.post("/api/coding/copy", json={"repo": "me/shop", "path": str(here), **kw}, headers=head)
    assert copy().get_json()["folder"] == str(here / "shop") and (here / "shop" / "a.txt").read_text() == "one"
    assert copy(pr=7).status_code == 200 and (here / "shop" / "a.txt").read_text() == "fixed"
    (here / "shop" / "a.txt").write_text("my own edit", encoding="utf-8")
    r = copy(pr=7)
    assert r.status_code == 409 and (here / "shop" / "a.txt").read_text() == "my own edit"
    assert copy(repo="--upload-pack=x/y").status_code == 400 and copy(pr="7; rm").status_code == 400


def test_closing_the_window_on_github_returns_to_arena():
    import time

    from arena.engine import BrowserEngine

    class Window:
        native = None

        def __init__(self):
            self.loads = []

        def hide(self):
            pass

        def load_url(self, url):
            self.loads.append(url)

    for host, want in (("github.com", ["https://arena.ai"]), ("arena.ai", [])):
        engine = BrowserEngine()
        engine.window, engine.loaded, engine.host = Window(), True, host
        engine.close_pane()
        end = time.time() + 1
        while engine.window.loads != want and time.time() < end:
            time.sleep(0.02)
        time.sleep(0.1)
        assert engine.window.loads == want


def test_a_chats_files_are_saved_only_inside_the_picked_folder(monkeypatch, tmp_path):
    import arena.web.app as web

    saved = {}
    monkeypatch.setattr(web, "_load_chat", lambda cid: {"id": CHAT, "title": "Blender house", "messages": []})
    monkeypatch.setattr(web, "_save_chat", lambda cid, **kw: saved.update(kw))
    client, head = web.app.test_client(), {"X-Arena-Token": web._API_TOKEN}
    put = lambda *names: client.post(f"/api/chats/{CHAT}/save-files", json={"path": str(tmp_path / "out"), "files": [{"path": n, "content": "x = 1"} for n in names]}, headers=head)
    r = put("a.py", "lib/b.py").get_json()
    assert r["written"] == 2 and (tmp_path / "out" / "lib" / "b.py").read_text() == "x = 1" and saved["workspace"] == r["folder"]
    for bad in ("../evil.py", "C:/evil.py", ""):
        assert put("ok.py", bad).status_code == 400
    assert not (tmp_path / "evil.py").exists() and not list(tmp_path.rglob("ok.py")), "one bad name and nothing is written"


def test_search_sources_keep_their_place():
    from arena import contracts

    raw = {"url": "https://nodejs.org/en/download", "title": "Node.js", "favicon": "x", "charLocation": [55, "x", -1]}
    want = [{"url": raw["url"], "title": "Node.js", "at": [55]}]
    assert contracts.source_list(raw) == want == contracts.source_list([raw, {"url": "javascript:alert(1)"}, "x", None])
    line = r'ac:{"toolCallId":"citation-source","argsTextDelta":"{\"source\":{\"url\":\"https://go.dev/doc\",\"charLocation\":[72]}}"}'
    lane, kind, value = contracts.parse_line(line)
    assert (lane, kind) == ("a", "source") and contracts.source_list(value) == [{"url": "https://go.dev/doc", "title": "", "at": [72]}]
    assert contracts.parse_line('ac:{"toolCallId":"citation-source","argsTextDelta":"[broken"}') is None


def test_a_picture_outlives_its_one_hour_link(monkeypatch, tmp_path):
    import arena.web.app as web

    old, new = (f"https://files.example/u/pic.png?X-Amz-Signature={k}" for k in ("old", "new"))
    monkeypatch.setattr(web, "CHATS_DIR", tmp_path)
    monkeypatch.setattr(web, "_load_chat", lambda cid: {"id": CHAT, "eval_id": CHAT, "messages": [{"media": [{"url": old}]}]})
    monkeypatch.setattr(web, "_arena_get_json", lambda path, **kw: ({"messages": [{"experimental_attachments": [{"url": new}]}]}, None, 200))
    asked = []

    def fetch(url, timeout=0):
        asked.append(url[-3:])
        return web._MediaResponse(403 if url == old else 200, b"PNG", "image/png")

    monkeypatch.setattr(web, "_media_get", fetch)
    client = web.app.test_client()
    get = lambda name="pic.png", key=web._PREVIEW_TOKEN: client.get(f"/chat-media/{key}/{CHAT}/{name}")
    assert get().data == b"PNG" and asked == ["old", "new"]
    assert get().data == b"PNG" and len(asked) == 2, "the second look comes from this PC"
    assert get(key="x").status_code == 403 and get("page.html").status_code == 400 and get("other.png").status_code == 404
    assert [f.name for f in (tmp_path / CHAT / "media").iterdir()] == ["pic.png"]


def test_a_newly_signed_link_is_not_a_new_answer():
    from arena import history_sync

    link = "![p.png](https://files.example/p.png?X-Amz-Date={0}&X-Amz-Signature={0})".format
    chat = [{"role": "user", "text": "a tent"}, {"role": "assistant", "text": "", "media": [{"url": "x"}]}]
    for day in ("1", "2"):
        chat, added = history_sync.merge_messages(chat, [{"role": "user", "text": "a tent"}, {"role": "assistant", "text": link(day)}])
        assert added == 0 and len(chat) == 2


def test_each_project_in_the_default_folder_gets_its_own(monkeypatch, tmp_path):
    import arena.web.app as web

    monkeypatch.setattr(web.workspace, "PROJECTS_DIR", tmp_path)
    name = lambda ask: web._new_project_dir(ask).name
    assert name("Make a tiny one-page tip calculator with a bill field, a tip field and the total.") == "tiny-one-page-tip-calculator"
    assert name("build me a snake game") == "snake-game" and name("I want a landing page for my coffee shop in Lagos") == "landing-page"
    assert name("../../etc") and web._new_project_dir("../../etc").parent == tmp_path
    (tmp_path / "snake-game").mkdir()
    assert name("build me a snake game") == "snake-game", "an empty folder is used"
    (tmp_path / "snake-game" / "a.txt").write_text("x")
    assert name("build me a snake game") == "snake-game-2", "a used one never is"


def test_only_the_commands_on_the_list_run_without_asking():
    from arena.permissions import listed

    mine = ["git status", "pytest *", " npm  test "]
    for ok in ("git status", " git  status ", "pytest", "pytest -q tests", "npm test"):
        assert listed(ok, mine), ok
    for no in ("git status -s", "pytest-evil", "git push", "", "pytest -q && del x", "pytest > out.txt", "pytest $HOME",
               "pytest\ndel x", "pytest -c evil"):
        assert not listed(no, mine), no
    assert not listed("rm -rf /", ["rm -rf /", "rm *", "*"]) and not listed("git status", None)


def test_files_are_found_by_name_first(monkeypatch, tmp_path):
    import arena.web.app as web

    for f in ("src/app.py", "app/readme.md", "node_modules/app.js", ".git/app", "docs/my-app.txt"):
        (tmp_path / f).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / f).write_text("x")
    monkeypatch.setattr(web, "_workspace_dir", lambda: tmp_path)
    r = web.app.test_client().get("/api/workspace/find?q=APP", headers={"X-Arena-Token": web._API_TOKEN}).get_json()
    assert r["files"] == ["src/app.py", "docs/my-app.txt", "app/readme.md"]


def test_release_notes_keep_pull_request_numbers():
    from arena.updater import plain_notes

    assert plain_notes("- Fixes from [#31](https://x/31) and [#32](https://x/32) (#33) 1a2b3c4d") == ["Fixes from #31 and #32"]
    assert plain_notes("- " + "word " * 80)[0].endswith("word…")


def test_updates_take_the_file_that_fits_how_the_app_was_installed(monkeypatch, tmp_path):
    from arena import updater

    names = ["Arena-Desktop.exe", "Arena-Desktop-Portable.exe", "Arena-Desktop-Setup.exe", "Arena-Desktop.AppImage"]
    release = {"assets": [{"name": n} for n in names]}
    got = lambda **kw: (updater.pick_asset(release, **kw) or {}).get("name")
    assert got(platform="win32") == "Arena-Desktop.exe" and got(platform="linux") == "Arena-Desktop.AppImage", "what 1.9 picks"
    for kind, want in (("setup", names[2]), ("appimage", names[3]), ("none", None)):
        monkeypatch.setattr(updater, "KIND", kind)
        assert got() == want
    ran, setup = [], tmp_path / "s.exe"
    setup.write_bytes(b"MZ")
    monkeypatch.setattr(updater, "KIND", "setup")
    monkeypatch.setattr(updater, "WHATSNEW_FILE", tmp_path / "w.json")
    monkeypatch.setattr(updater, "status", lambda: {"state": "ready", "path": str(setup), "version": "2.0.1"})
    monkeypatch.setattr(updater.subprocess, "Popen", lambda args, **kw: ran.append(args))
    assert updater.apply()["ok"] and ran == [[str(setup), "--update"]]


def test_a_replaced_file_under_the_same_version_is_an_update():
    from arena import updater

    seen = {"version": "2.0.0", "sha": "a"}
    newer = lambda latest, sha, was: updater.is_newer(latest, "2.0.0", sha, was)
    assert newer("2.0.1", "", None) and not newer("1.9.5", "b", seen)
    assert newer("2.0.0", "b", seen)
    for sha, was in (("a", seen), ("b", None), ("", seen), ("b", {"version": "1.0.0", "sha": "a"})):
        assert not newer("2.0.0", sha, was)


def test_deepseeks_own_tool_marks_are_understood():
    from arena import agent
    bar = "\uff5c\uff5cDSML\uff5c\uff5c "
    said = (f'Looking.\n<{bar}calls>\n<{bar}invoke name="mcp__blender__get_scene_info"><arguments>{{"limit": 30}}</arguments></{bar}parameter>\n'
            f'</{bar}invoke>\n</{bar}calls>')
    call, = agent.parse_tool_calls(said)
    assert call["name"] == "mcp__blender__get_scene_info" and agent.coerce_mcp_arguments(call) == {"limit": 30}
    assert agent.strip_tool_calls(said).strip() == "Looking."
    native = '<\uff5cDSML\uff5cinvoke name="read_file"><\uff5cDSML\uff5cparameter name="path" string="true">a.py</\uff5cDSML\uff5cparameter></\uff5cDSML\uff5cinvoke>'
    assert agent.parse_tool_calls(native)[0]["params"]["path"] == "a.py"
