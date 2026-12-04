import os
import subprocess
import sys
from pathlib import Path
import imageio_ffmpeg
from playwright.sync_api import sync_playwright

WORK_DIR = Path(__file__).resolve().parent
OUT_DIR = WORK_DIR.parent
FRAMES_DIR = WORK_DIR / "frames"
STILLS_DIR = WORK_DIR / "stills"
HTML_PATH = WORK_DIR / "video.html"
AUDIO_PATH = WORK_DIR / "audio.wav"
MP4_PATH = OUT_DIR / "brag.mp4"
POSTER_PATH = OUT_DIR / "brag.jpg"

FPS = 30
DURATION = 20.0
TOTAL_FRAMES = int(FPS * DURATION)

CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
EDGE_PATH = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"


def get_browser_exe():
    if os.path.exists(CHROME_PATH):
        return CHROME_PATH
    if os.path.exists(EDGE_PATH):
        return EDGE_PATH
    return None


def capture_stills():
    STILLS_DIR.mkdir(parents=True, exist_ok=True)
    # Scene centers + mid-transition checks
    check_times = [2.0, 2.8, 6.5, 10.4, 11.4, 15.6, 16.8, 18.5]
    exe = get_browser_exe()

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=exe, headless=True)
        page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
        page.goto(HTML_PATH.as_uri(), wait_until="load")
        page.evaluate("document.fonts.ready")

        for t in check_times:
            page.evaluate(f"window.__setTime({t})")
            out = STILLS_DIR / f"still_{t:.1f}s.png"
            page.screenshot(path=str(out))
            print(f"Captured still {out.name}")

        browser.close()


def render_full():
    FRAMES_DIR.mkdir(parents=True, exist_ok=True)
    exe = get_browser_exe()

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=exe, headless=True)
        page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
        page.goto(HTML_PATH.as_uri(), wait_until="load")
        page.evaluate("document.fonts.ready")

        for i in range(TOTAL_FRAMES):
            t = i / FPS
            page.evaluate(f"window.__setTime({t:.6f})")
            frame_path = FRAMES_DIR / f"frame_{i:04d}.png"
            page.screenshot(path=str(frame_path))
            if i % 60 == 0 or i == TOTAL_FRAMES - 1:
                print(f"Captured frame {i + 1}/{TOTAL_FRAMES} (t={t:.2f}s)")

        browser.close()

    # Best settled frame for poster (Scene 3 settled resume at t=11.4s -> frame 342)
    poster_src = FRAMES_DIR / "frame_0342.png"
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()

    # Export brag.jpg
    subprocess.run(
        [ffmpeg, "-y", "-i", str(poster_src), "-q:v", "2", str(POSTER_PATH)],
        check=True,
    )

    # Bake poster as frame 0 (replace frame_0000.png so duration & audio sync stay exact)
    frame0 = FRAMES_DIR / "frame_0000.png"
    frame0.write_bytes(poster_src.read_bytes())

    # Encode 1920x1080 @ 30fps H.264 MP4 with AAC audio
    subprocess.run(
        [
            ffmpeg,
            "-y",
            "-framerate",
            str(FPS),
            "-i",
            str(FRAMES_DIR / "frame_%04d.png"),
            "-i",
            str(AUDIO_PATH),
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "18",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-shortest",
            "-movflags",
            "+faststart",
            str(MP4_PATH),
        ],
        check=True,
    )
    print(f"Rendered {MP4_PATH} and {POSTER_PATH}")


if __name__ == "__main__":
    if "--stills" in sys.argv:
        capture_stills()
    else:
        render_full()
