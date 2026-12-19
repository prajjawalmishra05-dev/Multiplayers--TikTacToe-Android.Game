# Tic Tac Toe Levels (installable mobile web app)

Files
- index.html     the game screens and UI
- engine.js      rules and computer players (levels 1-6)
- manifest.json  makes it installable (name, icons, colours)
- sw.js          lets it work offline
- icons/         app icons

Run it on your computer
  python -m http.server 8000      then open http://localhost:8000

Publish it for everyone (free): see the steps in the chat reply.
After you change any file, change CACHE = "ttt-v1" to "ttt-v2" in sw.js so players get the update.
