"""Cross-platform built-in interactive terminal manager for Arena Desktop.

Supports Windows (PowerShell / cmd.exe persistent shell with UTF-8 output and
working-directory tracking) and Linux/macOS (native POSIX PTY with /bin/bash or
/bin/sh). Zero external C dependencies — bundles cleanly in PyInstaller EXEs
and works completely offline.
"""

from __future__ import annotations

import codecs
import os
import platform
import queue
import re
import shutil
import signal
import subprocess
import threading
import time
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

IS_WINDOWS = platform.system() == "Windows"

_CWD_MARKER_RE = re.compile(r"__ARENA_CWD__:([^\r\n]+)")
_MAX_BUFFER_CHUNKS = 400


class TerminalSession:
    """One persistent interactive shell session."""

    def __init__(self, cwd: Path, shell: Optional[str] = None):
        self.id = uuid.uuid4().hex[:10]
        self.cwd = str(cwd if cwd.exists() else Path.home())
        self.created_at = time.time()
        self.alive = False
        self.exit_code: Optional[int] = None
        self.shell_name = ""
        self._proc: Optional[subprocess.Popen] = None
        self._master_fd: Optional[int] = None
        self._lock = threading.Lock()
        self._subscribers: List[queue.Queue] = []
        self._history: List[str] = []
        self._start(shell)

    def _broadcast(self, event: Dict[str, Any]) -> None:
        if event.get("type") == "output":
            text = event.get("data") or ""
            if text:
                with self._lock:
                    self._history.append(text)
                    if len(self._history) > _MAX_BUFFER_CHUNKS:
                        self._history = self._history[-_MAX_BUFFER_CHUNKS:]
        with self._lock:
            subs = list(self._subscribers)
        for q in subs:
            try:
                q.put_nowait(event)
            except queue.Full:
                pass

    def _emit_text(self, raw: str) -> None:
        if not raw:
            return
        # Extract hidden CWD sentinel lines emitted after commands on Windows
        cleaned_lines = []
        cwd_changed = False
        for line in raw.splitlines(keepends=True):
            m = _CWD_MARKER_RE.search(line)
            if m:
                new_cwd = m.group(1).strip()
                if new_cwd and os.path.isdir(new_cwd):
                    self.cwd = new_cwd
                    cwd_changed = True
                stripped = _CWD_MARKER_RE.sub("", line)
                if stripped.strip():
                    cleaned_lines.append(stripped)
            else:
                cleaned_lines.append(line)
        text = "".join(cleaned_lines)
        if text:
            self._broadcast({"type": "output", "data": text})
        if cwd_changed:
            self._broadcast({"type": "cwd", "cwd": self.cwd})

    def _start(self, shell: Optional[str] = None) -> None:
        env = os.environ.copy()
        env["TERM"] = "xterm-256color"
        env["PYTHONIOENCODING"] = "utf-8"

        if not IS_WINDOWS:
            import pty
            chosen = shell or os.environ.get("SHELL") or ("/bin/bash" if os.path.exists("/bin/bash") else "/bin/sh")
            self.shell_name = Path(chosen).name
            master_fd, slave_fd = pty.openpty()
            self._master_fd = master_fd
            self._proc = subprocess.Popen(
                [chosen, "-i"],
                cwd=self.cwd,
                env=env,
                stdin=slave_fd,
                stdout=slave_fd,
                stderr=slave_fd,
                close_fds=True,
                start_new_session=True,
            )
            os.close(slave_fd)
            self.alive = True
            threading.Thread(target=self._read_posix, daemon=True, name=f"term-{self.id}").start()
            return

        # Windows: persistent PowerShell (fallback cmd.exe) with UTF-8 pipe I/O
        if shell and shell.lower() == "cmd":
            cmd = ["cmd.exe", "/Q"]
            self.shell_name = "cmd.exe"
        else:
            cmd = [
                "powershell.exe",
                "-NoLogo",
                "-NoProfile",
                "-ExecutionPolicy", "Bypass",
                "-Command", "-",
            ]
            self.shell_name = "powershell.exe"
        self._proc = subprocess.Popen(
            cmd,
            cwd=self.cwd,
            env=env,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            bufsize=0,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0x08000000),
        )
        self.alive = True
        if self.shell_name == "powershell.exe" and self._proc.stdin is not None:
            init = (
                "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; "
                "[Console]::InputEncoding = [System.Text.Encoding]::UTF8; "
                "Write-Output ('__ARENA_CWD__:' + (Get-Location).Path)\n"
            )
            try:
                self._proc.stdin.write(init.encode("utf-8"))
                self._proc.stdin.flush()
            except OSError:
                pass
        threading.Thread(target=self._read_windows, daemon=True, name=f"term-{self.id}").start()

    def _read_posix(self) -> None:
        fd = self._master_fd
        try:
            while fd is not None:
                try:
                    chunk = os.read(fd, 4096)
                except OSError:
                    break
                if not chunk:
                    break
                self._emit_text(chunk.decode("utf-8", errors="replace"))
        finally:
            self.alive = False
            if self._proc is not None:
                try:
                    self.exit_code = self._proc.poll()
                except Exception:
                    pass
            self._broadcast({"type": "exit", "code": self.exit_code})

    def _read_windows(self) -> None:
        proc = self._proc
        stream = proc.stdout if proc else None
        try:
            while stream is not None:
                chunk = stream.read(4096)
                if not chunk:
                    break
                self._emit_text(chunk.decode("utf-8", errors="replace"))
        except OSError:
            pass
        finally:
            self.alive = False
            if proc is not None:
                try:
                    self.exit_code = proc.poll()
                except Exception:
                    pass
            self._broadcast({"type": "exit", "code": self.exit_code})

    def write(self, data: str) -> bool:
        if not self.alive or self._proc is None:
            return False
        text = str(data or "")
        if not IS_WINDOWS and self._master_fd is not None:
            try:
                os.write(self._master_fd, text.encode("utf-8"))
                return True
            except OSError:
                return False
        if self._proc.stdin is None:
            return False
        try:
            if self.shell_name == "powershell.exe" and text.endswith("\n"):
                # Echo the command cleanly and emit updated CWD right after it runs
                cmd_line = text.rstrip("\r\n")
                self._broadcast({"type": "output", "data": f"PS {self.cwd}> {cmd_line}\n"})
                wrapped = (
                    f"{cmd_line}\n"
                    "Write-Output ('__ARENA_CWD__:' + (Get-Location).Path)\n"
                )
                self._proc.stdin.write(wrapped.encode("utf-8"))
            else:
                self._proc.stdin.write(text.encode("utf-8"))
            self._proc.stdin.flush()
            return True
        except OSError:
            return False

    def interrupt(self) -> bool:
        if not self.alive or self._proc is None:
            return False
        if not IS_WINDOWS and self._master_fd is not None:
            try:
                os.write(self._master_fd, b"\x03")
                return True
            except OSError:
                return False
        try:
            os.kill(self._proc.pid, signal.CTRL_C_EVENT if hasattr(signal, "CTRL_C_EVENT") else signal.SIGINT)
            return True
        except Exception:
            return False

    def subscribe(self) -> tuple[queue.Queue, List[str]]:
        q: queue.Queue = queue.Queue(maxsize=256)
        with self._lock:
            self._subscribers.append(q)
            backlog = list(self._history)
        return q, backlog

    def unsubscribe(self, q: queue.Queue) -> None:
        with self._lock:
            if q in self._subscribers:
                self._subscribers.remove(q)

    def close(self) -> None:
        self.alive = False
        if self._master_fd is not None:
            try:
                os.close(self._master_fd)
            except OSError:
                pass
            self._master_fd = None
        if self._proc is not None:
            try:
                self._proc.terminate()
                self._proc.wait(timeout=1.5)
            except Exception:
                try:
                    self._proc.kill()
                except Exception:
                    pass
            self._proc = None

    def info(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "cwd": self.cwd,
            "shell": self.shell_name,
            "alive": self.alive,
            "platform": platform.system(),
        }


