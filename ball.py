import pygame
import random

class Ball:
    def __init__(self, x, y, radius, color, speed):
        self.x = x
        self.y = y
        self.radius = radius
        self.color = color
        self.rect = pygame.Rect(x - radius, y - radius, radius * 2, radius * 2)
        self.base_speed = speed
        self.speed_x = self.base_speed * random.choice((1, -1))
        self.speed_y = self.base_speed * random.choice((1, -1))

    def move(self):
        self.x += self.speed_x
        self.y += self.speed_y
        self.rect.x = int(self.x)
        self.rect.y = int(self.y)

    def bounce_x(self):
        self.speed_x *= -1

    def bounce_y(self):
        self.speed_y *= -1

    def reset(self, x, y):
        self.x = x
        self.y = y
        self.rect.x = int(x)
        self.rect.y = int(y)
        self.speed_x = self.base_speed * random.choice((1, -1))
        self.speed_y = self.base_speed * random.choice((1, -1))

    def draw(self, screen):
        pygame.draw.circle(screen, self.color, (self.rect.centerx, self.rect.centery), self.radius)
        # Draw glow effect
        pygame.draw.circle(screen, self.color, (self.rect.centerx, self.rect.centery), self.radius + 2, 2)
