# Margus Island Showdown
A first-person 3D family laser-tag game for Brad, Jarrett and Quinn. No AI opponents, no codes. One free-for-all room (2–3 players); solo practice is separate.

## Run locally
Requires Node.js 20 or newer.
```sh
npm ci
npm test
npm start
```
Open http://localhost:3000 in a WebGL-capable desktop browser. For multiplayer on a local network, other computers can open the host computer's local network address and port 3000.

## Deploy on Render
1. Create an empty GitHub repository named `margus-island-showdown`. Upload the contents of this folder (not node_modules).
2. In Render, select **New > Web Service**, connect to the repository, select the Node runtime, and configure **Build command** `npm ci`, **Start command** `npm start`.
3. Set health-check path to `/healthz`. Use one instance; the match exists in process memory. The provided render.yaml has the equivalent Blueprint configuration.
4. All three players open the same service URL. Each chooses his own name and marks Ready. Start when everyone has joined. The host picks match settings.

## Controls
- Move mouse: aim and look.
- Hold left mouse button: fire.
- Hold right mouse button to walk; optional right-click toggle.
- Tab key: cycle through weapons (while playing).
- Middle mouse button or Escape: release mouse and adjust settings.
- If pointer lock does not work, select Edge steer. In that mode move mouse toward screen edges to turn; center it to stop.
- Walk into glowing energy stations to refill ammo or health.
- In solo practice, use the menu to adjust game speed. Targets are stationary and never shoot.

## Match rules
First to 10 tags by default, adjustable to 5 or 15. Five-second respawn and brief protective shield. Host selects 40%, 60%, 80% or 100% speed and 100, 200 or 300 health. All settings are synchronized. Individual mouse sensitivity, aim assist, smoothing, auto-fire, movement mode and graphics quality are remembered in the browser.

Laser pistol (unlimited ammo), plasma rifle, scatter blaster, rocket blaster and ricochet blaster. Radar can be always on, periodic, or off. Cover blocks projectiles and aim assistance. Ammo and health stations refill nearby players automatically.

## Notes
This is a family prototype, not a public matchmaking system. Name buttons reserve player slots during a connection, but are not passwords; anyone with a service URL can attempt to join. No information is stored permanently on the server. Render free service may take time to wake after inactivity. A server restart clears the match.

Automated checks cover the game engine and three independent Socket.IO clients, name reservation and private practice. A visual/WebGL check on the actual family computers is still needed.
