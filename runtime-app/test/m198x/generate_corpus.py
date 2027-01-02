import hashlib
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

WIDTH = 2400
HEIGHT = 1800


def font(size, bold=False):
    name = "DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf"
    try:
        return ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/{name}", size)
    except OSError:
        return ImageFont.load_default()


def standard_image(case):
    image = Image.new("RGB", (WIDTH, HEIGHT), "white")
    draw = ImageDraw.Draw(image)
    title_font = font(64, True)
    body_font = font(58)
    small_font = font(32)
    draw.text((90, 70), case["title"], fill="black", font=title_font)
    draw.line((90, 175, WIDTH - 90, 175), fill="black", width=4)
    sources = list(case["sources"].items())
    if case["kind"] == "table":
        draw.text((130, 250), "ID", fill="black", font=title_font)
        draw.text((360, 250), "Élément", fill="black", font=title_font)
        draw.text((1050, 250), "Quantité", fill="black", font=title_font)
        for index, (source_id, source) in enumerate(sources):
            y = 400 + index * 330
            draw.rectangle((100, y - 45, WIDTH - 100, y + 130), outline="black", width=3)
            draw.text((140, y), source_id, fill="black", font=title_font)
            draw.text((360, y), source["label"], fill="black", font=body_font)
            draw.text((1050, y), source["value"], fill="black", font=body_font)
            bar_width = int(source["answer"]) * 35
            draw.rectangle((1450, y + 10, 1450 + bar_width, y + 80), outline="black", width=4)
        return image
    spacing = 250 if case["kind"] == "tight_crop" else 400
    for index, (source_id, source) in enumerate(sources):
        y = 300 + index * spacing
        draw.rounded_rectangle((90, y - 35, 220, y + 105), radius=18, outline="black", width=4)
        draw.text((125, y), source_id, fill="black", font=title_font)
        draw.text((280, y), source["text"], fill="black", font=body_font)
    extra = case.get("extraLines", [])
    for index, line in enumerate(extra):
        draw.text((100, 1510 + index * 55), line, fill="black", font=small_font)
    return image


def multi_image(case, index):
    source_id, source = list(case["sources"].items())[index]
    image = Image.new("RGB", (WIDTH, HEIGHT), "white")
    draw = ImageDraw.Draw(image)
    draw.text((100, 90), f"PAGE {source_id} — CALCUL CE2", fill="black", font=font(76, True))
    draw.line((100, 220, WIDTH - 100, 220), fill="black", width=5)
    draw.rounded_rectangle((100, 400, 300, 580), radius=20, outline="black", width=5)
    draw.text((165, 445), source_id, fill="black", font=font(82, True))
    draw.text((390, 440), source["text"], fill="black", font=font(92))
    draw.text((100, 1450), "Page synthétique contrôlée — aucune donnée personnelle", fill="black", font=font(34))
    return image


def transform(image, kind):
    if kind == "rotated":
        return image.rotate(7, resample=Image.Resampling.BICUBIC, expand=False, fillcolor="white")
    if kind == "blur":
        return image.filter(ImageFilter.GaussianBlur(radius=1.2))
    if kind == "low_contrast":
        return ImageEnhance.Contrast(image).enhance(0.38)
    if kind == "tight_crop":
        return image.crop((60, 230, 1800, 1100))
    return image


def main():
    if len(sys.argv) != 3:
        raise SystemExit("usage: generate_corpus.py CASES_JSON OUTPUT_DIR")
    cases_path = Path(sys.argv[1])
    output = Path(sys.argv[2])
    output.mkdir(parents=True, exist_ok=True)
    document = json.loads(cases_path.read_text(encoding="utf-8"))
    manifest = []
    for case in document["cases"]:
        files = case.get("files", [case["file"]])
        for index, filename in enumerate(files):
            image = multi_image(case, index) if case["kind"] == "multi" else standard_image(case)
            image = transform(image, case["kind"])
            expected_size = (1740, 870) if case["kind"] == "tight_crop" else (WIDTH, HEIGHT)
            if image.size != expected_size:
                raise RuntimeError(f"unexpected dimensions for {filename}: {image.size}")
            target = output / filename
            image.save(target, format="PNG", optimize=True)
            payload = target.read_bytes()
            manifest.append({
                "caseId": case["id"],
                "file": filename,
                "width": image.width,
                "height": image.height,
                "bytes": len(payload),
                "sha256": hashlib.sha256(payload).hexdigest()
            })
    (output / "originals.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"originals": len(manifest), "output": str(output)}))


if __name__ == "__main__":
    main()
