import asyncio
import os
os.environ['PYGAME_DETECT_AVX2'] = '1'

import sys
import warnings
import pygame
from game import SpaceInvadersGame

# Suppress all runtime warnings to clean up output
warnings.filterwarnings("ignore", category=RuntimeWarning)

IS_WEB = sys.platform == "emscripten"


def draw_menu(screen, width, height, title_font, info_font):
    screen.fill((10, 10, 30))
    title = title_font.render("SPACE INVADERS", True, (100, 200, 255))
    start_text = info_font.render("Tap or Press SPACE to start", True, (150, 200, 255))

    screen.blit(title, (width // 2 - title.get_width() // 2, height // 2 - 110))
    screen.blit(start_text, (width // 2 - start_text.get_width() // 2, height // 2 + 10))

    if not IS_WEB:
        quit_text = info_font.render("ESC to quit", True, (150, 150, 150))
        screen.blit(quit_text, (width // 2 - quit_text.get_width() // 2, height // 2 + 80))

    pygame.display.flip()


def draw_touch_controls(screen, width, play_height, controls_height, font, left_active, right_active, fire_active):
    bar_rect = pygame.Rect(0, play_height, width, controls_height)
    pygame.draw.rect(screen, (18, 22, 40), bar_rect)
    pygame.draw.line(screen, (50, 80, 130), (0, play_height), (width, play_height), 2)

    left_rect = pygame.Rect(20, play_height + 12, 140, controls_height - 24)
    right_rect = pygame.Rect(180, play_height + 12, 140, controls_height - 24)
    fire_rect = pygame.Rect(width - 180, play_height + 12, 160, controls_height - 24)

    buttons = [
        (left_rect, "< LEFT", left_active, (45, 90, 160), (80, 140, 230)),
        (right_rect, "RIGHT >", right_active, (45, 90, 160), (80, 140, 230)),
        (fire_rect, "FIRE", fire_active, (160, 50, 60), (230, 80, 90)),
    ]

    for rect, label, active, base_color, active_color in buttons:
        fill = active_color if active else base_color
        pygame.draw.rect(screen, fill, rect, border_radius=12)
        pygame.draw.rect(screen, (200, 220, 255), rect, width=2, border_radius=12)
        text = font.render(label, True, (255, 255, 255))
        screen.blit(text, (rect.centerx - text.get_width() // 2, rect.centery - text.get_height() // 2))

    return left_rect, right_rect, fire_rect


def _pointer_pos(event, width, height):
    if event.type in (pygame.FINGERDOWN, pygame.FINGERMOTION, pygame.FINGERUP):
        return int(event.x * width), int(event.y * height)
    return event.pos


async def main():
    pygame.init()
    width, play_height = 800, 600
    controls_height = 90
    height = play_height + controls_height

    screen = pygame.display.set_mode((width, height))
    pygame.display.set_caption("Space Invaders")
    clock = pygame.time.Clock()
    title_font = pygame.font.Font(None, 64)
    menu_font = pygame.font.Font(None, 42)
    button_font = pygame.font.Font(None, 32)
    small_font = pygame.font.Font(None, 22)

    running = True
    while running:
        # Menu Loop
        in_menu = True
        while in_menu and running:
            draw_menu(screen, width, height, title_font, menu_font)
            for event in pygame.event.get():
                if event.type == pygame.QUIT:
                    running = False
                elif event.type == pygame.KEYDOWN:
                    if event.key in (pygame.K_SPACE, pygame.K_RETURN):
                        in_menu = False
                    elif event.key == pygame.K_ESCAPE and not IS_WEB:
                        running = False
                elif event.type == pygame.FINGERDOWN:
                    in_menu = False
                elif event.type == pygame.MOUSEBUTTONDOWN and not getattr(event, "touch", False):
                    in_menu = False

            await asyncio.sleep(0)
            clock.tick(60)

        if not running:
            break

        game = SpaceInvadersGame(width, play_height)
        active_pointers = {}
        left_rect = pygame.Rect(20, play_height + 12, 140, controls_height - 24)
        right_rect = pygame.Rect(180, play_height + 12, 140, controls_height - 24)
        fire_rect = pygame.Rect(width - 180, play_height + 12, 160, controls_height - 24)

        # Game Loop
        in_game = True
        while in_game and running:
            for event in pygame.event.get():
                if event.type == pygame.QUIT:
                    running = False
                elif event.type == pygame.KEYDOWN:
                    if event.key == pygame.K_SPACE and not game.game_over:
                        game.player_shoot()
                    elif event.key == pygame.K_r and game.game_over:
                        game.restart()
                    elif event.key == pygame.K_ESCAPE and not IS_WEB:
                        running = False
                elif event.type == pygame.FINGERDOWN:
                    pos = _pointer_pos(event, width, height)
                    active_pointers[event.finger_id] = pos
                    if game.game_over:
                        game.restart()
                    elif fire_rect.collidepoint(pos):
                        game.player_shoot()
                elif event.type == pygame.FINGERMOTION:
                    if event.finger_id in active_pointers:
                        active_pointers[event.finger_id] = _pointer_pos(event, width, height)
                elif event.type == pygame.FINGERUP:
                    active_pointers.pop(event.finger_id, None)
                elif event.type == pygame.MOUSEBUTTONDOWN and not getattr(event, "touch", False):
                    pos = event.pos
                    active_pointers["mouse"] = pos
                    if game.game_over:
                        game.restart()
                    elif fire_rect.collidepoint(pos):
                        game.player_shoot()
                elif event.type == pygame.MOUSEMOTION and not getattr(event, "touch", False):
                    if "mouse" in active_pointers:
                        active_pointers["mouse"] = event.pos
                elif event.type == pygame.MOUSEBUTTONUP and not getattr(event, "touch", False):
                    active_pointers.pop("mouse", None)

            touch_left = any(left_rect.collidepoint(pos) for pos in active_pointers.values())
            touch_right = any(right_rect.collidepoint(pos) for pos in active_pointers.values())
            touch_fire = any(fire_rect.collidepoint(pos) for pos in active_pointers.values())

            if not game.game_over:
                keys = pygame.key.get_pressed()
                left = keys[pygame.K_a] or keys[pygame.K_LEFT] or touch_left
                right = keys[pygame.K_d] or keys[pygame.K_RIGHT] or touch_right

                game.player.move(left, right, width)
                game.update()

            screen.fill((10, 10, 20))
            game.draw(screen)

            if not game.game_over:
                hint = "A/D or Arrows to move | SPACE to shoot" if not IS_WEB else "Use buttons below to move & shoot"
            else:
                hint = "R or Tap to restart"
            controls_text = small_font.render(hint, True, (100, 150, 255))
            screen.blit(controls_text, (width - controls_text.get_width() - 10, play_height - 26))

            left_rect, right_rect, fire_rect = draw_touch_controls(
                screen,
                width,
                play_height,
                controls_height,
                button_font,
                touch_left,
                touch_right,
                touch_fire,
            )

            pygame.display.flip()
            await asyncio.sleep(0)
            clock.tick(60)

    pygame.quit()


asyncio.run(main())
