#!/usr/bin/env python3
"""Generate an image with Cloudflare Workers AI, Google Gemini (Nano Banana) or OpenAI (GPT Image).

The provider is inferred from --model:
  Cloudflare: flux-1-schnell (default, free tier), flux-2-dev, flux-2-klein-9b, flux-2-klein-4b
  Gemini:     nano-banana-pro, nano-banana-2, nano-banana, or any raw gemini-*-image id
  OpenAI:     gpt-image-2, gpt-image-2.5-flare, gpt-image-2.5-sunburst, gpt-image-1.5, or any gpt-image-* id

Keys come from the environment or .env / app/.env:
  CF_ACCOUNT_ID + CF_API_TOKEN, GEMINI_API_KEY, OPENAI_API_KEY

Every paid call is appended to a usage log (IMAGE_USAGE_LOG, default refs/generated/usage.csv when that
folder exists, else ./image-usage.csv) and refused once today's estimated spend passes
IMAGE_DAILY_BUDGET_USD (default 5). --force skips the budget check.
"""
import argparse
import base64
import csv
import datetime as dt
import mimetypes
import os
import sys
from pathlib import Path

import requests

CLOUDFLARE = {
    "flux-1-schnell": "@cf/black-forest-labs/flux-1-schnell",
    "flux-2-dev": "@cf/black-forest-labs/flux-2-dev",
    "flux-2-klein-9b": "@cf/black-forest-labs/flux-2-klein-9b",
    "flux-2-klein-4b": "@cf/black-forest-labs/flux-2-klein-4b",
}
GEMINI_ALIASES = {
    "nano-banana-pro": "gemini-3-pro-image",
    "nano-banana-2": "gemini-3.1-flash-image",
    "nano-banana": "gemini-2.5-flash-image",
}
# Rough per-image USD estimates for the budget guard only. Check the provider's pricing page; edit freely.
GEMINI_EST_USD = {"gemini-3-pro-image": {"1K": 0.14, "2K": 0.14, "4K": 0.24}}
GEMINI_EST_DEFAULT = 0.05
# OpenAI GPT Image bills per token; these are the published gpt-image-2 rates (USD per 1M tokens).
OPENAI_RATES = {"text_in": 5.0, "image_in": 8.0, "image_out": 30.0}
OPENAI_SIZES = {"1:1": "1024x1024", "2:3": "1024x1536", "3:4": "1024x1536", "9:16": "1024x1536", "4:5": "1024x1536",
                "3:2": "1536x1024", "4:3": "1536x1024", "16:9": "1536x1024", "5:4": "1536x1024"}


def load_env() -> None:
    """Load KEY=VALUE lines from .env files (cwd, then app/.env) without overriding the environment."""
    for candidate in (Path.cwd() / ".env", Path.cwd() / "app" / ".env"):
        if not candidate.is_file():
            continue
        for line in candidate.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            key = key.strip().removeprefix("export ").strip()
            os.environ.setdefault(key, value.strip().strip('"').strip("'"))


def provider_for(model: str) -> str:
    if model in CLOUDFLARE:
        return "cloudflare"
    if model in GEMINI_ALIASES or model.startswith("gemini-"):
        return "gemini"
    if model.startswith(("gpt-image", "dall-e")):
        return "openai"
    sys.exit(f"Unknown model '{model}'. Use a Cloudflare, Gemini (nano-banana-*) or OpenAI (gpt-image-*) model.")


def need(var: str) -> str:
    value = os.environ.get(var)
    if not value:
        sys.exit(f"Missing {var} (set it in app/.env or the environment).")
    return value


def fail(resp: requests.Response, who: str) -> None:
    try:
        detail = resp.json()
        detail = detail.get("error") or detail.get("errors") or detail
    except ValueError:
        detail = resp.text[:400]
    sys.exit(f"{who} error {resp.status_code}: {detail}")


# ---------------------------------------------------------------- usage log / budget

def usage_path() -> Path:
    if os.environ.get("IMAGE_USAGE_LOG"):
        return Path(os.environ["IMAGE_USAGE_LOG"])
    return Path("refs/generated/usage.csv") if Path("refs/generated").is_dir() else Path("image-usage.csv")


def spent_today(path: Path) -> float:
    if not path.is_file():
        return 0.0
    today = dt.date.today().isoformat()
    with path.open(newline="", encoding="utf-8") as fh:
        return sum(float(r["est_usd"] or 0) for r in csv.DictReader(fh) if r["time"].startswith(today))


