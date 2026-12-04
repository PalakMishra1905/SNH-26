import math
import os
import wave
import numpy as np

SAMPLE_RATE = 44100
DURATION = 20.0
NUM_SAMPLES = int(SAMPLE_RATE * DURATION)


def envelope(t, attack=0.01, decay=0.2):
    if t < 0:
        return 0.0
    if t < attack:
        return t / max(attack, 1e-5)
    return math.exp(-(t - attack) / max(decay, 1e-5))


def main():
    out_dir = os.path.dirname(os.path.abspath(__file__))
    wav_path = os.path.join(out_dir, "audio.wav")

    t = np.linspace(0.0, DURATION, NUM_SAMPLES, endpoint=False)
    left = np.zeros(NUM_SAMPLES, dtype=np.float64)
    right = np.zeros(NUM_SAMPLES, dtype=np.float64)

    # Chord progression in C minor / Eb major (120 BPM = 2s per bar, 4s per chord)
    # Cm9 -> Abmaj7 -> EbMaj7 -> Bb6 -> Cm9 (resolution)
    chords = [
        (0.0, 4.0, [130.81, 196.00, 233.08, 293.66, 311.13]),   # Cm9
        (4.0, 8.0, [103.83, 155.56, 196.00, 246.94, 311.13]),   # Abmaj7
        (8.0, 12.5, [155.56, 196.00, 233.08, 293.66, 392.00]),  # Ebmaj7
        (12.5, 17.0, [116.54, 174.61, 233.08, 293.66, 349.23]), # Bb6
        (17.0, 20.0, [130.81, 196.00, 261.63, 311.13, 392.00]), # Cm7/Eb resolve
    ]

    # 1. Warm ambient synth pad
    for start, end, freqs in chords:
        mask = (t >= start) & (t < end)
        local_t = t[mask] - start
        dur = end - start
        fade_in = np.clip(local_t / 0.35, 0.0, 1.0)
        fade_out = np.clip((dur - local_t) / 0.45, 0.0, 1.0)
        env = fade_in * fade_out

        # Slight low-pass feel during offline chaos scene (7.5s - 10.5s)
        offline_dip = np.where((t[mask] >= 7.5) & (t[mask] < 10.5), 0.65, 1.0)

        pad = np.zeros_like(local_t)
        for idx, f in enumerate(freqs):
            detune = 1.0 + (idx - 2) * 0.0018
            pad += 0.14 * np.sin(2 * math.pi * f * local_t)
            pad += 0.06 * np.sin(2 * math.pi * f * detune * local_t + 0.4)

        left[mask] += pad * env * offline_dip * 0.36
        right[mask] += pad * env * offline_dip * 0.36

    # 2. 120 BPM soft pulse bass & hi-hat grid (0.5s per beat)
    for beat in range(40):
        beat_t = beat * 0.5
        start_idx = int(beat_t * SAMPLE_RATE)
        # Kick-like sub thump on even beats
        if beat % 2 == 0 and beat_t < 19.0:
            seg_len = min(int(0.28 * SAMPLE_RATE), NUM_SAMPLES - start_idx)
            lt = np.arange(seg_len) / SAMPLE_RATE
            freq_sweep = 95.0 * np.exp(-lt * 16.0) + 42.0
            kick = np.sin(2 * math.pi * np.cumsum(freq_sweep) / SAMPLE_RATE) * np.exp(-lt * 11.0)
            left[start_idx : start_idx + seg_len] += kick * 0.22
            right[start_idx : start_idx + seg_len] += kick * 0.22

        # Soft eighth-note pluck arpeggio in active command center scenes (3.0s - 17.0s)
        if 3.0 <= beat_t < 17.0:
            arp_notes = [261.63, 311.13, 392.00, 466.16, 523.25, 392.00, 311.13, 293.66]
            note_f = arp_notes[beat % len(arp_notes)]
            seg_len = min(int(0.32 * SAMPLE_RATE), NUM_SAMPLES - start_idx)
            lt = np.arange(seg_len) / SAMPLE_RATE
            pluck = (
                np.sin(2 * math.pi * note_f * lt) * 0.7
                + np.sin(2 * math.pi * note_f * 2.0 * lt) * 0.2
            ) * np.exp(-lt * 8.5)
            pan_l = 0.65 if beat % 2 == 0 else 0.45
            pan_r = 0.45 if beat % 2 == 0 else 0.65
            left[start_idx : start_idx + seg_len] += pluck * 0.08 * pan_l
            right[start_idx : start_idx + seg_len] += pluck * 0.08 * pan_r

    # 3. Subtle UI SFX cues synced to storyboard beats
    def add_chime(cue_t, freqs, amp=0.14, decay=0.45):
        s_idx = int(cue_t * SAMPLE_RATE)
        seg_len = min(int(decay * 3.0 * SAMPLE_RATE), NUM_SAMPLES - s_idx)
        if seg_len <= 0:
            return
        lt = np.arange(seg_len) / SAMPLE_RATE
        sig = np.zeros_like(lt)
        for i, f in enumerate(freqs):
            delay = i * 0.045
            m = lt >= delay
            sig[m] += np.sin(2 * math.pi * f * (lt[m] - delay)) * np.exp(-(lt[m] - delay) / decay)
        left[s_idx : s_idx + seg_len] += sig * amp
        right[s_idx : s_idx + seg_len] += sig * amp

    def add_click(cue_t, freq=1200.0, amp=0.07):
        s_idx = int(cue_t * SAMPLE_RATE)
        seg_len = min(int(0.05 * SAMPLE_RATE), NUM_SAMPLES - s_idx)
        if seg_len <= 0:
            return
        lt = np.arange(seg_len) / SAMPLE_RATE
        sig = np.sin(2 * math.pi * freq * lt) * np.exp(-lt * 80.0)
        left[s_idx : s_idx + seg_len] += sig * amp
        right[s_idx : s_idx + seg_len] += sig * amp

    # Scene 1 -> "Not anymore." snap
    add_chime(1.6, [523.25, 659.25], amp=0.10, decay=0.35)
    # Scene 2 -> Command center reveal + incident click + step check
    add_chime(3.0, [392.00, 523.25, 659.25], amp=0.11, decay=0.40)
    add_click(4.3, 1100.0, 0.07)
    add_click(5.2, 1450.0, 0.07)
    # Scene 3 -> Simulate Offline toggle + step + instant IndexedDB resume chime
    add_click(7.8, 720.0, 0.08)
    add_click(8.8, 1450.0, 0.07)
    add_chime(10.8, [523.25, 659.25, 783.99], amp=0.13, decay=0.45)
    # Scene 4 -> Reconnect flush + Handoff QR + Handoff toast ping
    add_chime(12.8, [523.25, 783.99, 1046.50], amp=0.12, decay=0.40)
    add_click(14.0, 1280.0, 0.07)
    add_chime(15.2, [659.25, 987.77, 1318.51], amp=0.12, decay=0.45)
    # Scene 5 -> Outro resolve
    add_chime(17.0, [392.00, 523.25, 783.99], amp=0.11, decay=0.60)

    # Master fade-in/fade-out and soft limiter
    master_fade_in = np.clip(t / 0.2, 0.0, 1.0)
    master_fade_out = np.clip((DURATION - t) / 0.8, 0.0, 1.0)
    left = np.tanh(left * master_fade_in * master_fade_out * 0.95)
    right = np.tanh(right * master_fade_in * master_fade_out * 0.95)

    stereo = np.stack([left, right], axis=1)
    pcm = (stereo * 32767.0).astype(np.int16)

    with wave.open(wav_path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(pcm.tobytes())

    print(f"Generated {wav_path} ({DURATION}s @ {SAMPLE_RATE}Hz)")


if __name__ == "__main__":
    main()