class TerminalManager:
    """Keeps one active workspace terminal session (resettable on demand)."""

    def __init__(self):
        self._lock = threading.Lock()
        self._session: Optional[TerminalSession] = None

    def get_or_start(self, cwd: Path, shell: Optional[str] = None) -> TerminalSession:
        with self._lock:
            if self._session is None or not self._session.alive:
                self._session = TerminalSession(cwd=cwd, shell=shell)
            return self._session

    def current(self) -> Optional[TerminalSession]:
        with self._lock:
            return self._session if (self._session and self._session.alive) else None

    def reset(self, cwd: Path, shell: Optional[str] = None) -> TerminalSession:
        with self._lock:
            if self._session is not None:
                self._session.close()
            self._session = TerminalSession(cwd=cwd, shell=shell)
            return self._session

    def close_all(self) -> None:
        with self._lock:
            if self._session is not None:
                self._session.close()
                self._session = None


TERMINAL = TerminalManager()


# ---------- Real consoles, for the version 2 window ----------
# A console session (ConPTY on Windows, a PTY elsewhere) runs the user's own shell with their own profile, so
# colours, progress bars, Ctrl+C and full-screen programs work like in any terminal window.

def shells() -> List[Dict[str, Any]]:
    """The shells this computer really has."""
    found = []

    def add(sid, name, argv):
        if argv and argv[0]:
            found.append({"id": sid, "name": name, "argv": argv})

    if IS_WINDOWS:
        add("ps", "PowerShell", [shutil.which("powershell.exe"), "-NoLogo", "-ExecutionPolicy", "RemoteSigned", "-NoExit"])
        add("pwsh", "PowerShell 7", [shutil.which("pwsh.exe"), "-NoLogo", "-ExecutionPolicy", "RemoteSigned", "-NoExit"])
        add("cmd", "Command Prompt", [shutil.which("cmd.exe")])
        git = shutil.which("git.exe")
        for root in {Path(git).parent.parent if git else None, Path(os.environ.get("ProgramFiles", "")) / "Git"} - {None}:
            if (root / "bin" / "bash.exe").is_file():
                add("bash", "Git Bash", [str(root / "bin" / "bash.exe"), "--login", "-i"])
                break
        if shutil.which("wsl.exe") and Path(os.environ.get("LOCALAPPDATA", ""), "wsl").exists() or _wsl_has_distro():
            add("wsl", "Linux (WSL)", [shutil.which("wsl.exe")])
    else:
        own = os.environ.get("SHELL")
        for path in dict.fromkeys(filter(None, [own, shutil.which("zsh"), shutil.which("bash"), "/bin/sh"])):
            if os.path.exists(path) and all(s["name"] != Path(path).name for s in found):
                add(Path(path).name, Path(path).name, [path, "-l"])
    return found


