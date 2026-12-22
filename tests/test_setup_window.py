"""The installer's window: finding the real installer inside its own file, and changing a program's icon."""
import importlib.util
import re
import struct
import sys
from pathlib import Path

import pytest

windows = pytest.mark.skipif(sys.platform != "win32", reason="Windows only")
ROOT = Path(__file__).resolve().parent.parent


@pytest.fixture()
def setup():
    spec = importlib.util.spec_from_file_location("setup_window", ROOT / "installer" / "setup.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def program(payload: bytes) -> bytes:
    """A program laid out like scripts/build.py does it: code, our installer, then PyInstaller's archive and its last 88 bytes."""
    archive = b"files" * 50
    end = b"MEI\014\013\012\013\016" + (len(archive) + 88).to_bytes(4, "big") + b"\0" * 76
    return b"MZ code" + payload + struct.pack("<Q", len(payload)) + b"ARENA-SETUP" + archive + end


@windows
def test_the_real_installer_comes_out_whole(setup, monkeypatch, tmp_path):
    # It can hold anything, even the marks both sides look for.
    payload = b"MZ" + b"ARENA-SETUP" + b"MEI\014\013\012\013\016" + bytes(range(256)) * 40_000
    me = tmp_path / "Setup.exe"
    me.write_bytes(program(payload))
    monkeypatch.setattr(setup.sys, "executable", str(me))
    seen = []
    setup.unpack(tmp_path / "inner.exe", seen.append)
    assert (tmp_path / "inner.exe").read_bytes() == payload and seen[-1] == 1 and seen == sorted(seen)
    me.write_bytes(program(payload)[: -5000])  # a download that stopped early
    with pytest.raises((RuntimeError, OSError, struct.error)):
        setup.unpack(tmp_path / "inner.exe")


@windows
def test_versions_compare_as_numbers(setup):
    assert setup.number("1.9.5") < setup.number("1.10.0") < setup.number("2.0.0") == setup.number("2.0.0")


def test_an_icon_is_read_and_a_broken_one_refused():
    from arena.exe_icon import _group, read_ico

    a, b = b"small", b"bigger one"
    row = lambda size, data, at: struct.pack("<4B2H2I", size, size, 0, 0, 1, 32, len(data), at)
    raw = struct.pack("<3H", 0, 1, 2) + row(16, a, 38) + row(0, b, 43) + a + b
    images = read_ico(raw)
    assert [data for _head, data in images] == [a, b]
    table = _group(images)
    assert struct.unpack_from("<3H", table) == (0, 1, 2) and len(table) == 6 + 14 * 2 and table[-2:] == b"\2\0"
    for bad in (raw[:-1], b"\0\0\2\0\1\0" + raw[6:], struct.pack("<3H", 0, 1, 0)):
        with pytest.raises(ValueError):
            read_ico(bad)


@windows
def test_it_says_what_it_will_do(setup, monkeypatch, tmp_path):
    keys, new = {}, ["", None]
    monkeypatch.setattr(setup, "FACTS", {"version": "2.1.0", "size": 1})
    monkeypatch.setattr(setup, "read", lambda key, name: keys.get((key, name), ""))
    monkeypatch.setattr(setup, "installed", lambda: tuple(new))
    monkeypatch.setattr(setup, "old_copies", lambda: [])
    for name in ("LOCAL", "ROAMING", "DESKTOP"):
        monkeypatch.setattr(setup, name, tmp_path / name)
    kind = lambda: (lambda s: (s["kind"], s["have"]))(setup.Api(False).state())
    assert kind() == ("fresh", "")
    keys[(setup.OLD_KEY, "DisplayName")], keys[(setup.OLD_KEY, "DisplayVersion")] = "Arena Desktop", "1.8.0"
    assert kind() == ("upgrade", "1.8.0")
    keys[(setup.OLD_KEY, "DisplayVersion")] = "2.1.0"  # 1.9's updater writes the new number before it starts us
    assert kind() == ("upgrade", "1.9")
    for have, want in (("2.0.9", "update"), ("2.1.0", "repair"), ("2.10.0", "older")):
        new[:] = [have, tmp_path]
        assert kind() == (want, have)


@windows
def test_only_old_programs_are_offered_for_the_recycle_bin(setup, monkeypatch, tmp_path):
    for name in ("DESKTOP", "DOWNLOADS"):
        (tmp_path / name).mkdir()
        monkeypatch.setattr(setup, name, tmp_path / name)
    for f in ("DESKTOP/Arena-Desktop.exe", "DOWNLOADS/Arena-Desktop (1).exe", "DOWNLOADS/Arena-Desktop-Setup.exe",
              "DOWNLOADS/Arena-Desktop-Portable.exe", "DOWNLOADS/Arena-Desktop.zip", "DOWNLOADS/Arena-Desktop.exe"):
        (tmp_path / f).write_bytes(b"MZ")
    monkeypatch.setattr(setup.sys, "executable", str(tmp_path / "DOWNLOADS/Arena-Desktop.exe"))  # this very program
    assert [f.name for f in setup.old_copies()] == ["Arena-Desktop.exe", "Arena-Desktop (1).exe"]


@windows
@pytest.mark.parametrize("code, arrives, says", [(0, True, None), (2, True, "stopped the installation"), (0, False, "didn't arrive")])
def test_it_only_says_done_when_the_app_is_there(setup, monkeypatch, tmp_path, code, arrives, says):
    ran = []

    class Fake:
        returncode = None

        def __init__(self, line, **kw):
            ran.append(line)
            if arrives:
                (tmp_path / "My App").mkdir()
                (tmp_path / "My App" / setup.EXE).write_bytes(b"MZ")

        def poll(self):
            self.returncode = code
            return code

    monkeypatch.setattr(setup, "unpack", lambda to, tell: to.write_bytes(b"MZ"))
    monkeypatch.setattr(setup.subprocess, "Popen", Fake)
    api = setup.Api(False)
    api._work({"path": str(tmp_path / "My App"), "desk": True, "login": False, "menu": True})
    end = api.progress()
    assert (says in end["error"]) if says else end["done"]
    assert ran[0].endswith(f'" /S --desk=1 --login=0 --menu=1 /D={tmp_path / "My App"}')  # last, and never in quotes


def test_removing_the_app_deletes_nothing_of_yours_but_its_own_data():
    script = (ROOT / "desktop" / "installer" / "installer.nsh").read_text(encoding="utf-8")
    gone = re.findall(r"RMDir /r (.+)", script)
    assert gone == ['"$PROFILE\\.arena-personal"', '"$PROFILE\\.arena-cli"', '"$APPDATA\\${PRODUCT_NAME}"']
    before = script[: script.index("RMDir /r")]
    assert before.rstrip().endswith("${if} $askPurge == ${BST_CHECKED}"), "only when the box was ticked"
