# Margus Island Showdown
A first-person 3D family laser-tag game for Brad, Jarrett, Quinn, named human guests and optional computer opponents. One shared free-for-all lobby, no room codes; 2–8 total participants with at least one human. Solo practice is separate.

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
4. Players open the same service URL. Choose a family name or enter a guest name. The first human to join is host, controls match speed, computer count and difficulty, and starts once all humans are Ready. New humans can replace computers in a full lobby.

## Controls
Select the input device before joining. Mouse-only controls still work; keyboard + mouse adds WASD/arrows and Space to fire. A standard gamepad provides left-stick movement and right-stick aiming. Adaptive controller mode uses one joystick to look and aim, with toggle/hold/automatic walking and optional automatic firing. The defaults use B0 (walk), B7 (fire), B2 (cycle blaster), B9 (menu/resume); all are remappable. Choose a connected controller, adjust joystick sensitivity, dead zone and tremor smoothing, invert vertical look, and calibrate the resting joystick center. Settings are stored on this browser; changes may be made during play from the menu. Browser Gamepad API support is required; actual hardware mapping may vary.
- Move mouse: aim and look.
- Hold left mouse button: fire.
- Hold right mouse button to walk; optional right-click toggle.
- Tab key: cycle through weapons (while playing).
- Middle mouse button or Escape: release mouse and adjust settings.
- If pointer lock does not work, select Edge steer. In that mode move mouse toward screen edges to turn; center it to stop.
- Walk into glowing energy stations to refill ammo or health.
- In solo practice, use the menu to adjust game speed. Targets are stationary and never shoot.

## Match rules
First to 10 tags by default, adjustable to 5 or 15. Five-second respawn and brief protective shield. Host selects 40%, 60%, 80% or 100% speed and 100, 200 or 300 health. All settings are synchronized. Individual settings are remembered in the browser. Computer opponents use collision-aware island navigation with gentle, standard and challenging levels.

Laser pistol (unlimited ammo), plasma rifle, scatter blaster, rocket blaster and ricochet blaster. Radar can be always on, periodic, or off. Cover blocks projectiles and aim assistance. Ammo and health stations refill nearby players automatically.

## Notes
This is a family prototype, not a public matchmaking system. Name buttons are not passwords; anyone with a service URL can attempt to join. A random recovery token saved in the joining browser allows the same player to resume after refreshing, closing the tab, or temporarily losing the connection. A disconnected player is reserved for up to five minutes during a match (one minute in the lobby); the match continues and the character is still subject to normal game rules. Returning to the same browser restores the current server-side character and score, not a frozen copy. Explicitly leaving releases the slot. Moving to another tab in the same browser transfers control rather than creating a duplicate character. Focus loss pauses local controls; use Resume game to return. Render free service may take time to wake after inactivity. A server restart clears the match and invalidates recovery tokens.

Automated checks cover game physics, bots, analog and switch input, shared lobbies, guest-name validation, private practice, and host transfer. Actual adaptive controller hardware should be tested by a family member; the game includes configurable mapping and a live switch/joystick display.
