import array
from io import BytesIO
import math
import random
import wave
import pygame


class SoundManager:
    def __init__(self):
        self.sample_rate = 22050
        self.sounds = {}
        try:
            if not pygame.mixer.get_init():
                pygame.mixer.init(frequency=self.sample_rate, size=-16, channels=2, buffer=512)
            self._create_sounds()
        except pygame.error:
            # Audio may be unavailable in headless or restricted browser contexts.
            self.sounds = {}

    def _create_sounds(self):
        """Create synthetic sounds for the game using only the Python standard library."""
        self.sounds["paddle_hit"] = self._generate_beep(400, 0.1)
        self.sounds["wall_bounce"] = self._generate_beep(500, 0.08)
        self.sounds["score"] = self._generate_score_sound()
        self.sounds["explosion"] = self._generate_explosion_sound()

    def _samples_to_sound(self, mono_samples):
        """Convert normalized [-1.0, 1.0] mono float samples into a stereo pygame Sound."""
        stereo = array.array("h")
        for sample in mono_samples:
            clamped = max(-1.0, min(1.0, sample))
            val = int(clamped * 32767)
            stereo.append(val)
            stereo.append(val)

        buf = BytesIO()
        with wave.open(buf, "wb") as wav_file:
            wav_file.setnchannels(2)
            wav_file.setsampwidth(2)
            wav_file.setframerate(self.sample_rate)
            wav_file.writeframes(stereo.tobytes())
        buf.seek(0)

        try:
            return pygame.mixer.Sound(file=buf)
        except pygame.error:
            return None

    def _generate_beep(self, frequency, duration):
        """Generate a simple beep sound."""
        num_samples = max(1, int(self.sample_rate * duration))
        mono = []
        for i in range(num_samples):
            t = i / self.sample_rate
            envelope = 1.0 - (i / num_samples)
            mono.append(math.sin(2.0 * math.pi * frequency * t) * envelope * 0.3)
        return self._samples_to_sound(mono)

    def _generate_score_sound(self):
        """Generate an ascending tone for scoring."""
        duration = 0.3
        num_samples = max(1, int(self.sample_rate * duration))
        mono = []
        for i in range(num_samples):
            progress = i / num_samples
            t = i / self.sample_rate
            freq = 400.0 + 400.0 * progress
            envelope = 1.0 - 0.8 * progress
            mono.append(math.sin(2.0 * math.pi * freq * t / self.sample_rate) * 0.3 * envelope)
        return self._samples_to_sound(mono)

    def _generate_explosion_sound(self):
        """Generate an explosion sound with descending frequency and noise."""
        duration = 0.6
        num_samples = max(1, int(self.sample_rate * duration))
        mono = []
        for i in range(num_samples):
            progress = i / num_samples
            t = i / self.sample_rate
            freq_main = 1000.0 - 900.0 * progress
            freq_sub = 500.0 - 450.0 * progress
            tone = (
                math.sin(2.0 * math.pi * freq_main * t / self.sample_rate) * 0.5
                + math.sin(2.0 * math.pi * freq_sub * t / self.sample_rate) * 0.3
            )
            noise = random.gauss(0.0, 0.2)
            envelope = 1.0 - progress
            mono.append((tone * 0.6 + noise * 0.4) * 0.5 * envelope)
        return self._samples_to_sound(mono)

    def _play(self, name):
        try:
            sound = self.sounds.get(name)
            if sound:
                sound.play()
        except pygame.error:
            pass

    def play_paddle_hit(self):
        """Play sound when ball hits paddle."""
        self._play("paddle_hit")

    def play_wall_bounce(self):
        """Play sound when shooting or bouncing."""
        self._play("wall_bounce")

    def play_score(self):
        """Play sound when player is hit or scores."""
        self._play("score")

    def play_explosion(self):
        """Play sound when enemy is destroyed."""
        self._play("explosion")
