"""Gives the installed program file itself the logo and colour picked in the app, not only its shortcuts (Windows).

A running program can't be changed. So the app starts this as it closes, and it works on a copy:
    arena-engine.exe --wear "<Arena Desktop.exe>" "<icon.ico>" "<note to leave when it worked>" <process id to wait for>
The copy takes the original's place in one step, or not at all.
"""
import ctypes
import os
import shutil
import struct
import time
from pathlib import Path

ICON, GROUP = 3, 14  # RT_ICON, RT_GROUP_ICON


def _group(images: list) -> bytes:
    """The table that says which picture is which size. Same as in an .ico file, but with ids instead of places."""
    return struct.pack("<3H", 0, 1, len(images)) + b"".join(head + struct.pack("<H", n) for n, (head, _data) in enumerate(images, 1))


def read_ico(raw: bytes) -> list:
    """[(the first 12 bytes of its entry, its picture)] for every size in an .ico file."""
    zero, kind, count = struct.unpack_from("<3H", raw)
    if (zero, kind) != (0, 1) or not 0 < count <= 32:
        raise ValueError("not an icon")
    out = []
    for n in range(count):
        entry = raw[6 + 16 * n:22 + 16 * n]
        size, at = struct.unpack_from("<2I", entry, 8)
        if at + size > len(raw):
            raise ValueError("icon is cut off")
        out.append((entry[:12], raw[at:at + size]))
    return out


def put_icon(exe: Path, images: list) -> None:
    from ctypes import wintypes as w
    k = ctypes.WinDLL("kernel32", use_last_error=True)
    each = ctypes.WINFUNCTYPE(w.BOOL, w.HMODULE, ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p)
    each_language = ctypes.WINFUNCTYPE(w.BOOL, w.HMODULE, ctypes.c_void_p, ctypes.c_void_p, w.WORD, ctypes.c_void_p)
    k.LoadLibraryExW.restype, k.LoadLibraryExW.argtypes = w.HMODULE, (w.LPCWSTR, w.HANDLE, w.DWORD)
    k.EnumResourceNamesW.argtypes = (w.HMODULE, ctypes.c_void_p, each, ctypes.c_void_p)
    k.EnumResourceLanguagesW.argtypes = (w.HMODULE, ctypes.c_void_p, ctypes.c_void_p, each_language, ctypes.c_void_p)
    k.FreeLibrary.argtypes = (w.HMODULE,)
    k.BeginUpdateResourceW.restype, k.BeginUpdateResourceW.argtypes = w.HANDLE, (w.LPCWSTR, w.BOOL)
    k.UpdateResourceW.argtypes = (w.HANDLE, ctypes.c_void_p, ctypes.c_void_p, w.WORD, ctypes.c_void_p, w.DWORD)
    k.EndUpdateResourceW.argtypes = (w.HANDLE, w.BOOL)

    def must(ok):
        if not ok:
            raise ctypes.WinError(ctypes.get_last_error())
        return ok

    lib, found = must(k.LoadLibraryExW(str(exe), None, 0x2)), {ICON: [], GROUP: []}  # as data, without running it
    for kind in found:
        names = []
        k.EnumResourceNamesW(lib, kind, each(lambda _m, _t, name, _p: names.append(name) or True), None)
        for name in names:
            if name and name < 0x10000:  # a number; Electron's own icons all are
                k.EnumResourceLanguagesW(lib, kind, name, each_language(lambda _m, _t, _n, lang, _p, name=name, kind=kind: found[kind].append((name, lang)) or True), None)
    k.FreeLibrary(lib)
    if not found[GROUP]:
        raise ValueError("the program has no icon to replace")
    main, language = min(found[GROUP])  # Windows shows the first one
    job = must(k.BeginUpdateResourceW(str(exe), False))
    try:
        for name, lang in found[ICON]:
            must(k.UpdateResourceW(job, ICON, name, lang, None, 0))
        for kind, name, data in [(ICON, n, d) for n, (_h, d) in enumerate(images, 1)] + [(GROUP, main, _group(images))]:
            must(k.UpdateResourceW(job, kind, name, language, data, len(data)))
        for name, lang in found[GROUP]:  # others pointed at pictures that are gone now
            if name != main:
                must(k.UpdateResourceW(job, GROUP, name, lang, None, 0))
    except BaseException:
        k.EndUpdateResourceW(job, True)
        raise
    must(k.EndUpdateResourceW(job, False))


def wear(exe: str, ico: str, wait_for: int = 0) -> int:
    program, images = Path(exe), read_ico(Path(ico).read_bytes())
    copy = program.with_name(program.stem + ".look.tmp")
    if wait_for:
        k = ctypes.windll.kernel32
        k.OpenProcess.restype = ctypes.c_void_p
        handle = k.OpenProcess(0x100000, False, wait_for)  # SYNCHRONIZE
        if handle:
            k.WaitForSingleObject(ctypes.c_void_p(handle), 20_000)
            k.CloseHandle(ctypes.c_void_p(handle))
    try:
        shutil.copy2(program, copy)
        put_icon(copy, images)
        for _ in range(10):
            try:
                os.replace(copy, program)  # refused while the app runs, so opening it again quickly is safe
                ctypes.windll.shell32.SHChangeNotify(0x08000000, 0, None, None)
                return 0
            except PermissionError:
                time.sleep(0.5)
        return 1
    finally:
        copy.unlink(missing_ok=True)


def main(args: list) -> int:
    exe, ico, note, pid = args
    if wear(exe, ico, int(pid)):
        return 1
    # The app reads this at its next close: the same icon on the same file means there's nothing to do.
    Path(note).write_text(f"{ico}|{os.path.getsize(exe)}", encoding="utf-8")
    return 0
