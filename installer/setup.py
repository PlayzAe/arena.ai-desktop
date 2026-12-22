"""The window people see when they install or update Arena Desktop on Windows.

It asks and shows progress. The work itself is done by the installer that electron-builder makes
(desktop/installer/installer.nsh), which scripts/build.py puts inside this program. It runs quietly
behind this window. The screens are desktop/src/installer.tsx, the same ones as in the app.

    Arena-Desktop-Setup.exe             the window
    Arena-Desktop-Setup.exe --update    the app starts it like this: it begins at once and opens the app after
    Arena-Desktop-Setup.exe /S          no window at all
"""
from __future__ import annotations

import ctypes
import json
import os
import shutil
import struct
import subprocess
import sys
import tempfile
import threading
import time
import winreg
from ctypes import wintypes
from pathlib import Path

NAME = "Arena Desktop"
EXE = f"{NAME}.exe"
ROAMING, LOCAL = Path(os.environ["APPDATA"]), Path(os.environ["LOCALAPPDATA"])
UNINSTALL = r"Software\Microsoft\Windows\CurrentVersion\Uninstall"
OLD_KEY = UNINSTALL + r"\ArenaDesktop"  # versions 1.x
MARK = b"ARENA-SETUP"  # follows the real installer and its length. See setup_window() in scripts/build.py
QUIET = 0x08000000  # CREATE_NO_WINDOW


def bundle(name: str) -> Path:
    return Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent)) / name


FACTS = json.loads(bundle("facts.json").read_text(encoding="utf-8")) if bundle("facts.json").is_file() else {"version": "0", "size": 1}


def unpack(to: Path, tell=lambda done: None) -> None:
    """Copy the real installer out of this program."""
    with open(sys.executable, "rb") as f:
        f.seek(-80, os.SEEK_END)  # PyInstaller's archive ends the file and says how long it is; ours sits right before it
        end = f.seek(0, os.SEEK_CUR) + 80 - int.from_bytes(f.read(4), "big") - len(MARK) - 8
        f.seek(end)
        size, mark = struct.unpack("<Q", f.read(8))[0], f.read(len(MARK))
        if mark != MARK:
            raise RuntimeError("This download is incomplete. Get Arena-Desktop-Setup.exe again.")
        f.seek(end - size)
        left = size
        with open(to, "wb") as out:
            while left:
                part = f.read(min(left, 1 << 22))
                if not part:
                    raise RuntimeError("This download is incomplete. Get Arena-Desktop-Setup.exe again.")
                out.write(part)
                left -= len(part)
                tell(1 - left / size)


def read(key: str, name: str) -> str:
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, key) as k:
            return str(winreg.QueryValueEx(k, name)[0])
    except OSError:
        return ""


def installed() -> tuple:
    """(version, folder) of a 2.x copy on this PC, or ("", None)."""
    with winreg.CreateKey(winreg.HKEY_CURRENT_USER, UNINSTALL) as k:
        for n in range(winreg.QueryInfoKey(k)[0]):
            sub = f"{UNINSTALL}\\{winreg.EnumKey(k, n)}"
            if sub != OLD_KEY and read(sub, "DisplayName") == NAME:
                folder = Path(read(sub, "UninstallString").split('"')[1]).parent
                if (folder / EXE).is_file():
                    return read(sub, "DisplayVersion"), folder
    return "", None


def number(version: str) -> tuple:
    return tuple(int("".join(c for c in part if c.isdigit()) or 0) for part in version.split("."))


def known_folder(guid: str) -> Path:
    """Where Windows really keeps the Desktop or Downloads: people move them, and OneDrive does too."""
    path, raw = ctypes.c_wchar_p(), (ctypes.c_byte * 16)()
    ctypes.windll.ole32.CLSIDFromString(guid, ctypes.byref(raw))
    ctypes.windll.shell32.SHGetKnownFolderPath(ctypes.byref(raw), 0, None, ctypes.byref(path))
    return Path(path.value or Path.home())


DESKTOP = known_folder("{B4BFCC3A-DB2C-424C-B029-7FE99A87C641}")
DOWNLOADS = known_folder("{374DE290-123F-4565-9164-39C4925E467B}")


