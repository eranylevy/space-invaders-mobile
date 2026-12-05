import pygame

class Barrier:
    def __init__(self, x, y, width=60, height=30):
        self.x = x
        self.y = y
        self.width = width
        self.height = height
        self.rect = pygame.Rect(x, y, width, height)
        self.health = 4  # Can take multiple hits
        self.color = (0, 255, 0)  # Green barrier

    def take_damage(self):
        self.health -= 1
        if self.health <= 0:
            self.health = 0
        # Change color based on health
        if self.health == 3:
            self.color = (150, 255, 0)
        elif self.health == 2:
            self.color = (255, 255, 0)
        elif self.health == 1:
            self.color = (255, 150, 0)
        elif self.health == 0:
            self.color = (100, 100, 100)  # Almost destroyed

    def draw(self, screen):
        if self.health > 0:
            pygame.draw.rect(screen, self.color, self.rect)
            # Draw some structure
            pygame.draw.line(screen, (0, 0, 0), (self.rect.left, self.rect.centery), (self.rect.right, self.rect.centery), 2)
            pygame.draw.line(screen, (0, 0, 0), (self.rect.centerx, self.rect.top), (self.rect.centerx, self.rect.bottom), 2)