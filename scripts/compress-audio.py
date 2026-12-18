#!/usr/bin/env python3
"""Compress all project MP3 files to low-bitrate mono MP3 in place."""

import argparse
import json
import shutil
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import imageio_ffmpeg


def compress_one(ffmpeg, source, dry_run, bitrate, sample_rate):
    if dry_run:
        return source.stat().st_size
    with tempfile.NamedTemporaryFile(
        prefix=f"{source.stem}-",
        suffix=".mp3",
        dir=source.parent,
        delete=False,
    ) as temp_file:
        temp_path = Path(temp_file.name)
    try:
        subprocess.run(
            [
                ffmpeg,
                "-hide_banner",
                "-loglevel",
                "error",
                "-i",
                str(source),
                "-ac",
                "1",
                "-ar",
                str(sample_rate),
                "-b:a",
                bitrate,
                "-y",
                str(temp_path),
            ],
            check=True,
        )
        if temp_path.stat().st_size == 0:
            raise RuntimeError(f"empty output: {source}")
        shutil.copystat(source, temp_path)
        temp_path.replace(source)
        return source.stat().st_size
    except Exception:
        temp_path.unlink(missing_ok=True)
        raise


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--bitrate", default="8k")
    parser.add_argument("--sample-rate", type=int, default=16000)
    parser.add_argument("--workers", type=int, default=6)
    args = parser.parse_args()

    root = Path(__file__).resolve().parent.parent
    audio_dir = root / "public" / "audio"
    files = sorted(audio_dir.glob("*.mp3"))
    before = sum(path.stat().st_size for path in files)
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    after = 0
    failures = []

    with ThreadPoolExecutor(max_workers=args.workers) as executor:
        futures = {
            executor.submit(
                compress_one,
                ffmpeg,
                path,
                args.dry_run,
                args.bitrate,
                args.sample_rate,
            ): path
            for path in files
        }
        for index, future in enumerate(as_completed(futures), 1):
            path = futures[future]
            try:
                after += future.result()
            except Exception as error:
                failures.append({"file": path.name, "error": str(error)})
            if index % 500 == 0:
                print(json.dumps({"progress": index, "total": len(files)}, ensure_ascii=False), flush=True)

    print(json.dumps({
        "files": len(files),
        "beforeBytes": before,
        "afterBytes": after,
        "savedBytes": before - after,
        "savedPercent": round((before - after) / before * 100, 1) if before else 0,
        "failures": failures[:20],
    }, ensure_ascii=False, indent=2))
    if failures:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
