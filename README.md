<p align="center">
  <img src="assets/logo.svg" alt="Arena Desktop logo" width="96" />
</p>

<h1 align="center">Arena Desktop</h1>

<p align="center">
  <b>An unofficial desktop app for <a href="https://arena.ai">arena.ai</a> — chat, battles, a real Agent Mode,
  and models that can work on the files on your machine, all in one window.</b>
</p>

<div align="center">
  <a href="https://github.com/PlayzAe/arena.ai-desktop/stargazers"><img src="https://img.shields.io/github/stars/PlayzAe/arena.ai-desktop?style=flat-square&color=crimson" alt="GitHub stars" /></a>
  <a href="https://github.com/PlayzAe/arena.ai-desktop/releases/latest"><img src="https://img.shields.io/github/v/release/PlayzAe/arena.ai-desktop?style=flat-square" alt="Latest release" /></a>
  <img src="https://img.shields.io/badge/version-1.9.5-brightgreen?style=flat-square" alt="v1.9.5" />
  <img src="https://img.shields.io/badge/models-400%2B-10B981?style=flat-square" alt="400+ models" />
  <img src="https://img.shields.io/badge/Platform-Windows%20%26%20Linux_(macOS%20planned)-blue?style=flat-square" alt="Platform" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-green?style=flat-square" alt="MIT license" /></a>
</div>

<p align="center">
  <img src="docs/screenshots/v195-01-home-dark.png" alt="Arena Desktop 1.9.5 home screen" width="900" />
</p>

> [!IMPORTANT]
> Arena Desktop is an **unofficial, community-built client**. It is not affiliated with or endorsed by Arena AI Inc.
> You sign in with your own arena.ai account and are responsible for following arena.ai's terms.
> The app never solves human checks for you — when arena.ai asks for one, you complete it yourself.