def old_copies() -> list:
    """Copies of 1.x people downloaded and kept: Arena-Desktop.exe, Arena-Desktop (1).exe. Never a 2.x file, never this one."""
    me = Path(sys.executable).resolve()
    return [f for place in (DESKTOP, DOWNLOADS) for f in sorted(place.glob("Arena-Desktop*.exe"))
            if not any(w in f.name.lower() for w in ("setup", "uninstall", "portable")) and f.resolve() != me]


def recycle(path: Path) -> None:
    """To the Recycle Bin, so it can be brought back."""
    class Op(ctypes.Structure):
        _fields_ = [("hwnd", wintypes.HWND), ("wFunc", wintypes.UINT), ("pFrom", wintypes.LPCWSTR), ("pTo", wintypes.LPCWSTR),
                    ("fFlags", ctypes.c_ushort), ("aborted", wintypes.BOOL), ("maps", ctypes.c_void_p), ("title", wintypes.LPCWSTR)]
    op = Op(wFunc=3, pFrom=str(path) + "\0", fFlags=0x40 | 0x10 | 0x4 | 0x400)  # delete: keep in the bin, ask and show nothing
    ctypes.windll.shell32.SHFileOperationW(ctypes.byref(op))


def weight(folder: Path) -> int:
    total = 0
    for at, _dirs, files in os.walk(folder):
        for name in files:
            try:
                total += os.path.getsize(os.path.join(at, name))
            except OSError:
                pass
    return total


