"""Energy-based Music Mix API, independent of the DJ mixing workflow."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import math
import shutil
import subprocess
import tempfile
import uuid

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, StreamingResponse
from starlette.background import BackgroundTask

from engine import render
from mix_cover import generate_cover

router = APIRouter(prefix="/api/music-mix", tags=["Music Mix"])
MODES = {"build-up", "cool-down", "balanced", "wave"}


def energy_order(tracks, mode="build-up"):
    """Return stable indices; unlike DJ planning, energy controls the entire order."""
    if mode not in MODES:
        raise ValueError("Unknown energy progression.")
    ascending = sorted(range(len(tracks)), key=lambda i: (tracks[i]["energy"], i))
    if mode == "build-up":
        return ascending
    if mode == "cool-down":
        return ascending[::-1]
    if mode == "balanced":
        # Group similar-energy songs around the median, avoiding large jumps.
        median = sorted(float(t["energy"]) for t in tracks)[len(tracks) // 2]
        return sorted(range(len(tracks)), key=lambda i: (abs(tracks[i]["energy"] - median), i))
    # Alternate lower and higher energy while covering all songs exactly once.
    result = []
    low, high = 0, len(ascending) - 1
    while low <= high:
        result.append(ascending[low])
        low += 1
        if low <= high:
            result.append(ascending[high])
            high -= 1
    return result


def song_title(path, filename):
    """Read the original title tag, or use the uploaded filename stem."""
    try:
        result = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format_tags=title:stream_tags=title",
             "-of", "json", str(path)],
            capture_output=True, text=True, check=True, timeout=10,
        )
        info = json.loads(result.stdout)
        sources = [info.get("format", {}), *info.get("streams", [])]
        for source in sources:
            for key, value in source.get("tags", {}).items():
                if key.casefold() == "title" and isinstance(value, str) and value.strip():
                    return value.strip()
    except (OSError, subprocess.SubprocessError, ValueError):
        pass
    return Path(filename).stem or filename


def prepare(songs, mode, transition, directory):
    # Import at request time to reuse the established upload validation and analysis.
    from server import save_uploads, inspect_tracks
    if mode not in MODES:
        raise HTTPException(400, "Unknown energy progression.")
    if not 2 <= len(songs) <= 20:
        raise HTTPException(400, "Select between 2 and 20 songs.")
    if not 4 <= transition <= 32:
        raise HTTPException(400, "Transition must be between 4 and 32 seconds.")
    tracks, names = save_uploads(songs, directory, len(songs))
    analysis = inspect_tracks(tracks, names)
    for index, (track, path, name) in enumerate(zip(analysis, tracks, names), start=1):
        if not all(math.isfinite(track[field]) for field in ("bpm", "energy", "duration")):
            raise HTTPException(422, f"Track {index} ({name}) returned invalid audio measurements.")
        if track.get("beat_offset") is not None and not math.isfinite(track["beat_offset"]):
            track["beat_offset"] = None
        track["title"] = song_title(path, name)
    indices = energy_order(analysis, mode)
    return analysis, indices


@router.post("/analyze")
def analyze_music_mix(songs: list[UploadFile] = File(...), progression: str = Form("build-up"), transition: int = Form(8)):
    with TemporaryDirectory(prefix="music_mix_analysis_") as temp:
        analysis, indices = prepare(songs, progression, transition, Path(temp))
        return {"tracks": [{k: v for k, v in t.items() if k != "path"} for t in analysis],
                "order_indices": indices, "progression": progression}


def mix_result(audio, context, cover):
    boundary = uuid.uuid4().hex

    def parts():
        yield f'--{boundary}\r\nContent-Disposition: form-data; name="context"\r\n\r\n'.encode()
        yield json.dumps(context, ensure_ascii=False, allow_nan=False).encode()
        yield (f'\r\n--{boundary}\r\nContent-Disposition: form-data; name="audio"; filename="Music_Mix.mp3"\r\n'
               'Content-Type: audio/mpeg\r\n\r\n').encode()
        with audio.open("rb") as stream:
            yield from iter(lambda: stream.read(1024 * 1024), b"")
        if cover is not None:
            yield (f'\r\n--{boundary}\r\nContent-Disposition: form-data; name="cover"; filename="Music_Mix.jpg"\r\n'
                   'Content-Type: image/jpeg\r\n\r\n').encode()
            yield cover
        yield f'\r\n--{boundary}--\r\n'.encode()

    return StreamingResponse(parts(), media_type=f"multipart/form-data; boundary={boundary}",
                             background=BackgroundTask(audio.unlink, missing_ok=True))


@router.post("/render")
def render_music_mix(songs: list[UploadFile] = File(...), progression: str = Form("build-up"),
                     transition: int = Form(8), with_cover: bool = Form(False),
                     title: str = Form("Music Mix", max_length=120)):
    with TemporaryDirectory(prefix="music_mix_") as temp:
        analysis, indices = prepare(songs, progression, transition, Path(temp))
        output = Path(temp) / "Music_Mix.mp3"
        ordered = [analysis[i] for i in indices]
        try:
            # Music Mix preserves full songs and uses straightforward crossfades;
            # no beatmatching, phase alignment, kick overlays, or DJ optimization.
            render(ordered, output, transition=transition,
                   beatmatch=False, optimize=False, mastering="balanced")
        except Exception as exc:
            raise HTTPException(422, "Music Mix rendering failed; check track lengths and FFmpeg.") from exc
        if with_cover:
            context = {
                "title": title.strip() or "Music Mix", "progression": progression,
                "crossfade_seconds": transition,
                "tracks": [
                    {key: track.get(key) for key in ("title", "bpm", "key", "energy", "duration")}
                    for track in ordered
                ],
            }
            cache = Path(temp) / "cover-context.json"
            cache.write_text(json.dumps(context, ensure_ascii=False), encoding="utf-8")
            context = json.loads(cache.read_text(encoding="utf-8"))
            cover, context["cover_message"] = generate_cover(context)
        saved = Path(tempfile.gettempdir()) / ("music_mix_" + uuid.uuid4().hex + ".mp3")
        shutil.copyfile(output, saved)
        if with_cover:
            return mix_result(saved, context, cover)
        return FileResponse(saved, media_type="audio/mpeg", filename="Music_Mix.mp3",
                            background=BackgroundTask(lambda: saved.unlink(missing_ok=True)))

