import pygame
import random
from bullet import Bullet
from enemy import Enemy
from ship import PlayerShip
from barrier import Barrier
from sounds import SoundManager

class SpaceInvadersGame:
    def __init__(self, width, height):
        self.width = width
        self.height = height
        self.player = PlayerShip(width // 2 - 20, height - 50)
        self.enemies = []
        self.bullets = []
        self.enemy_bullets = []
        self.barriers = []
        self.score = 0
        self.lives = 3
        self.game_over = False
        self.wave = 1
        self.font = pygame.font.Font(None, 36)
        self.large_font = pygame.font.Font(None, 74)
        self.sound_manager = SoundManager()
        self.create_enemies()
        self.create_barriers()

    def create_barriers(self):
        self.barriers = []
        barrier_y = self.height - 120
        barrier_spacing = self.width // 5
        for i in range(4):
            x = barrier_spacing * (i + 1) - 30
            barrier = Barrier(x, barrier_y)
            self.barriers.append(barrier)

    def create_enemies(self):
        self.enemies = []
        rows = 5
        cols = 10
        enemy_width = 30
        enemy_height = 20
        spacing_x = 50
        spacing_y = 40
        start_x = (self.width - (cols * spacing_x)) // 2
        start_y = 50

        for row in range(rows):
            for col in range(cols):
                x = start_x + col * spacing_x
                y = start_y + row * spacing_y
                enemy = Enemy(x, y)
                self.enemies.append(enemy)

    def create_enemies(self):
        self.enemies = []
        rows = 5
        cols = 10
        enemy_width = 30
        enemy_height = 20
        spacing_x = 50
        spacing_y = 40
        start_x = (self.width - (cols * spacing_x)) // 2
        start_y = 50

        for row in range(rows):
            for col in range(cols):
                x = start_x + col * spacing_x
                y = start_y + row * spacing_y
                enemy = Enemy(x, y)
                self.enemies.append(enemy)

    def update(self):
        if self.game_over:
            return

        # Move player bullets
        for bullet in self.bullets[:]:
            bullet.move()
            if bullet.is_off_screen(self.height):
                self.bullets.remove(bullet)
            else:
                # Check collision with enemies
                hit_enemy = False
                for enemy in self.enemies[:]:
                    if enemy.active and bullet.rect.colliderect(enemy.rect):
                        enemy.active = False
                        self.bullets.remove(bullet)
                        self.score += 10
                        print("💥 Enemy destroyed! Playing explosion sound...")  # Debug
                        self.sound_manager.play_explosion()  # Explosion sound
                        hit_enemy = True
                        break
                
                if not hit_enemy:
                    # Check collision with barriers
                    for barrier in self.barriers[:]:
                        if barrier.health > 0 and bullet.rect.colliderect(barrier.rect):
                            barrier.take_damage()
                            self.bullets.remove(bullet)
                            break

        # Move enemy bullets
        for bullet in self.enemy_bullets[:]:
            bullet.move()
            if bullet.is_off_screen(self.height):
                self.enemy_bullets.remove(bullet)
            else:
                # Check collision with barriers
                hit_barrier = False
                for barrier in self.barriers[:]:
                    if barrier.health > 0 and bullet.rect.colliderect(barrier.rect):
                        barrier.take_damage()
                        self.enemy_bullets.remove(bullet)
                        hit_barrier = True
                        break
                
                if not hit_barrier and bullet.rect.colliderect(self.player.rect):
                    self.enemy_bullets.remove(bullet)
                    self.lives -= 1
                    self.sound_manager.play_score()  # Reuse sound
                    if self.lives <= 0:
                        self.game_over = True

        # Update enemies
        move_down = False
        for enemy in self.enemies:
            if enemy.active:
                enemy.update_shoot_timer()
                if enemy.can_shoot():
                    # Shoot bullet down
                    bullet = Bullet(enemy.rect.centerx, enemy.rect.bottom, 3, (255, 0, 0))
                    self.enemy_bullets.append(bullet)
                    enemy.reset_shoot_timer()

                enemy.move()
                if enemy.rect.left <= 0 or enemy.rect.right >= self.width:
                    move_down = True

        if move_down:
            for enemy in self.enemies:
                if enemy.active:
                    enemy.move_down()

        # Check if enemies reached bottom
        for enemy in self.enemies:
            if enemy.active and enemy.rect.bottom >= self.height - 60:
                self.game_over = True
                break

        # Check if all enemies destroyed
        active_enemies = [e for e in self.enemies if e.active]
        if not active_enemies:
            self.wave += 1
            self.create_enemies()
            # Increase difficulty
            for enemy in self.enemies:
                enemy.speed_x += 0.5

    def player_shoot(self):
        if len(self.bullets) < 5:  # Limit bullets on screen
            bullet = Bullet(self.player.rect.centerx, self.player.rect.top, -5)
            self.bullets.append(bullet)
            self.sound_manager.play_wall_bounce()  # Reuse sound

    def draw(self, screen):
        # Draw barriers
        for barrier in self.barriers:
            barrier.draw(screen)

        # Draw player
        self.player.draw(screen)

        # Draw enemies
        for enemy in self.enemies:
            enemy.draw(screen)

        # Draw bullets
        for bullet in self.bullets:
            bullet.draw(screen)

        for bullet in self.enemy_bullets:
            bullet.draw(screen)

        # Draw UI
        score_text = self.font.render(f"Score: {self.score}", True, (255, 255, 255))
        screen.blit(score_text, (10, 10))

        lives_text = self.font.render(f"Lives: {self.lives}", True, (255, 255, 255))
        screen.blit(lives_text, (10, 40))

        wave_text = self.font.render(f"Wave: {self.wave}", True, (255, 255, 255))
        screen.blit(wave_text, (10, 70))

        if self.game_over:
            game_over_text = self.large_font.render("GAME OVER", True, (255, 0, 0))
            screen.blit(game_over_text, (self.width // 2 - game_over_text.get_width() // 2, self.height // 2 - 50))

            restart_text = self.font.render("Press R or Tap to restart", True, (255, 255, 255))
            screen.blit(restart_text, (self.width // 2 - restart_text.get_width() // 2, self.height // 2 + 20))

    def restart(self):
        self.player = PlayerShip(self.width // 2 - 20, self.height - 50)
        self.enemies = []
        self.bullets = []
        self.enemy_bullets = []
        self.barriers = []
        self.score = 0
        self.lives = 3
        self.game_over = False
        self.wave = 1
        self.create_enemies()
        self.create_barriers()