class Api:
    """What the page may ask for."""

    def __init__(self, update: bool):
        self._update, self._window, self._busy = update, None, False
        self._now = {"pct": 0, "step": "Getting ready"}
        self._folder = LOCAL / "Programs" / NAME

    def state(self) -> dict:
        have, folder = installed()
        old = read(OLD_KEY, "DisplayVersion") if (self._folder / "Arena-Desktop.exe").is_file() or read(OLD_KEY, "DisplayName") else ""
        self._folder = folder or self._folder
        mine = FACTS["version"]
        kind = "fresh"
        if have:
            kind = "update" if number(have) < number(mine) else "repair" if number(have) == number(mine) else "older"
        elif old:
            # 1.9's updater writes our number down before it starts us
            kind, have = "upgrade", old if number(old) < (2,) else "1.9"
        try:
            ui = json.loads((ROAMING / NAME / "ui.json").read_text(encoding="utf-8"))
        except (OSError, ValueError):
            ui = {}
        prefs = ui.get("prefs") or {}
        return {
            "kind": kind, "version": mine, "have": have, "path": str(self._folder), "auto": self._update,
            "chats": len(list((Path.home() / ".arena-personal" / "chats").glob("*/chat.json"))) if kind == "upgrade" else 0,
            "desk": kind in ("fresh", "upgrade") or (DESKTOP / f"{NAME}.lnk").is_file(),
            "login": bool(read(r"Software\Microsoft\Windows\CurrentVersion\Run", NAME)),
            "menu": kind in ("fresh", "upgrade") or bool(read(r"Software\Classes\Directory\shell\ArenaDesktop", "")),
            "old": [f.name for f in old_copies()] if kind in ("fresh", "upgrade") else [],
            "look": {"logo": ui.get("logo"), "theme": prefs.get("theme"), "accent": prefs.get("accent")},
        }

    def browse(self):
        import webview
        got = self._window.create_file_dialog(webview.FileDialog.FOLDER)
        return str(Path(got[0]) / NAME) if got else None

    def start(self, opts: dict) -> None:
        self._busy, self._now = True, {"pct": 0, "step": "Getting ready"}
        threading.Thread(target=self._work, args=(opts or {},), daemon=True).start()

    def progress(self) -> dict:
        return self._now

    def _work(self, opts: dict) -> None:
        box = Path(tempfile.mkdtemp(prefix="arena-setup-"))
        try:
            setup, folder = box / "arena-setup.exe", Path(opts.get("path") or self._folder)
            unpack(setup, lambda part: self._now.update(pct=6 * part))
            flags = "--updated" if self._update else " ".join(f"--{k}={int(bool(opts.get(k)))}" for k in ("desk", "login", "menu"))
            # Its scratch files go in our box, so we can see how far it is. It must not close this window:
            # 1.9's updater starts us from inside the folder that gets cleared.
            env = {**os.environ, "TEMP": str(box), "TMP": str(box), "ARENA_KEEP": f"{os.getpid()},{os.getppid()}"}
            # /D has to come last and without quotes, even when the path has spaces
            run = subprocess.Popen(f'"{setup}" /S {flags} /D={folder}', env=env, creationflags=QUIET)
            base, least, full = weight(box), weight(folder), FACTS["size"]
            unpacked = placed = 0
            while run.poll() is None:
                # Every file is written twice: unpacked in our box, then put in the folder, once the old ones are gone.
                there = weight(folder)
                least = min(least, there)
                unpacked, placed = max(unpacked, weight(box) - base), max(placed, there - least)
                self._now = {"pct": 6 + 88 * min(1.0, (unpacked + placed) / (2 * full)),
                             "step": "Copying files" if placed > full * 0.02 else "Unpacking the app" if unpacked > full * 0.01 else "Getting ready"}
                time.sleep(0.1)
            if run.returncode:
                raise RuntimeError("Windows stopped the installation. Close Arena Desktop if it's open, then try again.")
            self._folder = folder
            if not (folder / EXE).is_file():
                raise RuntimeError("The files didn't arrive. Your antivirus may have held them back.")
            self._now = {"pct": 96, "step": "Finishing"}
            if opts.get("old") and not self._update:
                for copy in old_copies():
                    recycle(copy)
            self._now = {"pct": 100, "step": "Finishing", "done": True}
        except Exception as e:  # noqa: BLE001 - the window shows it
            self._now = {**self._now, "error": str(e)}
        finally:
            self._busy = False
            shutil.rmtree(box, ignore_errors=True)

    def open(self) -> None:
        subprocess.Popen([str(self._folder / EXE)], cwd=str(self._folder), creationflags=0x00000008, close_fds=True)
        time.sleep(1.2)  # stay until the app is on screen, so there's never nothing
        self.close()

    def close(self) -> None:
        self._window.destroy()

    def paint(self, ground: str, ink: str) -> None:
        """The title bar gets the colours of the page, so the two look like one piece (Windows 11)."""
        hwnd = wintypes.HWND(self._window.native.Handle.ToInt64())
        rgb = [sum(int(c) << (8 * n) for n, c in enumerate(x[x.index("(") + 1:x.index(")")].split(",")[:3])) for x in (ground, ink)]
        dark = sum((rgb[0] >> s) & 255 for s in (0, 8, 16)) < 384
        for what, value in ((20, int(dark)), (35, rgb[0]), (34, rgb[0]), (36, rgb[1])):  # dark buttons, bar, border, title
            ctypes.windll.dwmapi.DwmSetWindowAttribute(hwnd, what, ctypes.byref(ctypes.c_int(value)), 4)


def without_window(args: list) -> int:
    """Hand everything to the real installer and wait for it."""
    box = Path(tempfile.mkdtemp(prefix="arena-setup-"))
    try:
        unpack(box / "arena-setup.exe")
        return subprocess.run([str(box / "arena-setup.exe"), *args], env={**os.environ, "ARENA_KEEP": f"{os.getpid()},{os.getppid()}"}).returncode
    finally:
        shutil.rmtree(box, ignore_errors=True)


def main() -> int:
    args = sys.argv[1:]
    if any(a.lower() == "/s" for a in args):
        return without_window(args)
    api = Api("--update" in args)
    try:
        import webview
        api._window = webview.create_window(NAME, str(bundle("ui") / "setup.html"), js_api=api, width=536, height=519,
                                            min_size=(356, 440), background_color="#121210")
        api._window.events.closing += lambda: not api._busy  # half an app is worse than waiting a moment
        webview.start(private_mode=True)
        return 0
    except Exception:  # noqa: BLE001 - no WebView2 on this PC: the plain installer still works
        return without_window([])


if __name__ == "__main__":
    sys.exit(main())
