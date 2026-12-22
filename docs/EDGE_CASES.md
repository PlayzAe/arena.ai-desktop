# When something odd happens

Thirty situations people run into, and what Arena Desktop does about each one.

## Folders and files

| # | What happens | What the app does |
| --- | --- | --- |
| 1 | You ask for code, but no folder is picked | It stops, plays a sound and asks where the files should go. It asks in Bypass mode too. |
| 2 | You don't care where the files go | **Use my Arena Desktop folder** gives every project its own folder, named after what you asked for. Two projects never mix. |
| 3 | You install, update or remove the app | Project folders are never touched. |
| 4 | You open an old chat whose files aren't on this PC | It says so and offers **Save to this PC**, with a folder you choose. |
| 5 | A project only exists on arena.ai | **Download to this PC** fetches it, installs what it needs, then asks before starting it. |
| 6 | Two models build at the same time | Their files go into `option-a` and `option-b`, so neither overwrites the other. |
| 7 | A model wants to work outside your folder | It asks you first, even when edits are allowed. Only Bypass skips the question. |
| 8 | You right-click a folder in Windows | **Open in Arena Desktop** starts the app with that folder. |

## Sending and answers

| # | What happens | What the app does |
| --- | --- | --- |
| 9 | A message can't be sent | It stays on screen with the reason, ready to try again. |
| 10 | You're offline | A line above the message box says so. Models on your PC keep working. |
| 11 | arena.ai itself has trouble | The same line says so and links to their status page. |
| 12 | arena.ai pauses you for sending too much | A countdown appears, and your message is sent when the wait is over. You can switch that off. |
| 13 | The daily limit is reached | It tells you when it resets. It never switches to another account. |
| 14 | arena.ai wants to know you're not a robot | A box asks you to tick it in arena.ai's own window. Your message then goes out by itself. |
| 15 | The chat is nearly full | The ring by the message box shows it before arena.ai asks you to start a new one. |
| 16 | The chat is full | A text chat continues in a fresh arena.ai session that starts with a summary. |
| 17 | You paste a very long message | The chat gets a short title from the request inside it, not from its first lines. |
| 18 | A picture is more than an hour old | arena.ai's link has died by then, so the app shows the copy it kept, or asks for a new link. |

## Models and modes

| # | What happens | What the app does |
| --- | --- | --- |
| 19 | You switch from text to pictures | The model changes to one that can draw. Your text model comes back when you do. |
| 20 | You pick video | It switches to a battle, because arena.ai only makes video there. |
| 21 | A model needs a paid plan | It shows a lock and can't be picked. |
| 22 | arena.ai adds or removes a model | The list updates by itself, without an app update. |
| 23 | Arena Agent has no GitHub access | You're asked to connect GitHub before you can type. |

## Safety

| # | What happens | What the app does |
| --- | --- | --- |
| 24 | You allow `npm test`, and a model runs `npm test && something else` | It still asks. Joined commands never count as allowed. |
| 25 | A command would wipe a drive | It's refused in every mode, Bypass included. |
| 26 | You close the sign-in window halfway | Nothing breaks. Open it again when you like. |

## Installing and updating

| # | What happens | What the app does |
| --- | --- | --- |
| 27 | Version 1.9 is on the PC | It's replaced. Chats, settings and sign-in stay. |
| 28 | You install the same version again | Its files are put back, with any fixes added since. |
| 29 | An update arrives while the app is open | It closes, updates and opens again. |
| 30 | The engine stops working | A screen says what went wrong, with a button to try again. |
