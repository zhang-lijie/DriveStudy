#!/usr/bin/env python3
"""Generate C1 narration and explanation audio with a natural Chinese voice."""

import argparse
import asyncio
import json
import re
from pathlib import Path

import edge_tts


VOICE = "zh-CN-XiaoxiaoNeural"
RATE = "-10%"
MAX_PARALLEL = 6


def build_text(question, kind):
    if kind == "narration":
        parts = [question["stem"]]
        for option in question.get("options", []):
            parts.append(f"{option['id']}，{option['text']}")
        return "。".join(part.strip() for part in parts if part.strip())

    explanation = question.get("explanation", "").strip()
    answers = "、".join(question.get("answers", []))
    return f"正确答案，{answers}。{explanation}" if answers else explanation


def audio_path(audio_dir, question_id, kind):
    if kind == "narration":
        return audio_dir / f"{question_id}.mp3"
    return audio_dir / f"{question_id}-exp.mp3"


async def synthesize_one(semaphore, question, kind, audio_dir, force):
    output = audio_path(audio_dir, question["id"], kind)
    if output.exists() and output.stat().st_size > 0 and not force:
        return "skipped"

    text = build_text(question, kind)
    if not text:
        return "empty"

    temp = output.with_suffix(output.suffix + ".tmp")
    async with semaphore:
        for attempt in range(3):
            try:
                await edge_tts.Communicate(text, VOICE, rate=RATE).save(str(temp))
                if not temp.exists() or temp.stat().st_size == 0:
                    raise RuntimeError("生成的音频为空")
                temp.replace(output)
                return "generated"
            except Exception:
                if temp.exists():
                    temp.unlink()
                if attempt == 2:
                    raise
                await asyncio.sleep(1 + attempt)
    return "failed"


async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--force", action="store_true", help="重新生成已存在的音频")
    parser.add_argument("--limit", type=int, help="只处理指定数量的任务，用于试运行")
    args = parser.parse_args()

    root = Path(__file__).resolve().parent.parent
    questions = json.loads((root / "src" / "data" / "questions.json").read_text(encoding="utf-8"))
    c1_questions = [question for question in questions if "C1" in question.get("licenseTypes", [])]

    tasks = []
    for question in c1_questions:
        if not question.get("media", {}).get("narrationAudio") or args.force:
            tasks.append((question, "narration"))
        if args.force or not question.get("media", {}).get("explanationAudio"):
            tasks.append((question, "explanation"))
    if args.limit is not None:
        tasks = tasks[: args.limit]

    audio_dir = root / "public" / "audio"
    audio_dir.mkdir(exist_ok=True)
    semaphore = asyncio.Semaphore(MAX_PARALLEL)
    counts = {"generated": 0, "skipped": 0, "empty": 0, "failed": 0}
    failures = []

    async def run(question, kind):
        question_id = question["id"]
        try:
            result = await synthesize_one(semaphore, question, kind, audio_dir, args.force)
            counts[result] += 1
        except Exception as error:
            counts["failed"] += 1
            failures.append({"id": question_id, "kind": kind, "error": str(error)})
        if (counts["generated"] + counts["skipped"] + counts["empty"] + counts["failed"]) % 100 == 0:
            print(json.dumps({"progress": sum(counts.values()), "counts": counts}, ensure_ascii=False), flush=True)

    await asyncio.gather(*(run(question, kind) for question, kind in tasks))
    print(json.dumps({"totalTasks": len(tasks), "counts": counts, "failures": failures[:20]}, ensure_ascii=False, indent=2))
    if failures:
        raise SystemExit(1)


if __name__ == "__main__":
    asyncio.run(main())
