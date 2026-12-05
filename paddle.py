import pygame
import random

class Paddle:
    def __init__(self, x, y, width, height, color, speed):
        self.rect = pygame.Rect(x, y, width, height)
        self.color = color
        self.speed = speed

    def draw(self, screen):
        pygame.draw.rect(screen, self.color, self.rect)
        # Draw glow effect on edges
        pygame.draw.rect(screen, self.color, self.rect, 2)

    def constrain(self, screen_height):
        if self.rect.top < 0:
            self.rect.top = 0
        if self.rect.bottom > screen_height:
            self.rect.bottom = screen_height

class PlayerPaddle(Paddle):
    def move(self, up, down):
        if up:
            self.rect.y -= self.speed
        if down:
            self.rect.y += self.speed

class NPCPaddle(Paddle):
    def __init__(self, x, y, width, height, color, speed):
        super().__init__(x, y, width, height, color, speed)
        self.bias = 0
        self.last_ball_speed_x = 0
        self.reaction_delay = 0

    def move(self, ball):
        # Detect if ball changed direction towards NPC (assuming NPC is on the right)
        # Ball moving right means speed_x > 0
        if ball.speed_x > 0 and self.last_ball_speed_x <= 0:
             # Ball just started coming towards us. Decide on difficulty levels
             difficulty_factor = self.speed / 7.0  # Base speed is 6-7
             mistake_chance = 0.25 * (1 - difficulty_factor)  # Harder = less mistakes
             
             if random.random() < mistake_chance:
                 self.bias = random.randint(-80, 80)  # Bigger mistake margin
                 self.reaction_delay = random.randint(2, 5)  # Delayed reaction
             else:
                 self.bias = random.randint(-20, 20)  # Small natural variation
                 self.reaction_delay = 0
        
        self.last_ball_speed_x = ball.speed_x

        if self.reaction_delay > 0:
            self.reaction_delay -= 1
            return  # Delayed reaction - stay still for a frame

        if ball.speed_x > 0:
            target_y = ball.rect.centery + self.bias
            # Add smooth movement instead of jump
            if self.rect.centery < target_y - 5:
                self.rect.y += self.speed
            elif self.rect.centery > target_y + 5:
                self.rect.y -= self.speed
        else:
            # Return to center slowly when ball is not coming
            center_target = 300  # Middle of screen (height/2)
            if self.rect.centery < center_target - 20:
                self.rect.y += self.speed // 3
            elif self.rect.centery > center_target + 20:
                self.rect.y -= self.speed // 3
