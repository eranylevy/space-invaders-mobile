import pygame

class Bullet:
    def __init__(self, x, y, speed_y, color=(255, 255, 255)):
        self.x = x
        self.y = y
        self.speed_y = speed_y
        self.color = color
        self.radius = 3
        self.rect = pygame.Rect(x - self.radius, y - self.radius, self.radius * 2, self.radius * 2)
        self.active = True

    def move(self):
        self.y += self.speed_y
        self.rect.y = int(self.y)

    def draw(self, screen):
        if self.active:
            pygame.draw.circle(screen, self.color, (self.rect.centerx, self.rect.centery), self.radius)

    def is_off_screen(self, height):
        return self.y < 0 or self.y > height