def _wsl_has_distro() -> bool:
    try:
        import winreg
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Microsoft\Windows\CurrentVersion\Lxss") as key:
            return winreg.QueryInfoKey(key)[0] > 0
    except (ImportError, OSError):
        return False


class Console:
    """One shell in a real console."""

    def __init__(self, shell: Dict[str, Any], cwd: str, cols: int = 100, rows: int = 24):
        self.id, self.shell, self.cwd = uuid.uuid4().hex[:12], shell["id"], cwd
        self.alive, self._lock, self._subs, self._past = True, threading.Lock(), [], ""
        env = dict(os.environ, TERM="xterm-256color", COLORTERM="truecolor")
        for secret in ("ARENA_PARENT_PID", "ARENA_PORT", "ARENA_UI_DIR"):
            env.pop(secret, None)
        if IS_WINDOWS:
            import winpty
            self._pty = winpty.PtyProcess.spawn(shell["argv"], cwd=cwd, env=env, dimensions=(rows, cols))
        else:
            import pty
            self._master, slave = pty.openpty()
            self.resize(cols, rows)
            self._pty = subprocess.Popen(shell["argv"], cwd=cwd, env=env, stdin=slave, stdout=slave, stderr=slave,
                                         close_fds=True, start_new_session=True)
            os.close(slave)
        threading.Thread(target=self._read, daemon=True, name=f"console-{self.id}").start()

    def _read(self) -> None:
        decoder = codecs.getincrementaldecoder("utf-8")("replace")
        try:
            while True:
                text = self._pty.read(65536) if IS_WINDOWS else decoder.decode(os.read(self._master, 65536))
                if not text and not self.running():
                    break
                self._tell(text)
        except (EOFError, OSError):
            pass
        self.alive = False
        self._tell(None)

    def _tell(self, text: Optional[str]) -> None:
        with self._lock:
            self._past = (self._past + (text or ""))[-200_000:]
            for q in self._subs:
                q.put(text)

    def running(self) -> bool:
        return self._pty.isalive() if IS_WINDOWS else self._pty.poll() is None

    def subscribe(self) -> tuple[queue.Queue, str]:
        q: queue.Queue = queue.Queue()
        with self._lock:
            self._subs.append(q)
            return q, self._past

    def unsubscribe(self, q: queue.Queue) -> None:
        with self._lock:
            if q in self._subs:
                self._subs.remove(q)

    def write(self, text: str) -> None:
        if IS_WINDOWS:
            self._pty.write(text)
        else:
            os.write(self._master, text.encode("utf-8"))

    def resize(self, cols: int, rows: int) -> None:
        if IS_WINDOWS:
            self._pty.setwinsize(rows, cols)
        else:
            import fcntl
            import struct
            import termios
            fcntl.ioctl(self._master, termios.TIOCSWINSZ, struct.pack("HHHH", rows, cols, 0, 0))

    def close(self) -> None:
        self.alive = False
        try:
            if IS_WINDOWS:
                # The shell's children too, or a dev server started in it would keep running unseen.
                subprocess.run(["taskkill", "/F", "/T", "/PID", str(self._pty.pid)], capture_output=True,
                               creationflags=0x08000000, timeout=10)
                self._pty.close(force=True)
            else:
                os.killpg(self._pty.pid, signal.SIGHUP)
        except (OSError, subprocess.SubprocessError, EOFError):
            pass


CONSOLES: Dict[str, Console] = {}


def close_consoles() -> None:
    for console in list(CONSOLES.values()):
        console.close()
    CONSOLES.clear()
