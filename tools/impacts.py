"""Render the nine close-range metal collision effects used by the arena.

The sounds are deliberately built from short, irregular modes and filtered
noise.  That makes a collision read as dense chrome and weight instead of a
bell note, while keeping the transient clear on small phone speakers.
"""
from pathlib import Path
import subprocess
import wave

import numpy as np
from scipy.signal import butter, sosfilt


SR = 44100
OUT = Path(__file__).resolve().parents[1] / "public" / "audio"


def time(seconds):
    return np.arange(round(seconds * SR)) / SR


def filtered(signal, frequencies, kind="band", order=3):
    return sosfilt(butter(order, np.asarray(frequencies) / (SR / 2), kind,
                         output="sos"), signal, axis=0)


def stereo(signal, pan=0.0):
    # Equal-power panning retains the impact's centre weight.
    return np.column_stack((signal * np.sqrt((1 - pan) / 2),
                            signal * np.sqrt((1 + pan) / 2)))


def add_at(destination, source, at):
    start = round(at * SR)
    if start >= len(destination):
        return
    end = min(len(destination), start + len(source))
    destination[start:end] += source[:end - start]


def collision(seed, weight, length):
    """A single collision with an attack, body, broken metal and room tail."""
    random = np.random.default_rng(seed)
    t = time(length)
    output = np.zeros((len(t), 2))

    # The sub layer carries the mass. Its quick downward sweep prevents a
    # stable pitch from emerging, even in the heavier versions.
    low = np.sin(2 * np.pi * (58 / weight * t +
                               7.5 * (1 - np.exp(-32 * t))))
    output += stereo(low * np.exp(-t / (.055 * weight)), -.04) * (1.08 * weight)

    # Many non-harmonic, rapidly damping modes create a chrome crunch.
    modes = np.zeros((len(t), 2))
    for _ in range(54 if weight < 1.4 else 82):
        frequency = random.uniform(410, 8600) / (weight ** .18)
        decay = random.uniform(.012, .075) * (weight ** .42)
        amplitude = random.uniform(.025, .16) * (1600 / frequency) ** .38
        phase = random.uniform(0, 2 * np.pi)
        partial = np.sin(2 * np.pi * frequency * t + phase)
        modes += stereo(partial * np.exp(-t / decay), random.uniform(-.72, .72)) * amplitude
    output += modes

    # The initial scrape makes the impact speak clearly through a phone.
    noise = random.standard_normal(len(t))
    attack = filtered(noise, [1700, 10400]) * np.exp(-t / .012)
    body = filtered(noise, [300, 3600]) * np.exp(-t / (.048 * weight))
    output += stereo(attack, .09) * .92
    output += stereo(body, -.12) * (.38 + .16 * weight)

    # A few tiny off-grid fragments give every asset its own break pattern.
    for at in np.cumsum(random.uniform(.014, .047, random.integers(3, 6))):
        if at > length * .62:
            break
        fragment_t = time(.07)
        fragment = filtered(random.standard_normal(len(fragment_t)), [1900, 8500])
        fragment *= np.exp(-fragment_t / random.uniform(.007, .016))
        add_at(output, stereo(fragment, random.uniform(-.8, .8)) * random.uniform(.08, .19), at)

    # Very short dark reflection suggests the bowl without washing out hits.
    room = filtered(random.standard_normal(len(t)), [500, 4600])
    room *= np.exp(-np.maximum(t - .024, 0) / (.075 + .035 * weight))
    room[t < .024] = 0
    output += stereo(room, .22) * (.055 + .028 * weight)

    if weight >= 1.4:
        # Heavy hits carry a clearly separate, broad follow-up slam. The
        # scattered fragments are intentionally late enough to read as broken
        # chrome skipping through the bowl rather than a longer main hit.
        slam_t = time(.24)
        slam_noise = filtered(random.standard_normal(len(slam_t)), [260, 3100])
        slam_noise *= np.exp(-slam_t / .055)
        slam_low = np.sin(2 * np.pi * (43 * slam_t +
                          3 * (1 - np.exp(-25 * slam_t)))) * np.exp(-slam_t / .10)
        add_at(output, stereo(slam_noise * .45 + slam_low * .72, -.18), .072)
        for at in (.105, .132, .168, .207):
            splinter_t = time(.055)
            splinter = filtered(random.standard_normal(len(splinter_t)), [2400, 9800])
            splinter *= np.exp(-splinter_t / random.uniform(.008, .015))
            add_at(output, stereo(splinter, random.uniform(-.9, .9)) * random.uniform(.16, .28), at)
        reflection_t = time(.20)
        reflection = filtered(random.standard_normal(len(reflection_t)), [420, 4200])
        reflection *= np.exp(-reflection_t / .075)
        add_at(output, stereo(reflection, .42) * .12, .108)
    return output


def level(signal, target_db):
    """Set first-100ms mono RMS, leaving a safe true peak for Web Audio."""
    mono = signal.mean(axis=1)
    rms = np.sqrt(np.mean(mono[:round(.1 * SR)] ** 2))
    target = 10 ** (target_db / 20)
    signal *= target / max(rms, 1e-9)
    peak = np.max(np.abs(signal))
    # Keep encoded sample peaks below unity too.  MP3 reconstruction can lift
    # transients beyond the source peak, so this conservative ceiling matters.
    if peak > .58:
        signal *= .58 / peak
    return np.tanh(signal * 1.08) / np.tanh(1.08)


def write_mp3(name, signal):
    OUT.mkdir(parents=True, exist_ok=True)
    wav = OUT / f".{name}.wav"
    pcm = np.clip(signal, -.98, .98)
    with wave.open(str(wav), "wb") as file:
        file.setparams((2, 2, SR, 0, "NONE", "not compressed"))
        file.writeframes((pcm * 32767).astype("<i2").tobytes())
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav),
                    "-b:a", "128k", str(OUT / f"{name}.mp3")], check=True)
    wav.unlink()


def main():
    # Normal hits stay agile. The three big assets step from a hard body slam
    # to a broad, destructive impact, so the random picker remains expressive.
    for index, seed in enumerate((41, 67, 83, 109, 131, 157)):
        # Stereo panning and the encoder alter the summed mono reading. This
        # render target yields the intended decoded -15 dBFS body level.
        write_mp3(f"hit{index}", level(collision(seed, .83 + index * .055, .31), -20.0))
    for index, (seed, weight) in enumerate(((211, 1.5), (239, 1.72), (271, 1.95))):
        write_mp3(f"big{index}", level(collision(seed, weight, .48), -14.3))


if __name__ == "__main__":
    main()
