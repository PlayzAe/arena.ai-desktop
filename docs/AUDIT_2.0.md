# Code audit, version 2.0.0

**What this repo does:** it's a desktop app for arena.ai. A window (Electron and React) shows the screens, and a Python program, "the engine", does the work: chats, files, sign-in, plugins and updates. I assumed one person per computer, and many people downloading the same releases.

## Must fix

1. **Updates aren't signed** (`arena/updater.py`, `RELEASE_PUBKEY = ""`)
   - **What this is:** The app downloads new versions from GitHub and runs them. A signature is a stamp only you can make, so the app can tell your file from someone else's.
   - **Problem:** The stamp check exists but is switched off. If someone gets into your GitHub account, they can upload their own file, and every user's app will install it.
   - **Fix:** Make a key with `scripts/sign_release.py keygen`, put the public half in `RELEASE_PUBKEY`, and sign each release. The steps are in `docs/RELEASE_SIGNING.md`. Keep the private half off GitHub.
   - **If we skip it:** One stolen GitHub password reaches every computer with the app on it.

2. **Saved keys aren't encrypted on Linux and Mac** (`arena/crypto.py`, `encrypt`)
   - **What this is:** This hides your API keys and arena.ai sign-in before they're saved.
   - **Problem:** It only encrypts on Windows. On Linux and Mac it just writes the text in another form (base64), which anyone can turn back.
   - **Fix:** Use the system's own key store: Secret Service on Linux, Keychain on Mac. Electron has this built in (`safeStorage`).
   - **If we skip it:** Any program running as that user can read the keys. The README says so honestly for now.

## Should fix

3. **93 places drop an error without a word** (`except Exception: pass`, all over `arena/`)
   - **What this is:** When something goes wrong there, the app carries on as if nothing happened.
   - **Problem:** Some of those are fine. But when a user says "my chat didn't save", the log shows nothing.
   - **Fix:** Write one line to the log in each. Start with saving chats and settings.
   - **If we skip it:** Bugs from other people's computers stay a mystery.

4. **The old 1.9 screens are still here** (`arena/web/static/`, `tests/test_ui_browser.py`, `scripts/build-js.py`, `scripts/check_exe.py`)
   - **What this is:** The whole old look: over 16,000 lines of JavaScript, its styles, and a test file of 1,562 lines.
   - **Problem:** The 2.0 app never shows it. `START_ARENA_DESKTOP.bat` still opens it, though, so someone running from source sees the old app with the number 2.0.0.
   - **Fix:** Once 2.0 has been out for a while, delete it and point the `.bat` and `.sh` files at `desktop/`.
   - **If we skip it:** Every change to the engine has to keep two sets of screens working.

5. **535 names live in one big shared space** (`arena/web/server/*.py`)
   - **What this is:** The server is split over many files, but they're all loaded into one namespace, so every file sees every other file's functions.
   - **Problem:** None clash today, I checked. But if two files ever use the same name, the last one wins without any warning.
   - **Fix:** Add a small test that fails when a name is defined twice. Splitting it properly can wait.
   - **If we skip it:** One day a new helper breaks an unrelated page.

6. **Two tests wait a full minute each** (`tests/test_core.py`, the two about files in a picked folder)
   - **What this is:** They check that code lands in your folder.
   - **Problem:** They wait in real time for a preview link that never comes.
   - **Fix:** Make the waiting time a setting, and set it to zero in those tests.
   - **If we skip it:** Every test run on GitHub takes two minutes longer.

7. **A big video is read into memory in one go** (`arena/web/server/core.py`, `_media_get`)
   - **What this is:** The app keeps its own copy of pictures and videos from a chat.
   - **Problem:** A file of up to 300 MB is held in memory before it's saved.
   - **Fix:** Write it to disk piece by piece. The updater already does this.
   - **If we skip it:** Opening a chat with a long video can slow down a small laptop.

## Nice to have

8. **File search walks the whole folder every time** (`arena/web/server/workspace.py`, `api_workspace_find`)
   - **What this is:** The list you get after typing `@`.
   - **Problem:** It reads up to 20,000 file names again after each letter.
   - **Fix:** Keep the list for a few seconds.
   - **If we skip it:** The list feels slow in very large projects.

9. **Old command-line parts** (`arena/cli.py`, `arena/menu.py`, `arena/ui/`)
   - **What this is:** The app from before it had a window, about 1,300 lines.
   - **Problem:** It only starts with `--cli`, and no page mentions that.
   - **Fix:** Delete it, unless someone uses it.
   - **If we skip it:** More to read and keep working.

**Verdict:** fix 1 before you release. Fix 2 before you tell Linux and Mac users it's ready.

**Lean:** about -19,000 lines possible, all of it from 4 and 9.

**Not checked:** the 112 connectors one by one, automations over several days, anything on a Mac, and signing in on Linux.
