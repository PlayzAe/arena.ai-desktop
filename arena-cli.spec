# -*- mode: python ; coding: utf-8 -*-
"""
PyInstaller spec for Arena.ai Desktop — native Windows app via pywebview + Flask.
Bundles static assets (HTML/CSS/JS) and the full arena package into a single .exe.
"""

import os

from PyInstaller.utils.hooks import collect_all

# The terminal needs winpty's own programs next to it (Windows only).
pty_data, pty_bin, pty_imports = collect_all('winpty') if os.name == 'nt' else ([], [], [])
pty_data = [d for d in pty_data if 'tests' not in d[1]]
pty_imports = [m for m in pty_imports if '.tests' not in m]

a = Analysis(
    ['arena-cli.py'],
    pathex=['.'],
    binaries=pty_bin,
    datas=[
        ('arena/web/static', 'arena/web/static'),
        ('assets/logo.svg', 'assets'),
        ('assets/logo.png', 'assets'),
        ('assets/arena-cli.ico', 'assets'),
    ] + pty_data,
    hiddenimports=[
        'arena',
        'arena.cli',
        'arena.api',
        'arena.auth',
        'arena.config',
        'arena.console',
        'arena.menu',
        'arena.models',
        'arena.desktop',
        'arena.web',
        'arena.web.app',
        # arena/web/app.py runs these parts in its own namespace (no import
        # statement names them, so PyInstaller must be told to bundle them).
        'arena.web.server',
        'arena.web.server.core',
        'arena.web.server.accounts',
        'arena.web.server.chats',
        'arena.web.server.library',
        'arena.web.server.stream',
        'arena.web.server.turns',
        'arena.web.server.arena_agent',
        'arena.web.server.local_agent',
        'arena.web.server.send',
        'arena.web.server.workspace',
        'arena.web.server.connectors',
        'arena.web.server.byok',
        'arena.web.server.devtools',
        'arena.local_models',
        'arena.hardware',
        'arena.terminal',
        'arena.skills',
        'arena.paths',
        'arena.providers',
        'arena.openai_server',
        'arena.engine_js',
        'arena.contracts',
        'arena.connectors',
        'arena.connector_setup',
        'arena.history_sync',
        'arena.permissions',
        'arena.crypto',
        'arena.updater',
        'arena.exe_icon',
        'arena.signed_release',
        'arena.pinned_https',
        'arena.sandbox_sync',
        'arena.native_agent',
        'arena.gateway',
        'arena.components',
        'arena.agent',
        'arena.workspace',
        'arena.engine',
        'arena.tools',
        'arena.tools.base',
        'arena.tools.file_tools',
        'arena.tools.shell_tools',
        'arena.tools.browser_mcp',
        'arena.tools.mcp',
        'arena.ui',
        'arena.ui.banner',
        'arena.ui.chat_box',
        'arena.ui.markdown',
        'arena.ui.theme',
        'rich',
        'rich.panel',
        'rich.table',
        'rich.text',
        'rich.markdown',
        'rich.syntax',
        'rich.console',
        'requests',
        'websocket',
        'flask',
        'flask.json',
        'flask.templating',
        'jinja2',
        'markupsafe',
        'werkzeug',
        'webview',
        'webview.platforms.edgechromium',
        'webview.platforms.winforms',
        'clr',
        'pythonnet',
        'pystray',
        'pystray._win32',
        'PIL',
        'PIL.Image',
    ] + pty_imports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=['tkinter', 'matplotlib', 'numpy', 'pandas', 'scipy'],
    noarchive=False,
)

pyz = PYZ(a.pure)

exe = os.environ.get('ARENA_ENGINE') or EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.datas,
    [],
    name='Arena-Desktop',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    # No UPX: packed one-file bootloaders are a common cause of Defender and
    # browser false positives on a download people are asked to trust.
    upx=False,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    icon='assets/arena-cli.ico',
    version='build/version_info.txt' if os.path.exists('build/version_info.txt') else None,
)

# The same program as a plain folder, for the Electron app: nothing to unpack, so it starts at once.
# Built only when asked for:  ARENA_ENGINE=1
if os.environ.get('ARENA_ENGINE'):
    COLLECT(
        EXE(pyz, a.scripts, [], exclude_binaries=True, name='arena-engine', console=False, upx=False,
            icon='assets/arena-cli.ico'),
        a.binaries, a.datas, upx=False, name='arena-engine')