def log_usage(path: Path, row: dict) -> None:
    new = not path.is_file()
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=["time", "provider", "model", "size", "refs", "est_usd", "tokens", "output", "prompt"])
        if new:
            writer.writeheader()
        writer.writerow(row)


# ---------------------------------------------------------------- providers

def run_cloudflare(args) -> tuple[bytes, str, float, str]:
    account, token = need("CF_ACCOUNT_ID"), need("CF_API_TOKEN")
    url = f"https://api.cloudflare.com/client/v4/accounts/{account}/ai/run/{CLOUDFLARE[args.model]}"
    headers = {"Authorization": f"Bearer {token}"}
    if args.model == "flux-1-schnell":
        body = {"prompt": args.prompt, "steps": max(1, min(args.steps or 4, 8))}
        resp = requests.post(url, headers=headers, json=body, timeout=180)
    else:
        fields = {"prompt": (None, args.prompt), "width": (None, str(args.width)), "height": (None, str(args.height))}
        if args.steps:
            fields["steps"] = (None, str(args.steps))
        if args.seed is not None:
            fields["seed"] = (None, str(args.seed))
        for i, ref in enumerate(args.ref[:4]):
            fields[f"input_image_{i}"] = (Path(ref).name, Path(ref).read_bytes(), mimetypes.guess_type(ref)[0] or "image/jpeg")
        resp = requests.post(url, headers=headers, files=fields, timeout=300)
    if not resp.ok:
        fail(resp, "Cloudflare")
    data = resp.json()
    if not data.get("success", False):
        sys.exit(f"Cloudflare error: {data.get('errors')}")
    return base64.b64decode(data["result"]["image"]), "image/jpeg", 0.0, ""  # free daily neurons


def run_gemini(args) -> tuple[bytes, str, float, str]:
    key = need("GEMINI_API_KEY")
    model = GEMINI_ALIASES.get(args.model, args.model)
    parts = [{"text": args.prompt}]
    for ref in args.ref[:14]:
        mime = mimetypes.guess_type(ref)[0] or "image/png"
        parts.append({"inline_data": {"mime_type": mime, "data": base64.b64encode(Path(ref).read_bytes()).decode()}})
    image_config = {"aspectRatio": args.aspect}
    if args.resolution:
        image_config["imageSize"] = args.resolution
    body = {"contents": [{"parts": parts}], "generationConfig": {"responseModalities": ["TEXT", "IMAGE"], "imageConfig": image_config}}
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    resp = requests.post(url, headers={"x-goog-api-key": key}, json=body, timeout=300)
    if not resp.ok:
        fail(resp, "Gemini")
    data = resp.json()
    text_bits = []
    for cand in data.get("candidates", []):
        for part in cand.get("content", {}).get("parts", []):
            blob = part.get("inlineData") or part.get("inline_data")
            if blob:
                usage = data.get("usageMetadata", {})
                est = GEMINI_EST_USD.get(model, {}).get(args.resolution or "1K", GEMINI_EST_DEFAULT)
                return base64.b64decode(blob["data"]), blob.get("mimeType", "image/png"), est, str(usage.get("totalTokenCount", ""))
            if part.get("text"):
                text_bits.append(part["text"])
    reason = data.get("promptFeedback") or [c.get("finishReason") for c in data.get("candidates", [])]
    sys.exit(f"Gemini returned no image. Reason: {reason}. Text: {' '.join(text_bits)[:300]}")


def run_openai(args) -> tuple[bytes, str, float, str]:
    key = need("OPENAI_API_KEY")
    headers = {"Authorization": f"Bearer {key}"}
    size = args.size or OPENAI_SIZES.get(args.aspect, "auto")
    fmt = "png" if args.transparent else args.format
    opts = {"model": args.model, "prompt": args.prompt, "size": size, "quality": args.quality, "output_format": fmt}
    if args.transparent:
        opts["background"] = "transparent"
    if args.ref:
        files = [("image[]", (Path(r).name, Path(r).read_bytes(), mimetypes.guess_type(r)[0] or "image/png")) for r in args.ref[:16]]
        resp = requests.post("https://api.openai.com/v1/images/edits", headers=headers,
                             data={k: str(v) for k, v in opts.items()}, files=files, timeout=300)
    else:
        resp = requests.post("https://api.openai.com/v1/images/generations", headers=headers, json=opts, timeout=300)
    if not resp.ok:
        fail(resp, "OpenAI")
    data = resp.json()
    usage = data.get("usage") or {}
    details = usage.get("input_tokens_details") or {}
    est = (details.get("text_tokens", 0) * OPENAI_RATES["text_in"] + details.get("image_tokens", 0) * OPENAI_RATES["image_in"]
           + usage.get("output_tokens", 0) * OPENAI_RATES["image_out"]) / 1_000_000
    return base64.b64decode(data["data"][0]["b64_json"]), f"image/{fmt}", est, str(usage.get("total_tokens", ""))