> [!TIP]
> **v2.0 Community Poll (open for 1 month):** Help decide how I should build the **Arena Desktop v2.0** UI (**Electron + React** vs. keeping **pywebview + React**) while keeping the Python backend.
> **[Vote in Discussion #33 →](https://github.com/PlayzAe/arena.ai-desktop/discussions/33)** · See the full [Roadmap: v2.0](#roadmap-v20) below or open a PR / edit `README.md` to suggest ideas.

---

<a id="calabar-build-hackathon-2026"></a>
<details>
<summary><b>Calabar Build Hackathon 2026 — Submission Overview (Judges: click to expand · regular visitors can ignore)</b></summary>

<br>

> [!NOTE]
> **Note for regular GitHub visitors:** This collapsible section is only for **Tech Conference Calabar — Calabar Build Hackathon 2026** (Dec 14–19, 2026) judges and will be removed after the event.
>
> **Important note on compiled binaries:** The public [GitHub Releases](https://github.com/PlayzAe/arena.ai-desktop/releases) tab still holds the regular pre-sprint `v1.9.5` download and **does NOT contain the hackathon compiled build**. To run or test the hackathon sprint features, either run/compile from this repository using the commands below or message **Moses ([@PlayzAe](https://github.com/PlayzAe))** directly and we will send you the pre-compiled Windows `.exe` / Linux binary.

- **Event:** Tech Conference Calabar — **Calabar Build Hackathon 2026** (*"Solve Local Problems with Global Solutions"*, sprint Dec 14–16, 2026)
- **Team Name:** `[Team Name — TBD]`
- **Team Members (4):** **Moses** ([@PlayzAe](https://github.com/PlayzAe)) · **Fifi** · **Ella** · **Ogar**
- **Builds on an existing project?** **Yes** — built on the open-source **Arena Desktop (`v1.9.5`)** codebase (MIT license). All sprint work built during Dec 14–16 is separated below with direct file links.

<details>
<summary><b>Summary, Verified Traction &amp; The 3 Local Problems We Solve</b></summary>

<br>

#### Verified Traction (386 Real Binary Downloads in Just One Week — Zero Marketing)
Before the hackathon sprint even ended, Arena Desktop `v1.9.5` already proved strong organic demand **with zero ads, zero paid promotion, and no marketing push** (GitHub Releases & Traffic Insights, Dec 2026):
- **386 direct binary downloads in 1 week** on `v1.9.5` alone (`218` Windows Setup installers, `146` Windows Portable EXEs, `22` Linux x86_64 binaries)
- **1,611 repository views** (`431` unique visitors) and **620 Git clones** (`294` unique cloners) in the last 14 days
- **100% organic search discovery** across Google (`229`), GitHub (`64`), Brave Search (`51`), Yandex (`36`), Bing (`28`), ChatGPT (`11`), and DuckDuckGo (`7`)

<p align="center">
  <img src="docs/screenshots/v195-traction-downloads.png" alt="GitHub Releases v1.9.5 — 386 binary downloads in one week" width="760" />
</p>

#### The 3 Local Problems We Solve (Calabar, Cross River State & Nigeria)
1. **University Students across ALL Departments (Arts, Law, Business, Medicine & CS at UNICAL, CRUTECH & Nigerian polytechnics) priced out of AI & hit by data/power drops:**
   Paid AI subscriptions ($10–$20/month, **₦35,000+/month**) and paid academic research tools (Elicit/Jenni/Paperpal) require USD cards and stop working without data. Arena Desktop gives **any** student **400+ cloud models for ₦0/month**, **Direct Hugging Face Offline AI (`.gguf` — zero Ollama, zero internet)** auto-scored to their laptop's specs, **Final Year Project Chapters 1–5 guidance**, and **free OpenAlex / Crossref peer-reviewed paper search with verified DOIs & APA citations**.
2. **Small Business Owners (Watt Market, Marian Market, Ogoja, Calabar caterers & tailors) blocked by paywalls and broken formats:**
   Local vendors don't know which AI model to pick and receive `.webp` images that blur or fail on WhatsApp Business. Arena Desktop puts Text, Image, Website Generation, and Live Web Search in one window with **Blind Battle**, optional **Nigeria & SME quick-start templates**, and **one-click PNG/JPG export**.
3. **Nigerian Freelancers & Independent Builders competing against $50–$200/month toolchains:**
   Arena Desktop combines a **Local Agent** (5-level permissions), **built-in cross-platform Terminal**, **Git Changes & diff viewer**, **Merge mode**, **Plugins (`Connectors + MCP + SKILL.md`)**, **real in-place `/compact`**, and **BYOK fallback** in one ~27 MB desktop app.

</details>

<details>
<summary><b>Sprint Work Built During Dec 14–16, 2026 (Separated from Existing v1.9.5 — Clickable Repo Links)</b></summary>

<br>

Judges can click any file below to inspect the exact sprint implementation:

| Sprint Feature (Dec 14–16) | Direct Repo Links | Local Problem Solved |
|---|---|---|
| **Hardware Spec Scanner & Zero-Ollama Hugging Face Offline AI (`.gguf`)** — scans CPU (Intel/AMD/Apple), RAM, and laptop/desktop GPU VRAM (`nvidia-smi`/WMI/`lspci`/`sysctl`), scores 10 live-verified Hugging Face `.gguf` models (`SmolLM2 360M` → `Qwen 2.5 14B`) as `Recommended` / `Compatible` / `Tight` / `Too heavy`, native *"Choose `.gguf` file on PC"* picker, auto-fetches prebuilt `llama-server` CPU runtime, and detects Ollama installs | [`arena/hardware.py`](arena/hardware.py), [`arena/local_models.py`](arena/local_models.py), [`arena/web/server/devtools.py`](arena/web/server/devtools.py), [`arena/web/static/js/16-byok.js`](arena/web/static/js/16-byok.js) | Lets ANY student (Arts, Law, Business, CS) run offline AI safely matched to their exact laptop (₦0 data, zero Ollama setup) |
| **Installable Agent Skills (`SKILL.md`), Unified Plugins (`All \| Connectors \| Skills`) & Free Academic Paper Search** — drag-and-drop or import any `SKILL.md`, rename/toggle/delete skills, auto-chunk huge 10,000-line skills to fit Arena/local context, built-in **Final Year Project (Chapters 1–5)** & **Universal Deep Research** skills, plus free **OpenAlex / Crossref** paper & DOI citation search (`/research <topic>`, zero API key) | [`arena/skills.py`](arena/skills.py), [`arena/web/server/devtools.py`](arena/web/server/devtools.py), [`arena/web/server/byok.py`](arena/web/server/byok.py), [`arena/web/server/send.py`](arena/web/server/send.py), [`arena/web/static/js/18-pages.js`](arena/web/static/js/18-pages.js) | Gives university students in ANY department free verified peer-reviewed citations & thesis guidance (replaces paid Elicit/Jenni/Paperpal plans) |
| **Clean Modular Side Panel (`Ctrl+.`, `Ctrl+Shift+F`, `Ctrl+Shift+D`), Real In-Place `/compact` & Multi-Message Queue** — unclutters the right panel into selectable tabs (**Context**, **Files**, **Changes** with live `git diff`, **Plugins**) + customize toggles; `/` slash command menu in composer; real AI-backed in-place `/compact` (stays in the same chat, Auto-compact `128K`–`5M`); real multi-message queue while generating | [`arena/web/server/chats.py`](arena/web/server/chats.py), [`arena/web/server/devtools.py`](arena/web/server/devtools.py), [`arena/web/static/js/19-devtools.js`](arena/web/static/js/19-devtools.js), [`arena/web/static/js/07-render.js`](arena/web/static/js/07-render.js), [`arena/web/static/js/09-composer.js`](arena/web/static/js/09-composer.js) | Clean, balanced desktop UX with real token savings and uninterrupted multi-step workflows |
| **Built-in Cross-Platform Terminal (`Ctrl+\``)** — non-intrusive resizable bottom drawer with persistent shell (`powershell.exe` on Windows, native POSIX PTY on Linux/macOS), `cd` tracking, command history, and `Ctrl+C` | [`arena/terminal.py`](arena/terminal.py), [`arena/web/server/devtools.py`](arena/web/server/devtools.py), [`arena/web/static/js/19-devtools.js`](arena/web/static/js/19-devtools.js) | Gives students & freelancers an integrated dev terminal (`git`, `python`, `npm`, `pytest`) without disturbing AI chat |
| **Rounded Composer Redesign, Git/GitHub Awareness & Live Context Breakdown** — decluttered pill-rounded composer with outside meta bar (Folder, Git branch `*N`, Terminal, Permissions, Workspace Sync) + Claude-style multi-segment Context Breakdown (`Messages`, `MCP tools`, `System tools`, `Memory`, `Skills`, `System`, `Free`, live local `n_ctx`) | [`arena/web/static/ui.css`](arena/web/static/ui.css), [`arena/web/static/js/17-toolbar.js`](arena/web/static/js/17-toolbar.js), [`arena/web/server/devtools.py`](arena/web/server/devtools.py), [`arena/web/static/js/19-devtools.js`](arena/web/static/js/19-devtools.js) | Clean, non-intimidating UI for everyday users with pro-grade branch & context visibility for developers |
| **Global Search Palette (`Ctrl+K`), Sidebar Folder Grouping, Pinning & Smart Chat Titles** — instant modal search across Chats, Code, Settings, Connectors & Templates; `Recent` / `Folders` sidebar grouping + persistent Pinning; cleaner topic-only chat titles stripping conversational filler and file paths | [`arena/web/static/js/19-devtools.js`](arena/web/static/js/19-devtools.js), [`arena/web/static/js/06-data.js`](arena/web/static/js/06-data.js), [`arena/web/server/stream.py`](arena/web/server/stream.py), [`arena/web/server/core.py`](arena/web/server/core.py) | Fast navigation across large study notes, business chats, and multi-repo coding projects |
| **Customizable Quick-Start Templates (`Settings → Appearance`)** — globally useful defaults (*Final Year Project Chapters 1–5*, *OpenAlex Research Papers*, *Study Tutor*, *Essay & Case Brief*, *Build a Web App*, *Web Lookup*) + optional *Nigeria & SME Pack* (₦ captions & WhatsApp flyers) + one-click toggle to hide templates completely | [`arena/web/static/js/08-render2.js`](arena/web/static/js/08-render2.js), [`arena/web/static/js/12-settings.js`](arena/web/static/js/12-settings.js) | Welcomes first-time students and global users alike without locking anyone into regional presets |
| **One-Click PNG / JPG Image Export** — server-side Pillow conversion (`POST /api/media/save` with `format: "png" \| "jpg"`) + `PNG` button on generated image cards | [`arena/web/server/connectors.py`](arena/web/server/connectors.py), [`arena/web/static/js/07-render.js`](arena/web/static/js/07-render.js) | Fixes Arena's `.webp` outputs so business logos and flyers share cleanly on WhatsApp Business & Instagram |
| **Plan Usage & Rate-Limit Popover + 7-Day Activity Tracker** — visual daily credits meter, active cooldown bar, and 7-day usage breakdown from sidebar click | [`arena/web/static/js/19-devtools.js`](arena/web/static/js/19-devtools.js), [`arena/web/static/js/12-settings.js`](arena/web/static/js/12-settings.js) | Helps heavy free-tier users track daily quotas and rate-limit resets transparently |
| **Silent Memory Framing, Local Models & Agent Toggle Fix & Notification Controls** — prevents AI models from answering background `MEMORY.md` blocks, fixes selecting Local Models & Agent in Permissions, and adds 4 soft notification sounds (`Subtle`, `Chime`, `Bell`, `Pop`) + per-event switches | [`arena/web/server/core.py`](arena/web/server/core.py), [`arena/web/static/js/07-render.js`](arena/web/static/js/07-render.js), [`arena/web/static/js/12-settings.js`](arena/web/static/js/12-settings.js) | Makes long multi-session coding and study memory clean and unobtrusive |
| **Auth/Accounts Sync & Model Availability Diagnostics** — fixes stale "Current" badge on expired sessions, 5s failure cache TTL, startup cookie fallback, `Arena Max` model tagging, and auto-refresh on `model_unavailable` | [`arena/web/server/accounts.py`](arena/web/server/accounts.py), [`arena/web/server/core.py`](arena/web/server/core.py), [`arena/models.py`](arena/models.py), [`arena/contracts.py`](arena/contracts.py), [`arena/web/server/turns.py`](arena/web/server/turns.py) | Removes sign-in confusion and cryptic HTTP 400 errors on restricted/retired models |
| **Automated Sprint Verification Suite** — 24 end-to-end tests covering skills/chunking, OpenAlex papers, in-place `/compact`, auth sync, PNG/JPG export, hardware scoring, Git diffs, and terminal sessions | [`tests/test_v195_hackathon.py`](tests/test_v195_hackathon.py) | Verifies sprint code on both Windows (`625 passed`) and Linux (`599 passed`) without regressions |

</details>

<details>
<summary><b>Scalability &amp; Production Readiness (Already Proven at 386 Downloads/Week Organically · ₦0 Server Cost)</b></summary>

<br>

- **Proven Organic Pull (386 Downloads in 1 Week With Zero Promotion):** Reaching **386 direct binary downloads in a single week** (screenshot above: `218` Setup installers + `146` Portable EXEs + `22` Linux binaries) happened with **no marketing push, no ads, and no active social promotion** — simply organic search and word of mouth. Scaling adoption into the thousands is directly achievable once we put deliberate online presence, campus demos, and community content behind a product users are already searching for and installing on their own.
- **₦0 Marginal Server Cost (Local-First Architecture):** Every copy of Arena Desktop runs directly on the user's own Windows or Linux machine with no central proxy server, no database bill, and no user credentials ever leaving the device (Windows DPAPI / POSIX `0600` encryption). Growing from 386 weekly downloads to 10,000+ active users adds **₦0 in backend hosting costs**.
- **Offline & Campus Distribution:** The ~27 MB portable `.exe` and Setup installer can be shared over USB flash drives or campus Wi-Fi across UNICAL, CRUTECH, and Cross River tech hubs — paired with lightweight Hugging Face `.gguf` models (`SmolLM2 360M` → `Qwen 2.5 3B`, auto-scored to each laptop's CPU/RAM/GPU with zero Ollama needed) so students in low-bandwidth computer labs work completely offline.
- **Built-In Platform Resilience:** Users are never locked to one provider. Even if any single free web service changes limits, the same app runs **Zero-Ollama Local Offline AI (Hugging Face `.gguf` / Ollama)** or **BYOK** (free-tier Gemini API, Groq, OpenRouter, OpenAI, Anthropic) out of the box.
- **Auto-Updates & Cross-Platform Reach:** Built-in GitHub Releases updater + community Linux support (`START_ARENA_DESKTOP.sh` and x86_64 binary) + open v2.0 architecture roadmap ([Discussion #33](https://github.com/PlayzAe/arena.ai-desktop/discussions/33)).

</details>

<details>
<summary><b>How to Run or Compile the Hackathon Build Yourself (Windows &amp; Linux)</b></summary>

<br>

> The public [GitHub Releases](https://github.com/PlayzAe/arena.ai-desktop/releases) page still hosts the standard pre-sprint `v1.9.5` release — **it does not include the hackathon sprint compiled binaries yet**. Judges can either run/compile from source below, or contact **Moses ([@PlayzAe](https://github.com/PlayzAe))** directly to receive the compiled hackathon `.exe` / Linux binary right away.

**Run directly from source (fastest — ~30 seconds):**
```bash
git clone https://github.com/PlayzAe/arena.ai-desktop.git
cd arena.ai-desktop
python -m venv .venv

# Windows (PowerShell):
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe arena-cli.py

# Linux / macOS:
.venv/bin/python -m pip install -r requirements.txt
./START_ARENA_DESKTOP.sh
```

**Compile the standalone Windows executables yourself (`dist/release/Arena-Desktop.exe` & `Arena-Desktop-Setup.exe`):**
```powershell
.venv\Scripts\python.exe -m pip install pyinstaller
.venv\Scripts\python.exe scripts\build.py
```

**Compile the standalone Linux x86_64 binary yourself (`dist/release/Arena-Desktop-linux-x86_64`):**
```bash
.venv/bin/python -m pip install pyinstaller
.venv/bin/python scripts/build-js.py
.venv/bin/python -m PyInstaller arena-cli.py --noconfirm --onefile \
  --name Arena-Desktop-linux-x86_64 --distpath dist/release \
  --add-data "arena/web/static:arena/web/static" \
  --add-data "assets/logo.svg:assets" --add-data "assets/logo.png:assets" \
  --collect-submodules arena --hidden-import PIL --hidden-import PIL.Image
```

</details>

<details>
<summary><b>Sprint Screenshots (10 Uniform <code>1280×800</code> Views)</b></summary>

<br>

| Feature | Preview |
|---|---|
| **1. Home (Dark)** — Rounded composer, outside meta bar, Pinned/Folders sidebar & toggleable Global/Academic quick-start templates | <img src="docs/screenshots/v195-01-home-dark.png" alt="Home Dark" width="520" /> |
| **2. Home (Light)** — Crisp Light theme with the same clean composer & quick-start templates | <img src="docs/screenshots/v195-02-home-light.png" alt="Home Light" width="520" /> |
| **3. Hardware Spec Scan & Zero-Ollama Hugging Face Offline AI** — Auto-detected Intel/RAM/RTX GPU specs, `.gguf` file picker & hardware-scored models | <img src="docs/screenshots/v195-03-offline-ai-hardware.png" alt="Offline AI Hardware Scanner" width="520" /> |
| **4. Built-in Cross-Platform Terminal (`Ctrl+\``)** — Persistent PowerShell / Linux PTY drawer docked cleanly below chat | <img src="docs/screenshots/v195-04-terminal.png" alt="Built-in Terminal" width="520" /> |
| **5. Clean Modular Right Side Panel (`Ctrl+.`)** — Selectable `Context` / `Files` / `Changes` / `Plugins` tabs, Environment card, real token breakdown & Auto-compact (`Auto`, `128K`–`5M`) | <img src="docs/screenshots/v195-05-workspace-context-git.png" alt="Modular Side Panel and Context Breakdown" width="520" /> |
| **6. Global Search & Command Palette (`Ctrl+K`)** — Tabbed instant search across Chats, Code, Settings, Connectors & Templates | <img src="docs/screenshots/v195-06-global-search.png" alt="Global Search Palette" width="520" /> |
| **7. `/` Slash Command Menu & Sidebar Folders/Pinned** — Type `/` for installed Skills (`/final-year-project`, `/universal-deep-research`), `/compact`, `/research`, `/plugins` & more | <img src="docs/screenshots/v195-07-sidebar-folders.png" alt="Slash Command Menu and Sidebar Folders" width="520" /> |
| **8. Plan Usage & Rate-Limit Tracker** — Daily credits, active cooldown bar & 7-day usage breakdown | <img src="docs/screenshots/v195-08-usage-limits.png" alt="Usage Limits" width="520" /> |
| **9. Permissions & Local Models / Agent** — 5-level safety ladder (`Ask` → `Bypass`) & `Local Models & Agent` mode | <img src="docs/screenshots/v195-09-permissions-notifications.png" alt="Permissions" width="520" /> |
| **10. Unified Plugins (`All \| Connectors \| Skills`)** — Drag-and-drop `SKILL.md` installer, built-in Academic & Research skills + 112 guided MCP presets | <img src="docs/screenshots/v195-10-connectors.png" alt="Plugins Connectors and Skills" width="520" /> |

</details>

<details>
<summary><b>AI Tools Used (Hackathon Disclosure)</b></summary>

<br>

Per the Calabar Build Hackathon 2026 rules, here are the AI tools used during the sprint and what each was used for:
- **Claude:** Used for UI/UX design inspiration, layout direction, and design-system critique.
- **Antigravity (Gemini):** Used for technical research, hardware/runtime investigation, implementing sprint features (hardware spec scanner, zero-Ollama Hugging Face GGUF runner, installable Skills & OpenAlex academic search, modular side panel, real in-place `/compact`, cross-platform terminal, Global Search Palette, Git diff viewer, PNG export), automated regression testing across Windows & WSL Linux, and documentation.
- **Human Engineering (Moses & Team):** Code review, architecture direction, live manual testing, bug reporting, dead-code cleanup oversight, and hackathon demo production.
- **Arena.ai & Local Hugging Face GGUF (`SmolLM2-360M-Instruct`):** Used to verify both cloud and completely offline end-to-end chat workflows.

</details>

</details>

---

## Contents

- [Calabar Build Hackathon 2026](#calabar-build-hackathon-2026)
- [Download](#download)
- [What's new in v1.9.5](#whats-new-in-v195)
- [Screenshots](#screenshots)
- [Earlier versions](#earlier-versions)
- [What it does](#what-it-does)
- [How it works](#how-it-works)
- [Repository layout](#repository-layout)
- [Run from source](#run-from-source)
- [Tests](#tests)
- [Troubleshooting](#troubleshooting)
- [Limitations](#limitations)
- [Roadmap: v2.0](#roadmap-v20)
- [Roadmap: macOS and Linux](#roadmap-macos-and-linux)
- [Translations](#translations)
- [Contributing](#contributing)

## What's new in v1.9.5

A mini update fixing MCP connector issues, bringing Merge mode and local MCP servers to Arena.ai accounts, and adding community Linux support.

### New
- **Merge mode for Arena.ai accounts** (#24): two Arena.ai models answer, then Model A combines both replies into one final answer (Text and Web Search).
- **Local MCP servers now work with Arena.ai accounts**: enabled MCP servers (Blender, Visual Studio Code, Unreal Engine, etc.) run in Arena.ai Direct, Battle, Side by Side, Merge and Local Agent chats without needing an API key or picking a workspace folder first.
- **Unreal Engine MCP preset** added to the Connectors catalogue (supports UE 5.8+ built-in MCP or community bridges), plus Steam Blender and Linux app detection.
- **Live app scan in Connectors**: opening a detectable app preset scans your system with live progress and shows the detected path.
- **One-click guided setup across all 112 connectors & passive MCP**: every preset in Connectors offers confirmation-guarded setup and verification — installing plugins/add-ons/scripts for desktop apps (VS Code, IDA Pro, Blender, FreeCAD, Ableton Live, Ghidra, x64dbg, Obsidian Local REST API, Unity, Telegram, GitHub Docker), pre-warming npm/uv packages, detecting damaged Node.js/npm installs with one-click repair, and probing local/remote endpoints. Connected MCP servers stay passive during normal conversation until you explicitly ask to use them.
- **Larger Memory limits**: raised Memory caps to 25,000 characters for general and project `MEMORY.md` files (`15,000` for `AGENTS.md`), with a reminder in Settings not to store jailbreaks or rule-breaking prompts.
- **Linux launch & path support** contributed by [@HoseinLavaei](https://github.com/HoseinLavaei) (#27, #28, #29, #31): `START_ARENA_DESKTOP.sh` launcher (with argument forwarding), POSIX private config/cookie file permissions, and Linux `xdg-open` / clipboard / path fixes.

### Fixes
- **MCP Error 267 & HTTP errors (#32)**: fixed `WinError 267` when starting STDIO MCP servers (like `uvx blender-mcp`) if the workspace folder did not exist yet, auto-resolved runtime PATHs, and added clear actionable errors for unreachable or 404/405 HTTP MCP endpoints (like VS Code).
- **Connectors layout, drag & scroll**: centered the Connectors page, updated the MCP sub-label (`Arena.ai & your own models`), fixed dragging the vertical split handle between Workspace files and Connectors, and made the Connectors list scroll smoothly.
- **Bypass permissions**: Bypass mode now allows file reads, writes and commands both inside and outside the workspace without prompting, while still blocking catastrophic commands.
- **Cookie sign-in parsing**: cookie paste now handles multi-domain DevTools `Application -> Cookies` tables (filtering out non-Arena rows and `localStorage` lines), `Copy as cURL`, `Cookie:` headers and JSON exports, and warns when `copy(document.cookie)` omits `HttpOnly` auth cookies.
- **Chat titles & new-chat state**: provisional chat titles ignore pasted code blocks and code lines, Arena summary titles refresh sooner, and starting, leaving or deleting a chat resets per-chat state cleanly.
- **Setup warning pill alignment**: centered icon and balanced padding on "not found in the usual folders" badges.
- **Settings persistence & OpenAI endpoint fix** (#27, #29): fixed custom OpenAI-compatible endpoint handling and persisted appearance/sidebar settings cleanly across restarts.

## Earlier versions

<details>
<summary>What was new in v1.9.0</summary>

### New
- New look, new logo and app icon, and a light theme (Settings → Appearance: Dark, Light or Match Windows).
- Sidebar with chats grouped by day, instead of tabs along the top. Ctrl+B hides it.
- Settings and Connectors are full pages now, not popups.
- Connectors page: search, filters, real logos, and a clear split between Arena connectors and MCP servers.
- The header says whether your arena.ai account or your own API key is answering. They never mix.
- Your own keys now work in Text, Code and Web Search, and in more than one mode:
  - **Battle:** two of your models, names hidden until you vote.
  - **Side by Side:** two models you pick.
  - **Merge:** two models answer, then one combines them.
- Folder, permission mode and Workspace Sync sit in the message box, with tooltips.
- Answers type out smoothly. Appearance has switches for this, text size, reasoning and reduced motion.
- AI providers page: check which models your key can use.
- If npm on your PC is broken, the app says so and offers to repair Node.js.
- A Windows notification when a reply is fully finished while you're in another window. Quieter sounds, or none. (It now works without turning on the tray option.)

### Fixes
- Image generation: if arena.ai goes quiet, the app now reads the result from arena.ai's copy of the chat, shows the picture or arena.ai's own error, and never sends the request again by itself. Before, it could spend credits twice and show nothing.
- Generated images disappeared when you reopened a chat. They're saved with the chat now.
- Code mode said "Saved to your folder" after you had declined. "Send without saving files" now means that.
- The usage reset time says "tomorrow" when it is tomorrow.
- Approval requests no longer turn into "Declined by user" when you don't answer in time. The app waits for you.
- Bypass permissions now runs commands without asking, including chained ones. Commands that could wreck the computer are still blocked.
- A server error from your provider (500, 502, 503, 504) is retried twice. The error no longer shows raw HTML.
- Finish sounds played while a reply was still being written. Now it waits until everything is done.
- Usage showed the wrong number (4% used read as "96%"). It now matches, with the reset time.
- Hiding the sidebar broke the layout.
- The folder tree no longer shows a second time above the message box.
- A started chat keeps its folder.
- A React project's `index.html` no longer previews as a blank white box.
- Changing the model in a started chat keeps the chat.
- Updating keeps the old icon in Windows no more: setup refreshes it.

</details>

## Screenshots

Taken from the running 1.9.0 app. Click a section to open it, and click a picture to see it full size.

<details>
<summary><b>Chat and battles</b> (4 screenshots)</summary>
<br />

<table>
<tr><td width="50%" valign="top"><a href="docs/screenshots/v19-battle.png"><img src="docs/screenshots/v19-battle.png" alt="Battle: Two hidden models answer, then you vote." width="100%" /></a><br /><b>Battle</b><br /><sub>Two hidden models answer, then you vote.</sub></td><td width="50%" valign="top"><a href="docs/screenshots/v19-side-by-side.png"><img src="docs/screenshots/v19-side-by-side.png" alt="Side by Side: Two models you pick, same prompt." width="100%" /></a><br /><b>Side by Side</b><br /><sub>Two models you pick, same prompt.</sub></td></tr>
<tr><td width="50%" valign="top"><a href="docs/screenshots/v19-agent.png"><img src="docs/screenshots/v19-agent.png" alt="Agent Mode: arena.ai's agent, in the app." width="100%" /></a><br /><b>Agent Mode</b><br /><sub>arena.ai's agent, in the app.</sub></td><td width="50%" valign="top"><a href="docs/screenshots/v19-chat-light.png"><img src="docs/screenshots/v19-chat-light.png" alt="Direct, light theme: One model, one conversation." width="100%" /></a><br /><b>Direct, light theme</b><br /><sub>One model, one conversation.</sub></td></tr>
</table>

</details>

<details>
<summary><b>Code, search and images</b> (4 screenshots)</summary>
<br />

<table>
<tr><td width="50%" valign="top"><a href="docs/screenshots/v19-code.png"><img src="docs/screenshots/v19-code.png" alt="Code: A built site with a live preview link." width="100%" /></a><br /><b>Code</b><br /><sub>A built site with a live preview link.</sub></td><td width="50%" valign="top"><a href="docs/screenshots/v19-search.png"><img src="docs/screenshots/v19-search.png" alt="Web Search: Answers from the web." width="100%" /></a><br /><b>Web Search</b><br /><sub>Answers from the web.</sub></td></tr>
<tr><td width="50%" valign="top"><a href="docs/screenshots/v19-image.png"><img src="docs/screenshots/v19-image.png" alt="Image: Generated pictures stay in the chat." width="100%" /></a><br /><b>Image</b><br /><sub>Generated pictures stay in the chat.</sub></td><td width="50%" valign="top"><a href="docs/screenshots/v19-model-picker.png"><img src="docs/screenshots/v19-model-picker.png" alt="Model picker: Search, type tabs and model logos." width="100%" /></a><br /><b>Model picker</b><br /><sub>Search, type tabs and model logos.</sub></td></tr>
</table>

</details>

<details>
<summary><b>Working in your folder</b> (4 screenshots)</summary>
<br />

<table>
<tr><td width="50%" valign="top"><a href="docs/screenshots/v19-edits.png"><img src="docs/screenshots/v19-edits.png" alt="File edits: Each change shown as a diff, with undo." width="100%" /></a><br /><b>File edits</b><br /><sub>Each change shown as a diff, with undo.</sub></td><td width="50%" valign="top"><a href="docs/screenshots/v19-tools.png"><img src="docs/screenshots/v19-tools.png" alt="Commands: Command output right in the chat." width="100%" /></a><br /><b>Commands</b><br /><sub>Command output right in the chat.</sub></td></tr>
<tr><td width="50%" valign="top"><a href="docs/screenshots/v19-workspace.png"><img src="docs/screenshots/v19-workspace.png" alt="Workspace panel: Your folder's files next to the chat." width="100%" /></a><br /><b>Workspace panel</b><br /><sub>Your folder's files next to the chat.</sub></td><td width="50%" valign="top"><a href="docs/screenshots/v19-permissions.png"><img src="docs/screenshots/v19-permissions.png" alt="Permission modes: Ask, Accept edits, Auto, Plan or Bypass." width="100%" /></a><br /><b>Permission modes</b><br /><sub>Ask, Accept edits, Auto, Plan or Bypass.</sub></td></tr>
</table>

</details>

<details>
<summary><b>Settings, connectors and more</b> (6 screenshots)</summary>
<br />

<table>
<tr><td width="50%" valign="top"><a href="docs/screenshots/v19-modes.png"><img src="docs/screenshots/v19-modes.png" alt="Modes: Battle, Agent, Side by Side, Direct." width="100%" /></a><br /><b>Modes</b><br /><sub>Battle, Agent, Side by Side, Direct.</sub></td><td width="50%" valign="top"><a href="docs/screenshots/v19-connectors.png"><img src="docs/screenshots/v19-connectors.png" alt="Connectors: Arena connectors and MCP servers." width="100%" /></a><br /><b>Connectors</b><br /><sub>Arena connectors and MCP servers.</sub></td></tr>
<tr><td width="50%" valign="top"><a href="docs/screenshots/v19-settings.png"><img src="docs/screenshots/v19-settings.png" alt="Appearance: Dark, Light or Match Windows." width="100%" /></a><br /><b>Appearance</b><br /><sub>Dark, Light or Match Windows.</sub></td><td width="50%" valign="top"><a href="docs/screenshots/v19-notifications.png"><img src="docs/screenshots/v19-notifications.png" alt="Notifications: Sounds and the taskbar." width="100%" /></a><br /><b>Notifications</b><br /><sub>Sounds and the taskbar.</sub></td></tr>
<tr><td width="50%" valign="top"><a href="docs/screenshots/v19-providers.png"><img src="docs/screenshots/v19-providers.png" alt="AI providers: Use arena.ai or your own API key." width="100%" /></a><br /><b>AI providers</b><br /><sub>Use arena.ai or your own API key.</sub></td><td width="50%" valign="top"><a href="docs/screenshots/v19-home-light.png"><img src="docs/screenshots/v19-home-light.png" alt="Home, light theme: The start screen." width="100%" /></a><br /><b>Home, light theme</b><br /><sub>The start screen.</sub></td></tr>
</table>

</details>

<details>
<summary><b>Install and Windows notification</b> (2 screenshots)</summary>
<br />

<p align="center"><img src="docs/screenshots/v19-installer-ready.png" alt="Setup: the five install steps" width="300" /><br /><sub>One-click setup</sub></p>
<p align="center"><img src="docs/screenshots/v19-notification-toast.png" alt="Windows notification when a reply is finished" width="380" /><br /><sub>Windows tells you when a reply is finished</sub></p>

</details>

<details>
<summary>What was new in v1.8.0</summary>

### Connectors and MCP servers, rebuilt
- **Two tabs that never mix.** *Arena connectors* (Gmail, Drive, Supabase… run by arena.ai for the Arena Agent) and *MCP servers* (run by you, for the Local Agent and your own-key models). In own-key mode only MCP servers show.
- **110 MCP templates with logos**, searchable and filtered by category and by where they run. New: the hosted servers Claude lists as connectors (Slack, Notion, Linear, Asana, Atlassian, Canva, Figma, HubSpot, Stripe, PayPal, Square, Zapier, Shopify, Gmail, Google Calendar and Drive, Cloudflare, Vercel, Supabase and more), plus Tripo 3D, Higgsfield, 21st.dev Magic, Desktop Commander, Visual Studio Code, Browser MCP (Chrome and Brave), Android devices, OBS Studio, Minecraft, Telegram, YouTube transcripts, Firecrawl, n8n, Airtable, ElevenLabs, Docker and Kubernetes.
- **Guided setup.** Each template opens a three-step sheet: what it needs (checked live), its settings, then connect or sign in. Hosted servers sign in through your browser (`mcp-remote`), need no sign-in at all, or take an API key; the sheet says which.
- **Setup check and one-click installs.** Node.js, uv and Docker are detected. Install uses winget, then Chocolatey; with neither, you choose PowerShell (official script) or the download page. The first-run screen offers uv and Docker too.
- **Found on this PC.** Programs with a template (Blender, Godot, VS Code, OBS, Chrome, Brave, Telegram…) are listed first with a Set up button.
- **How MCP servers work** explained in the sheet itself.

### Your own API key
- **Check which models work.** After you add a provider, every chat model gets one tiny request: *Works*, *Not available for this key*, *Rate-limited* or *Busy*. Models your key cannot use are hidden from the picker.

### Fixes and security
- MCP servers launched through `.cmd` shims (npx, uvx) now get every argument quoted, so a URL or setting containing `&` or `|` cannot start a second command. Unsafe characters (`"`, `%`, line breaks) are refused; hosted URLs are validated.
- OAuth client secrets for "your own app" sign-ins are kept in a file, never on a command line.
- Hosted MCP servers that block unknown clients (403) now work: the app sends its own User-Agent.
- MCP servers no longer open an empty black command window.
- Added servers show their logo and name in the Connectors panel; the details sheet lists each tool with its description.
- A browser sign-in no longer freezes the connector list, waits up to 3 minutes, and says plainly when sign-in was not finished.
- First run: the Arena account check no longer holds up *Get started*.
- Account menu: the oversized arrow and the unstyled expired-session card are fixed.
- CI: the required check is now called **Unit testing**.

### Tests
- New suites for the templates, sign-in types, installers and the cmd quoting; every test passes on Windows. Checked live: 25 MCP servers connected for real, Linear's browser sign-in opened, and with a Gemini key the model called a DeepWiki MCP tool and answered from it.

</details>

<details>
<summary>What was new in v1.7.0</summary>

### Use your own AI: API keys and endpoints
- **Settings → AI providers** adds any provider with its endpoint and key: OpenAI, Google Gemini (AI Studio), OpenRouter, Anthropic (Claude), xAI (Grok), Groq, DeepSeek, Mistral, Qwen (Alibaba Cloud), Kimi (Moonshot), Z.ai (GLM), OpenCode Zen, Cerebras, Hugging Face, SambaNova, Vercel AI Gateway, Together, Fireworks, NVIDIA NIM, Perplexity, a local **Ollama** or **LM Studio**, or any **custom OpenAI-compatible** server. **Test** lists the models before you save; keys are encrypted on this computer and never shown again.
- Every model shows what it can do: **Can edit files** (tool calling), **Chat only**, **Vision**, and its **context window** (for example 1M for Gemini). **Check tools** sends one tiny request and records whether that model really calls tools.
- Your models appear in the Direct model picker with their logo. Tool-capable models come first.
- **First start asks** how you want to use the app: *Continue with Arena.ai* or *Use my own API key*. Switch any time in Settings → AI providers.

### Arena.ai and your own keys never mix
- Two modes: **Arena.ai account** or **My own API keys**. In own-key mode the app never talks to arena.ai: no sign-in needed, Arena chats and the Arena usage bar are hidden, and only Direct mode is available. In Arena mode your provider models are hidden and cannot be sent to.
- Own-key chats are stored apart (`source: byok`), belong to no Arena account, and a chat stays on the side it started on: an Arena chat cannot switch to a provider model or the other way round.

### Own-key chats that can work on your files
- With **Workspace Sync** on and a tool-capable model, the model gets native tools: list, read, search, write, edit, mkdir, delete, run commands (with live output and background servers), all under the same permission modes and Undo checkpoints as the Local Agent.
- Your **MCP connectors** are offered as tools too, so Gemini, GPT, Claude or a local model can drive x64dbg, Blender, Godot and the rest.
- It only acts when asked: "hi" gets a normal answer, never files or `npm install`.
- **Skills**: save a `SKILL.md` in Settings → AI providers (or keep one in the project's `.arena/skills` / `.claude/skills`), then start a message with `/skill-name` to use it. With tools on, the model can also load skills by itself. `AGENTS.md` and `MEMORY.md` reach the model like in the Local Agent.
- After each reply: tokens used (in/out), the model's context window, and the provider's rate-limit headroom and reset time when the provider reports them. **Auto-compact** leaves the oldest messages out of the request when a chat would overflow the context window (the saved chat keeps everything).

### Local OpenAI-compatible API (issue #17)
- Settings → AI providers → **Local OpenAI-compatible API** serves `http://127.0.0.1:20141/v1` (`/models`, `/chat/completions`, streaming and tools) with its own key, so IDEs and tools (Continue, Cline, Open WebUI, scripts using the `openai` package) can use your providers, and Arena's Direct models while you are signed in. Send `X-Session-Id` to keep one Arena conversation per client chat. Loopback only, key required, other Host headers refused.

### MCP, fixed and extended (issue #15)
- **HTTP MCP servers work from the UI.** The connector list used to mark every URL server "not supported"; the Add form now takes a URL (`http://127.0.0.1:3000/mcp`) and sends env lines as HTTP headers.
- **Legacy HTTP+SSE servers** (`/sse` + endpoint event) are supported, as used by x64dbg's plugin and many others.
- Newest protocol negotiated (`2025-06-18`, falls back to what the server speaks) with the `MCP-Protocol-Version` header; an expired session is reopened once instead of failing.
- Event streams are read as they arrive and as UTF-8 (they used to wait for 512 bytes and could garble non-English text).
- **22 new presets** for the programs people connect most: Blender, Godot, Unity, FreeCAD, Ableton Live, Figma Dev Mode, x64dbg, Ghidra, IDA Pro, Windows desktop, Excel, Obsidian, Notion, Jira & Confluence, Chrome DevTools, Context7, Brave Search, PostgreSQL, SQLite, Supabase, Stripe and Home Assistant (31 presets in total).
- `${VAR}` in a connector's arguments can name the connector's own env value, so keys stay out of the visible command line.

### Fixes
- Bypass permissions mode crashed the Local Agent (`KeyError: 'bypassPermissions'`).
- The local API refused to share its port silently with another program (Windows `SO_REUSEADDR`).
- Merged the 1.6.0 hardening and the capability roadmap from #13 and #14 (local files to the sandbox, project tree + editor, workspace auto-refresh, signed releases, Linux/macOS updater).

### Tests
- 65 new tests: providers (validation, key storage, capability detection, OpenAI/Gemini/Anthropic stream parsing incl. split UTF-8 and Gemini's index-less tool calls), own-key chats (mode separation, tool loop, MCP, skills, auto-compact), the local OpenAI API over real HTTP, and MCP transports against fake HTTP and legacy-SSE servers.
- Checked live: Gemini with a real key listed 30 chat models, wrote files into a project folder, ignored "hi", and called x64dbg's `debug_get_state` over MCP (80 tools) through both HTTP and SSE transports.

</details>

<details>
<summary>What was new in v1.6.0</summary>

### After the first 1.6.0 builds: fixes from real use
- **Dropped streams no longer lose the project.** After every Code turn the app asks Arena for the finished project (`/api/evaluation/webdev/<message id>`: every text file with its final content, the image names and the live site link) and brings your folder up to date. This is what fixes "Ready to build" showing locally while the real site was built on Arena.
- **Generated images are fetched while the sandbox still serves them**, as soon as `generate_image` finishes. After Arena deploys, it answers 404 for `/images/...`; the app then tells you which images it could not get instead of failing silently.
- **No more white "Local preview" box in Code mode.** The final `arena.site` link is kept per chat (it survives leaving and coming back). Arena forbids framing that site (`X-Frame-Options: SAMEORIGIN`), so **Preview** opens it in an app window and **Browser** in your browser.
- **Usage meter shows Arena's real number.** It reads Arena's daily-credit meter (`/api/me/pulse`): "N% of today's credits left", when they refresh, and a "Daily limit reached" state. The old bar guessed a percentage and could show 82% on a fresh install.
- **Project files panel and a file editor for Code dialogs.** Code chats now show a collapsible "Project files" tree of the chat's folder above the composer (it refreshes while the sandbox works), and any text file opens in the preview modal with an Edit/Save editor. Saves stay inside the chat's panel folder and are guarded against traversal, sensitive paths, binary content and oversized files.
- **One-click updates come to Linux and macOS.** The updater now picks the right release asset per platform (a one-file build or AppImage - never an installer or .dmg it could not swap in), checks the right executable header (PE/ELF/Mach-O), and replaces the binary with a POSIX swap helper that waits for the app to exit, installs atomically, records the version and relaunches - with the same failure marker as the Windows helper. Checksums and signatures from the previous step work on every platform.
- **Updates can be signature-verified.** When the maintainer pins a release public key (docs/RELEASE_SIGNING.md), the updater requires a detached Ed25519 signature and refuses to install anything that does not verify - a compromised release channel cannot substitute the binary anymore. All updater and media downloads also use a pinned HTTPS transport: one DNS resolve, vetted against private/internal ranges, with the socket pinned to that exact address, so rebinding and redirect tricks cannot reach your network.
- **The workspace tree keeps itself current.** Edits made outside the app (VS Code, builds, git) show up on their own: while the panel is open it polls a cheap folder-change stamp and reloads the tree - expanded folders included - only when something visible changed. Dependency and log folders never trigger refreshes.
- **Missing folder:** if the chosen folder was deleted, you get a clear message to pick another one. New installs default to `Documents\Arena Desktop`.

### About Arena's new daily limit
Arena added a daily credit limit to something that used to be free. Per [Arena's own help page](https://help.arena.ai/articles/3295820808-arena-troubleshooting-daily-usage-limits?lang=en), it is one pool of credits for every feature, your 24 hours start at your first prompt, and it resets after 24 hours. Arena staff have also said that failed generations count as usage. People report hitting the wall after two or three prompts, Battle mode included. Arena is going to lose its fans over this, and this app can do nothing about it: it will not bypass, hide or reset the limit. It only shows Arena's own meter and tells you when the credits are gone and when they come back.

### Code mode saves the whole project
- Arena's starter files (`package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/utils/cn.ts`) are saved next to the files the AI writes, in one folder.
- Images saved under `public/` are downloaded. `cp`, `mv` and `mkdir` from the sandbox are repeated locally.
- `npm install` runs on your PC (automatic in Accept edits and Bypass permissions, asks in other modes, never in Plan mode). Use **Run on this PC** to start the dev server and **Stop** to end it.
- Your own files are never overwritten by Arena's starter files.
- Project files you name in your message (for example an existing `kimi-k3.txt`) are sent to the AI with the message, so it edits your file instead of creating a new one.

### Install and update in one click

<p align="center">
  <img src="docs/screenshots/human-check.png" alt="Arena's human check: the desktop asks you to tick the box, it never ticks it for you" width="480" />
</p>

- **Setup** installs `Arena-Desktop.exe` and an own **`Uninstall Arena Desktop.exe`** into `%LOCALAPPDATA%\Programs\Arena Desktop`. Running Setup again says "You already have the latest version" (Repair) or offers the update.
- **Uninstall** removes the app, shortcuts, the Settings > Apps entry and, if you leave the box ticked, your chats, settings and saved sign-ins. Code you generated (your project folders) is never deleted.
- **Human check:** when arena.ai shows its "I'm not a robot" box, Arena Desktop pauses the message, brings the arena.ai window forward and resends after you tick it. It never solves the check itself.

- `Arena-Desktop-Setup.exe` installs for your account (Start Menu and optional Desktop shortcut, entry in Settings > Apps, no admin rights).
- When a newer version is released, **Update now** downloads it with a progress bar, checks its SHA-256, closes the app, installs it, reopens it and shows what is new.
- Uninstall can also delete your chats, settings and saved sign-ins. Project folders are never touched.

### Connectors and MCP
- HTTP MCP servers connect (JSON or SSE replies, session ids, custom headers).
- Arena connector sign-in opens your default browser and closes itself when it worked.

### Interface
- Claude Code–style tool rows: orange `✻` while working, green `●` steps with a `⎿` summary, white `●` for the answer.
- Usage shows each Arena limit separately: Chat / Code / Direct / Battle and Agent, with remaining count and reset time.

### Build from source
```powershell
python scripts/build.py                 # builds dist/release/ (exe, installer, .sha256)
python scripts/build.py --bump patch    # raise the version first (patch | minor | major)
```
The version lives only in `arena/__init__.py`.

</details>

<details>
<summary>What was new in v1.5.0</summary>

### Reliability fixes (after 1.5.0)

- **Chats stay apart.** A reply keeps the folder it started in, opening a chat switches back to its folder, and an approval request shows only in its own chat.
- **No double sends.** When the connection drops after arena.ai took a message, the app reads the reply from arena.ai's copy of the chat instead of sending the prompt again. Sending twice used up arena.ai's per-chat token limit.
- **Clear errors.** A full arena.ai session, an "I'm not a robot" check and an arena.ai outage (from status.arena.ai) are named as such. Text chats continue in a fresh session when one fills up.
- **Run on this PC.** The ▶ button in the Workspace panel installs a Code-mode project's packages, starts its dev server, shows the address and stops it on request. Dev servers the agent starts show their address in the chat.
- Cleaner text between tool steps, and Refresh from Arena fixes replies that were cut off or glued together.
- **Account menu.** The menu shows who is signed in, then the saved accounts to switch to. Switching, signing out and signing in with cookies show each step as it happens.
- **Old chats read like new ones.** Chats from before 1.5 show their tool calls as rows with their output, instead of raw tags, and Code-mode steps keep their output.
- **Chats stay in place.** Opening or importing a chat no longer moves it to the top of the list.
- **Previews open in the app.** The Preview button on a live site opens the app's preview window. Before, an error sent it to the web browser instead. Closing the window only hides it.
- **arena.ai outages are shown.** The app reads status.arena.ai. When arena.ai reports trouble, a bar at the top names the problem and links to the status page. While arena.ai fails, the sign-in check no longer says your session expired. Settings → About → Quick diagnostics has a new "Arena.ai service status" row, and failed checks now show why. The encryption check no longer always fails.

### Arena Agent files land on your computer

With Workspace Sync on, every file the Arena Agent writes, edits or deletes in arena.ai's cloud workspace is copied into your chosen folder as it happens. This covers its file tools and `cat > file << 'EOF'` heredocs in shell commands. It asks once per chat, follows the permission mode, and never overwrites or deletes a file you changed on this computer. Dependency folders (`node_modules`, `.git`) are skipped. An HTML file it saves gets a live local preview.

### Site previews

Preview links are now `/preview/<key>/index.html`, using a read-only key separate from the API token. Linked CSS, JS and images load too, and "Open preview" no longer ends in `Missing or invalid API token`. arena.site links from Arena (Code mode and Agent) show as a "Live site" card with Preview, Copy link and Browser. In the desktop app, Preview opens its own WebView2 window: arena.site pages refuse to load inside frames, so an in-page iframe cannot show them.

### Smaller fixes

- Opening a chat no longer pulls Arena's copy of your injected memory, tool guide and tool results into it. Those used to show up as extra turns, so chats looked mixed together. Opening a chat no longer moves it to the top of the list.
- Cold start shows "Connecting to arena.ai…" with your saved account, then loads history and models by itself. You no longer need to refresh.
- Chat titles Arena copied from the injected guide ("[Arena Desktop] The user is…", "[System] You are Arena CLI…") are replaced by a summary of your first message.
- The first-run setup checks your account against the Direct model list. Battle mode has no model list, so the old check was wrong.
- Connectors: Arena connectors and local MCP servers are separate groups, and `mcp.json` sits next to the local group.
- The message jump control stays inside the chat column and no longer duplicates "back to bottom".
- Tests run against a temporary config folder (`ARENA_CONFIG_DIR`). They used to add fake accounts to the real `~/.arena-personal`.

### Claude Code–style tool rows

Agent tool calls render as compact terminal rows instead of boxed cards: `● Bash(npm install && npm run build)` with the result underneath (`⎿ added 214 packages…`). Green dot = done, red = failed (with the exit code), amber = waiting for your approval, blinking = running. Long output folds to 4 lines with "+N lines (click to expand)"; reads, listings and searches show a one-line summary ("Read 120 lines", "Found 8 matches"); edits show a coloured diff. Arena Agent's JSON tool input/output (`{"command": …}`, `{stdout, exitCode}`) is unwrapped into the same format. The header status reads `✻ Running command… 12s` / `✻ Thinking… 3s`, and the tool input and output are now saved in chat history, so reopened chats keep them.

### Run npm / cmd commands on your computer

In Agent mode with a local folder, `run_cmd` now supports full shell syntax through `cmd.exe` (or `/bin/sh`): `npm install && npm run build`, pipes, redirects and `%VAR%`. Output streams live into the tool row while the command runs, and Stop kills the whole process tree. Dev servers and watchers can run in the background (`<background>true</background>`): the agent gets the first output and the local URL, the process keeps running, and `stop_cmd` (or closing the app) ends it. Package managers and builds get a 180 s silence limit instead of 30 s.

Safety: a command that uses shell syntax or inline code (`-c`, `-e`, `--eval`) is never auto-approved. You confirm each one, even after "Allow such actions in this session" and in every permission mode. Catastrophic commands stay blocked.

### Usage bar

Live usage indicator above the composer shows how much of your daily arena.ai limit is used. Piggybacks on ratelimit headers — zero extra API calls. Three color states: blue (normal), amber (70%+), red (90%+). Reset countdown shows when limits refresh.

### Typewriter loading phrases

The typewriter animation ("asking Terry", "beam searching", etc.) now reliably shows during the loading window before text arrives, with a minimum 1.8s display window to prevent flicker. The animation used to stop before typing a single letter (it checked that it was on the page before it had been attached); it now survives the chat re-rendering on every stream event.

### Modular JS codebase

`app.js` split from one 11,316-line file into 14 source modules in `js/`, each under 1,500 lines. Concatenated into `app.js` by `python scripts/build-js.py`. Same IIFE, zero runtime change. Only the frontend is split so far: the backend `arena/web/app.py` (about 8,000 lines: Flask routes, chat and agent loops, the Arena Agent stream, uploads, workspace) is still one module, and splitting it into smaller files is planned for the next release.

</details>

<details>
<summary>What was new in v1.4.0</summary>

- Shell builtins (`echo`, `dir`, `ver`) now work in the terminal
- 8 security findings patched from a full code audit
- 46 feature tests + 22 security verification tests all pass
- **CRITICAL:** Settings import filtered — crafted settings files can no longer inject `permission_mode` or `gateway_auto`
- **HIGH:** Upload and workspace panel block sensitive dirs (`.git/`, `.ssh/`, `.env/`)
- **MEDIUM:** SSRF hardened, terminal scoped to workspace, agent symlink check added
- **LOW:** Error messages sanitized

</details>

<details>
<summary>What was new in v1.3.0</summary>

- **Workspace file reading** — AI models can read, list, browse files in workspace
- **Typewriter loading animation** — 30 random phrases with typing/erasing effect
- **Rate limit reference** — all 8 known arena.ai rate limits documented in Settings
- **Chat replay fixed** — system prompts filtered from visible messages
- **Send button arrow** — missing CSS class fixed
- **About dialog logo** — colosseum logo instead of star
- Upload endpoint unblocked, caps enforced, null bytes stripped, preview CSP updated

</details>

<details>
<summary>22 findings fixed in v1.2.0</summary>

- `/api/token` removed — secret injected via `<meta>` tag instead
- DPAPI encryption for cookies and credentials (Windows; other platforms planned)
- Agent sandbox blocks `.ssh`, `.aws`, `.gnupg`, `.env`, `.git`, NTFS ADS, symlink escapes
- `contracts.json` locked to existing API path keys only
- SVG data-URI XSS blocked (raster-only)
- "Always allow" resets per chat
- Automations locked to plan mode
- Per-launch API token on all `/api/*` endpoints
- Workspace scoped to projects directory
- Settings allowlist
- Inline code blocking on agent commands
- `shell=False` on all subprocess calls
- `/api/terminal` hardened — `shell=False`, `shlex.split`, 30s timeout, workspace-scoped, token-gated
- Security headers on index and static routes

</details>

> [!NOTE]
> Report issues on the [issues page](https://github.com/PlayzAe/arena.ai-desktop/issues).

## Download

Every build is on the [releases page](https://github.com/PlayzAe/arena.ai-desktop/releases/latest).

| Platform | Download | Notes |
| --- | --- | --- |
| Windows 10 / 11 | `Arena-Desktop-Setup.exe` | Installer with shortcuts and one-click updates. Requires Edge WebView2 (built into Windows 11). |
| Windows 10 / 11 | `Arena-Desktop.exe` | Portable single file. The in-app updater downloads this one. |
| Linux (x86_64) | `Arena-Desktop-linux-x86_64` | Standalone Linux build (experimental; requires GTK / WebKitGTK or Qt WebEngine). Or run from source with `START_ARENA_DESKTOP.sh`. |

If Windows SmartScreen warns: click **More info → Run anyway** (the EXE is not code-signed).

## What it does

- **Every arena mode in-app** — I built in Battle, Side by Side, Direct, and Agent Mode so you don't need a browser tab.
- **Every modality** — Text, Image, Web Search, Code, Video, Auto (same rules as the website).
- **Workspace Sync** — models can list, read, write, edit files and run commands in a folder you choose, under a permission mode you control.
- **Files land on your PC** — files the Arena Agent writes in its cloud sandbox are copied into your folder as it works, and `arena.site` links open in an in-app preview.
- **MCP servers + Arena connectors** — local MCP servers (presets, JSON, CLI) and official Arena connectors with per-connector toggles.
- **Multi-account** — switch arena.ai accounts in one click, parallel chats, local + cloud history.
- **Agent Gateway** — the genuine Arena Agent can use your local MCP servers and workspace folder through a pairing-protected tunnel.
- **Sub-agents, plan approval, memory, automations, compact context, undo.**

## How it works

```
┌──────────────── Arena Desktop (pywebview / WebView2) ────────────────┐
│  Single-page UI  ──►  local Flask API + SSE streaming  (arena/web/)  │
│                              │                                       │
│        ┌─────────────────────┼──────────────────────┐                │
│        ▼                     ▼                      ▼                │
│  arena.ai engine      native Arena Agent     local tool loop         │
│  (hidden window,      (agentic API,          (arena/agent.py +       │
│   real account)        resumable)             MCP connectors)        │
└──────────────────────────────────────────────────────────────────────┘
```

| Module | Role |
| --- | --- |
| `arena/desktop.py` | Native window shell (pywebview + WebView2) |
| `arena/web/app.py` | Flask API, SSE streaming, chat orchestration, accounts |
| `arena/web/static/` | The whole UI (HTML/CSS/JS) |
| `arena/web/static/js/` | JS source modules (14 files, each <1500 lines) |
| `scripts/build-js.py` | Concatenates js/ parts into app.js |
| `arena/engine.py` | Hidden arena.ai window for signed-in requests |
| `arena/native_agent.py` | Native Arena Agent protocol |
| `arena/agent.py` | Local tool loop: parsing, execution, permissions |
| `arena/connectors.py` | Local MCP server manager |
| `arena/permissions.py` | Permission modes and per-chat approval broker |

## Repository layout

```
Arena-Desktop/
├── arena/                  # application package
│   ├── web/                # Flask backend + static UI
│   └── tools/  ui/         # CLI-era tools and terminal UI
├── assets/                 # icon and logos
├── docs/                   # screenshots
├── scripts/                # build verification
├── tests/                  # pytest suites (unit/API + browser UI)
├── arena-cli.spec          # PyInstaller spec → Arena-Desktop.exe
├── requirements.txt
├── START_ARENA_DESKTOP.bat # one-click source launcher
├── CONTRIBUTING.md        # how to claim an issue and open a PR
├── KNOWN_ISSUES.md
├── HANDOFF.md
└── SECURITY_AUDIT.md
```

## Run from source

**Windows:**
1. Install **Python 3.11+** and the Edge WebView2 Runtime.
2. Double-click **`START_ARENA_DESKTOP.bat`** — creates `.venv`, installs deps, opens the app.

**Linux:**
1. Install **Python 3.11+** and GTK/WebKitGTK (or set `PYWEBVIEW_GUI=qt` with PyQt6 WebEngine).
2. Run **`./START_ARENA_DESKTOP.sh`** — creates `.venv`, installs deps, opens the app and forwards CLI arguments.

Or manually:

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m arena.desktop
```

## Tests

```powershell
.\.venv\Scripts\python.exe -m pytest tests --ignore=tests/test_ui_browser.py   # unit/API
$env:RUN_BROWSER_TESTS=1; .\.venv\Scripts\python.exe -m pytest tests/test_ui_browser.py  # UI (demo mode)
```

The UI tests need `pip install playwright` and `python -m playwright install chromium` once.

## Troubleshooting

- **SmartScreen warning**: click More info → Run anyway.
- **429 rate limit**: arena.ai's daily/per-modality cap, not the app. I show you which limit hit and when it resets.
- **Human check popup**: complete it manually in the Arena window.
- **Logs**: `%USERPROFILE%\.arena-personal\desktop.log`

## Roadmap: v2.0

I'm planning the next major release (**v2.0**), shaped by community feedback, the Arena Discord, and ecosystem research. Nothing below replaces the Python backend — everything builds on top of the existing Flask/SSE engine, permission modes, MCP runner, and multi-account setup.

> **Vote on the v2.0 UI direction (open for 1 month):** [Discussion #33 — Electron + React vs. Lightweight pywebview + React](https://github.com/PlayzAe/arena.ai-desktop/discussions/33)

### 1. Coding workspace ("Light IDE" without full-IDE bloat)
A focused coding panel alongside chat — giving you the fast editing/verification tools developers actually use every day without turning the app into a 2 GB VS Code clone:
- **Inline diff review:** inspect proposed changes hunk-by-hunk in a side-by-side or unified diff viewer and **Accept** or **Reject** edits per file.
- **Built-in integrated terminal (`xterm.js` + PTY/ConPTY):** run dev servers, tests, and interactive MCP first-time logins (such as Telegram auth) inside the app instead of external pop-up windows.
- **Syntax-highlighted code editor:** upgrade the plain text editor in Code mode and Workspace to CodeMirror / Monaco with proper syntax highlighting, search, and jump-to-line.
- **Local Git panel & edit checkpoints:** view branch status, changed files, commit messages, and roll back any AI edit batch in one click.
- **Explicit `@file` / `@folder` context picker:** attach exact files or code selections directly in the message box instead of guessing what the model sees.

### 2. Multi-model workflows & long-run reliability
- **Staged pipelines (`Plan → Build → Audit → Test`):** assign different models (your API keys, Ollama, or Arena Direct) to plan, write, review, and test with structured handoffs between stages.
- **Auto-continue & tool-step checkpoints:** allow long Local Agent / BYOK runs to hit clean configurable step budgets with automatic pause/resume checkpoints so tasks don't stop abruptly mid-edit.
- **Cross-chat project memory & trace visibility:** auto-summarize completed sessions into editable per-project memory notes, show which model/reasoning tier answered when available, and display a clear **Privacy badge** (`Arena.ai — public research/training per Arena Terms` vs. `Local / BYOK — private to your PC or key`).

### 3. Visual Creation Library & everyday quality-of-life (QoL)
- **Visual Library / Gallery page:** searchable grid of generated images, videos, SVG/HTML/React previews, and artifacts across chats.
- **Image export format toggle (`.webp` → `.png` / `.jpg`):** one-click conversion using Pillow so generated images save cleanly as PNG or JPG instead of always defaulting to `.webp`.
- **Saved Prompt Snippets drawer & Home starter chips:** pin, search, and one-click insert reusable system/task prompts, plus quick creation presets on the Home screen.
- **Live speed metrics & `models.dev` BYOK sync:** tokens/sec, time-to-first-token, and elapsed timers per lane in Battle / Side-by-Side, plus optional `models.dev` catalog import for BYOK providers.
- **`Ctrl+K` Command Palette, smoother markdown & long-chat scrolling:** virtualized scrolling for long threads (preventing scroll lockups), cleaner markdown tables/code blocks, and one-click `cloudflared` localhost preview links.

### 4. UI framework & platform direction (community poll)
The Python backend stays as the core engine. For the v2.0 UI shell, I'm asking the community to vote between two approaches in **[Discussion #33](https://github.com/PlayzAe/arena.ai-desktop/discussions/33)**:
- **Option A — Electron + React / TypeScript / Tailwind:** bundles Chromium so CSS animations, React libraries (such as `lucide`, `xterm.js`, and modern MIT component kits), and window behavior look and run identically across Windows, Linux, and macOS, at a larger download/RAM footprint (~150–200 MB).
- **Option B — Keep `pywebview` + migrate frontend to Vite + React / TypeScript / Tailwind:** compiles React/Tailwind down to static HTML/CSS/JS inside the existing ~30 MB single executable with zero Node runtime required for end users, though Linux rendering continues to rely on WebKitGTK.

Also planned for v2.0 UI & release polish:
- Finish modernizing the remaining Settings tabs (`Permissions`, `Folder`, `Memory`, `Automations`, `Gateway`, `Components`).
- Automated cross-platform CI builds & releases for **Windows, Linux, and macOS**.
- Have another idea? [Vote in Discussion #33](https://github.com/PlayzAe/arena.ai-desktop/discussions/33), open a PR, or edit `README.md`.

### 5. Upcoming separate projects
- **Intelligence.ai (formerly DesignArena) Desktop Client:** planned as a **separate dedicated repository** focused on multi-format visual creation (`intelligence.ai` — websites, slides, spreadsheets, 3D, video, SVG) and creative galleries, keeping Arena Desktop fast and focused.

## Roadmap: macOS and Linux

Arena Desktop started Windows-only because of WebView2, and now has initial Linux support thanks to community contributor [@HoseinLavaei](https://github.com/HoseinLavaei) (PRs #27, #28, #29, #31: `START_ARENA_DESKTOP.sh` launcher, Linux path handling, private POSIX file permissions, and settings persistence). The backend (Flask + SSE) is platform-agnostic, and Linux builds run through pywebview GTK/Qt.

More Linux testing and contributions are very welcome — especially around distribution packaging (`.AppImage` / `.deb`), Secret Service keyring integration, and Wayland/X11 window testing. If you'd like to help maintain or expand the Linux or macOS ports, claim an issue or open a PR!

An independent researcher also did a thorough code review and started building a separate Linux client (Wayland/KDE, Native Messaging + browser extension). Their security audit helped shape several of the v1.2.0-beta fixes. I don't have their contact info but want to publicly thank them for the work — if you're reading this, reach out so I can credit you properly.

The updater is already cross-platform (download, verify and a swap helper per OS), so a port gets self-update for free. If you're interested in helping with a port, PRs are welcome. The architecture section above shows what needs to change.

## Limitations

- **Linux support is experimental; macOS is planned** — Windows 10/11 is the primary tested desktop target. Linux has a source launcher (`START_ARENA_DESKTOP.sh`) and experimental x86_64 builds; macOS is still planned.
- **Arena's limits apply** — daily caps, rate limits, new-account video gate. The app shows you which limit hit and when it resets, but I can't lift them.
- **Human checks stay manual** by design.
- **Code mode uses arena's sandbox**, not your machine. See [KNOWN_ISSUES.md](KNOWN_ISSUES.md).
- **Not code-signed** — SmartScreen will warn on first run.

## Why Arena probably won't ship an official desktop app

Based on Arena's [Terms of Use](https://help.arena.ai/articles/5629909088-terms-of-use) (last updated February 2026):

**Do they sell your data?** Not directly, but close. Section 3.3 grants Arena a perpetual, irrevocable, worldwide, sublicensable license to use everything you type — inputs and outputs — for "marketing and promotional purposes" and to "develop, enhance, evolve and improve" their products. Section 3.4 adds that your content goes to third-party AI providers who "may not be required to maintain the confidentiality" of it. Your conversations are training data.

**Five reasons an official desktop client is unlikely:**

1. **They're a benchmarking platform, not a productivity tool.** Arena exists to compare AI models side by side and collect votes for their leaderboard (§1). A desktop app built for daily use would compete with their own AI provider partners.

2. **They need your data on their servers.** The perpetual, sublicensable license to Your Content (§3.3) — including for labeling, training, and marketing — depends on server-side collection. A desktop client that caches locally or skips telemetry would undermine their data pipeline.

3. **They don't control the AI services.** Section 10.1.3 disclaims all responsibility for AI output, operation, and security. They're a routing layer, not a provider. Maintaining native desktop code for 400+ models they don't own is high cost with no revenue upside.

4. **The service is free with no business model yet.** Section 8: "Company currently offers the Service free of charge." No revenue means no budget for desktop engineering, testing, code signing, or platform-specific support.

5. **Their TOS bans programmatic access.** Section 5(vi) prohibits accessing "the Services through programmatic or automated means." They want you on the website where they control the experience, collect votes, and track usage.

This is why community clients like this one exist.

### Is this project violating Arena's TOS?

No. Arena Desktop does **not** violate Arena's Terms of Use:

- **No programmatic or automated access (§5(vi)).** Arena Desktop embeds the actual arena.ai website inside a WebView2 browser window. It does not scrape APIs, auto-query models, or bypass any endpoint. Every request goes through the same web interface a normal browser uses.
- **No leaderboard manipulation (§5(ii)).** The app does not submit votes, influence rankings, or interact with the leaderboard in any automated way. You vote manually, same as on the website.
- **No bot or crawler activity (§5(vii)).** There is no scraping, spidering, or automated data extraction. The app renders the same pages your browser would.
- **Human checks stay manual by design.** When arena.ai presents a CAPTCHA or verification, you complete it yourself in the embedded window. The app never solves or bypasses these.
- **Your account, your responsibility (§2.4).** You sign in with your own arena.ai credentials. The app adds local tools on top (workspace sync, MCP servers, multi-account switching) but never modifies what arena.ai sees or sends on your behalf beyond what you initiate.

Arena Desktop is a browser wrapper with local developer tools — the same class of software as any Electron-based web app. The TOS targets bots, scrapers, and vote manipulators, not desktop clients that render the website as-is.

## Translations

The UI is English-only right now. I'd love help translating it to other languages — if you're interested, open a PR or reach out on Discord. Priority languages: Spanish, Portuguese, Chinese, Japanese, Korean, French, German, Russian, Arabic and Hindi, but any language is welcome.

## Contributing

Pull requests are welcome, but **one person works on one issue at a time** so two people never build the same thing. Before you write code:

1. **Find an issue.** Open issues with no assignee are free: [unclaimed issues](../../issues?q=is%3Aissue+is%3Aopen+no%3Aassignee). Issues with an assignee are taken: [claimed issues](../../issues?q=is%3Aissue+is%3Aopen+-no%3Aassignee). Don't work on those.
2. **Claim it.** Comment `I'm working on this` on the issue and wait until a maintainer assigns it to you. No issue yet for your idea? Open one first (Bug report or Feature request).
3. **One PR per issue.** Branch from `main`, write `Closes #<number>` in the PR, and keep unrelated changes out.
4. **Tests must pass.** The **Unit testing** check runs every test on Windows and Linux.

A claim with no update for 7 days is released so someone else can pick it up. Using an AI agent? Point it at [CONTRIBUTING.md](CONTRIBUTING.md) first: it has the same rules plus what the agent must not touch.

### Linux & cross-platform contributors
- **[@HoseinLavaei](https://github.com/HoseinLavaei)** contributed the Linux source launcher (`START_ARENA_DESKTOP.sh` with CLI argument passthrough), POSIX path and private file permission fixes, settings persistence, and the OpenAI endpoint fix (#27, #28, #29, #31). Looking to help with the Linux port? Check open Linux issues or open one for packaging, Secret Service encryption, or Wayland/GTK testing.

## Credits & license

Built by [PlayzAe](https://github.com/PlayzAe) and contributors. Major contributions from [Maxusimlive](https://github.com/Maxusimlive) on the desktop UI, chat system, workspace features and native Arena Agent integration, and from [HoseinLavaei](https://github.com/HoseinLavaei) on Linux support and launcher/path/settings fixes. Thanks to the anonymous Linux researcher whose independent security audit shaped several of the v1.2.0-beta security fixes.

Released under the [MIT License](LICENSE). Not affiliated with Arena AI Inc.

## Contact

[![Discord](https://img.shields.io/static/v1?label=Discord&message=%40playzae&color=5865F2&style=flat-square&logo=discord&logoColor=white)](https://discord.com)

DMs open — `@playzae`. For bugs and features: [GitHub Issues](../../issues).

[![Star History Chart](https://app.repohistory.com/api/svg?repo=PlayzAe/arena.ai-desktop&type=Date&background=0D1117&color=f8d862)](https://app.repohistory.com/star-history)
