import pygame

class PlayerShip:
    def __init__(self, x, y, width=40, height=20, color=(0, 255, 0)):
        self.x = x
        self.y = y
        self.width = width
        self.height = height
        self.color = color
        self.rect = pygame.Rect(x, y, width, height)
        self.speed = 5

    def move(self, left, right, screen_width):
        if left and self.rect.left > 0:
            self.x -= self.speed
        if right and self.rect.right < screen_width:
            self.x += self.speed
        self.rect.x = int(self.x)

    def draw(self, screen):
        # Draw ship shape
        pygame.draw.rect(screen, self.color, self.rect)
        # Add cannon
        pygame.draw.rect(screen, (255, 255, 255), (self.rect.centerx - 2, self.rect.top - 5, 4, 5))