# Space Invaders Game

A classic Space Invaders-style game built with Python and Pygame.

## How to Play

- **Move**: Use A/D keys or Left/Right arrow keys to move your ship
- **Shoot**: Press SPACE to fire bullets at the enemies
- **Objective**: Destroy all enemy spaceships before they reach the bottom
- **Barriers**: Use the green barriers for cover - they can take multiple hits
- **Lives**: You have 3 lives. Game over when all lives are lost or enemies reach the bottom
- **Waves**: Clear all enemies to advance to the next wave with increased difficulty

## Controls

- A / Left Arrow / `< LEFT` button: Move left
- D / Right Arrow / `RIGHT >` button: Move right
- SPACE / `FIRE` button: Shoot
- R / Tap screen: Restart (when game over)
- ESC: Quit (desktop)

## Features

- Multiple waves with increasing difficulty
- Enemy spaceships that move and shoot back
- Protective barriers
- Score system
- Sound effects (pure Python stdlib, no NumPy required)
- Lives system
- Desktop + Mobile browser touch controls (Pygbag compatible)

## Requirements

- Python 3.x
- Pygame

## Running the Game (Desktop)

```bash
python3 main.py
```

## Running in Mobile / Desktop Browser (Lightweight HTML5 - Recommended)

The `web/` folder contains a standalone HTML5 Canvas + Web Audio version with multi-touch buttons, direct touch-drag steering, auto-fire, pause, mystery UFO power-ups, and offline PWA support ("Add to Home Screen"):

1. Serve the `web/` directory:
   ```bash
   python3 -m http.server 8000 --directory web
   ```
2. Open `http://localhost:8000` on your computer, or `http://<YOUR-LOCAL-IP>:8000` on your phone (on the same Wi-Fi).

## Running in Browser with Pygbag (Alternative)

1. Install Pygbag:
   ```bash
   pip install pygbag
   ```
2. Run the local web server from the project directory (use `--bind 0.0.0.0` to allow access from your phone):
   ```bash
   pygbag --bind 0.0.0.0 .
   ```
3. Open `http://localhost:8000` on your computer, or `http://<YOUR-LOCAL-IP>:8000` on your phone (connected to the same Wi-Fi).
4. To publish online (e.g., GitHub Pages or itch.io), build the static bundle with:
   ```bash
   pygbag --build .
   ```
   and upload the generated `build/web/` folder.

Enjoy the retro gaming experience!