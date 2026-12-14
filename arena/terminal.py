"""Cross-platform built-in interactive terminal manager for Arena Desktop.

Supports Windows (PowerShell / cmd.exe persistent shell with UTF-8 output and
working-directory tracking) and Linux/macOS (native POSIX PTY with /bin/bash or
/bin/sh). Zero external C dependencies — bundles cleanly in PyInstaller EXEs
and works completely offline.
"""

from __future__ import annotations

import os
import platform
import queue
import re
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
