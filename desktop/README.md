# The Arena Desktop window

The 2.0 app: screens in React, inside a small Electron window. It starts the Python engine from the rest of this repository and shows what the engine serves.

## Run it

You need Node 22 or newer, and the Python setup from the [main README](../README.md#build-it-yourself).

```bash
cd desktop
npm ci
npm start
```

| Command | What it does |
| --- | --- |
| `npm start` | Builds the screens and opens the app |
| `npm run sample` | The same screens with made-up chats and no engine. Good for working on looks |
| `npm test` | Tests the layout, how answers are read, and dragging chats |
| `npm run check` | Checks the types |
| `python ../scripts/build.py` | Makes the installers |

To look at one screen, serve `dist/` and open `index.html?screen=code&theme=cherry`. The names are in `SCREENS` in [src/kit.tsx](src/kit.tsx).

## How the parts talk

1. `electron/main.cjs` starts the engine on a free port and opens the page it serves.
2. The page reads a key from that page and sends it with every request. The key is new on every start.
3. `src/live.ts` turns requests and events into what the screens show. In sample mode it's switched off.

The page has no access to your computer. It can only ask the window for the few things in `electron/preload.cjs`, like picking a folder.

## Where things are

| File | What it holds |
| --- | --- |
| `src/live.ts`, `src/api.ts` | Everything that talks to the engine |
| `src/turns.ts` | Turns the engine's events and saved chats into answers, steps and files |
| `src/kit.tsx` | The app itself: its state, shortcuts and pages |
| `src/dock.tsx` | Moving, resizing and snapping panels |
| `src/composer.tsx` | The message box: `/` and `@` menus, files, models and folders |
| `src/chat.tsx`, `src/real.tsx`, `src/markdown.ts` | Answers, battles, steps, approvals and the robot check |
| `src/panel.tsx`, `src/terminal.tsx` | The side panel and the terminal |
| `src/history.tsx`, `src/github.tsx` | Old arena.ai chats, and GitHub |
| `src/models-live.tsx`, `src/plugins.tsx`, `src/live-pages.tsx`, `src/settings.tsx` | The other pages |
| `src/marks.tsx`, `src/themes.ts` | The logo and its states, and the 21 themes |
| `src/data.ts` | Sample chats, and arena.ai's rules for files, modes and models |
| `electron/` | The window, the tray, and the link to Discord |
| `installer/`, `electron-builder.yml` | The Windows installer and how everything is packed |

## Borrowed parts

`src/vendor/` has 11 components from [Kokonut UI](https://kokonutui.com), [Motion-Primitives](https://motion-primitives.com) and [Fancy](https://www.fancycomponents.dev), all MIT licensed. The licence texts are in `licences/`. Company logos come from [Lobe Icons](https://github.com/lobehub/lobe-icons) (MIT) and [Simple Icons](https://simpleicons.org) (CC0), and belong to their owners.