def list_gemini_models() -> None:
    key = need("GEMINI_API_KEY")
    resp = requests.get("https://generativelanguage.googleapis.com/v1beta/models", headers={"x-goog-api-key": key},
                        params={"pageSize": 1000}, timeout=60)
    if not resp.ok:
        fail(resp, "Gemini")
    for m in resp.json().get("models", []):
        if "image" in m["name"]:
            print(m["name"].removeprefix("models/"), "-", m.get("displayName", ""))


# ---------------------------------------------------------------- main

def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("prompt", nargs="?")
    parser.add_argument("-o", "--output", default="out.png")
    parser.add_argument("-m", "--model", default="flux-1-schnell")
    parser.add_argument("--ref", action="append", default=[], help="reference image (repeatable): FLUX.2 up to 4, Gemini up to 14, OpenAI up to 16")
    parser.add_argument("--aspect", default="1:1", help="Gemini/OpenAI aspect ratio, e.g. 1:1, 3:4, 16:9")
    parser.add_argument("--resolution", choices=["1K", "2K", "4K"], help="Gemini 3 image size")
    parser.add_argument("--size", help="OpenAI explicit size, e.g. 1024x1536 (overrides --aspect)")
    parser.add_argument("--quality", default="medium", choices=["low", "medium", "high", "auto"], help="OpenAI quality")
    parser.add_argument("--format", default="png", choices=["png", "jpeg", "webp"], help="OpenAI output format")
    parser.add_argument("--transparent", action="store_true", help="OpenAI: transparent background (PNG)")
    parser.add_argument("--steps", type=int, help="Cloudflare: schnell 1-8 (default 4); FLUX.2 model default if omitted")
    parser.add_argument("--width", type=int, default=1024, help="Cloudflare FLUX.2 only")
    parser.add_argument("--height", type=int, default=1024, help="Cloudflare FLUX.2 only")
    parser.add_argument("--seed", type=int, help="Cloudflare FLUX.2 only")
    parser.add_argument("--force", action="store_true", help="ignore the daily budget guard")
    parser.add_argument("--list-gemini-models", action="store_true", help="print the image models your Gemini key can use")
    args = parser.parse_args()

    load_env()
    if args.list_gemini_models:
        list_gemini_models()
        return 0
    if not args.prompt:
        parser.error("prompt is required")
    for ref in args.ref:
        if not Path(ref).is_file():
            sys.exit(f"Reference image not found: {ref}")

    provider = provider_for(args.model)
    log = usage_path()
    if provider != "cloudflare" and os.environ.get("IMAGE_ALLOW_PAID") != "1":
        sys.exit(f"{args.model} is a paid model. Paid generation is off: set IMAGE_ALLOW_PAID=1 in app/.env to enable it. "
                 "Free option: Cloudflare (flux-1-schnell, flux-2-dev, flux-2-klein-*).")
    if provider != "cloudflare" and not args.force:
        budget = float(os.environ.get("IMAGE_DAILY_BUDGET_USD", "5"))
        spent = spent_today(log)
        if spent >= budget:
            sys.exit(f"Daily image budget reached: ~${spent:.2f} of ${budget:.2f} (see {log}). Use --force or raise IMAGE_DAILY_BUDGET_USD.")

    run = {"cloudflare": run_cloudflare, "gemini": run_gemini, "openai": run_openai}[provider]
    image, mime, est, tokens = run(args)

    out = Path(args.output)
    ext = mimetypes.guess_extension(mime) or out.suffix
    ext = ".jpg" if ext in (".jpe", ".jpeg") else ext
    if out.suffix.lower() != ext and not (out.suffix.lower() in (".jpg", ".jpeg") and ext == ".jpg"):
        out = out.with_suffix(ext)  # keep the real format; never write PNG bytes into a .jpg
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(image)

    size = args.resolution or args.size or (args.aspect if provider != "cloudflare" else f"{args.width}x{args.height}")
    log_usage(log, {"time": dt.datetime.now().isoformat(timespec="seconds"), "provider": provider, "model": args.model,
                    "size": size, "refs": len(args.ref), "est_usd": f"{est:.4f}", "tokens": tokens,
                    "output": str(out), "prompt": args.prompt[:200]})
    cost = f", ~${est:.3f}" if est else ""
    print(f"Saved {out} ({out.stat().st_size // 1024} KB, {provider}:{args.model}{cost})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
