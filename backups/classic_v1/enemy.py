import pygame
import random

class Enemy:
    def __init__(self, x, y, width=30, height=20, color=(255, 0, 0)):
        self.x = x
        self.y = y
        self.width = width
        self.height = height
        self.color = color
        self.rect = pygame.Rect(x, y, width, height)
        self.speed_x = 1
        self.speed_y = 0
        self.move_down_distance = 20
        self.active = True
        self.shoot_timer = random.randint(100, 300)  # Random shoot interval

    def move(self):
        self.x += self.speed_x
        self.rect.x = int(self.x)

    def move_down(self):
        self.y += self.move_down_distance
        self.rect.y = int(self.y)
        self.speed_x *= -1  # Reverse direction

    def update_shoot_timer(self):
        if self.shoot_timer > 0:
            self.shoot_timer -= 1

    def can_shoot(self):
        return self.shoot_timer <= 0

    def reset_shoot_timer(self):
        self.shoot_timer = random.randint(200, 500)

    def draw(self, screen):
        if self.active:
            # Draw simple spaceship shape
            pygame.draw.rect(screen, self.color, self.rect)
            # Add some details
            pygame.draw.rect(screen, (255, 255, 0), (self.rect.centerx - 5, self.rect.top, 10, 5))  # Cockpit