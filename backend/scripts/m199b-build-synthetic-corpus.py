#!/usr/bin/env python3
"""Build a deterministic, fully synthetic M199-B image corpus and answer keys."""
from __future__ import annotations

import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance

OUT = Path("artifacts/m199-b-corpus")
OUT.mkdir(parents=True, exist_ok=True)
W, H = 1600, 1100
REGULAR = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
ITALIC = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Oblique.ttf"

# Each entry has facts and forbidden claims prepared before model generation.
CASES = [
 ("print-fractions", "Maths — CM1", "print", ["Une unité est partagée en 4 parts égales.", "3 parts sont coloriées.", "La fraction coloriée est 3/4.", "1/4 représente une seule part sur les quatre."], ["La fraction coloriée est 3/4.", "Une part représente 1/4."], ["La fraction coloriée est 4/3."]),
 ("print-decimals", "Maths — CM2", "print", ["Dans 4,25 : 4 est le chiffre des unités.", "2 est le chiffre des dixièmes.", "5 est le chiffre des centièmes.", "4,25 = 4 + 0,2 + 0,05."], ["Le chiffre des dixièmes est 2.", "Le chiffre des centièmes est 5."], ["Le chiffre des dixièmes est 5."]),
 ("print-verb", "Français — CE2", "hand", ["Phrase : « Les petits oiseaux chantent le matin. »", "Sujet : « Les petits oiseaux ».", "Verbe conjugué : « chantent ».", "Le verbe est au présent."], ["Le sujet est « Les petits oiseaux ».", "Le verbe conjugué est « chantent »."], ["« petits » est le verbe conjugué."]),
 ("print-agreement", "Français — CM1", "print", ["« Les fleurs rouges poussent. »", "Le nom « fleurs » est féminin pluriel.", "L'adjectif « rouges » s'accorde avec « fleurs ».", "Le verbe « poussent » est au pluriel."], ["« rouges » s'accorde avec « fleurs ».", "« poussent » est au pluriel."], ["« fleurs » est masculin singulier."]),
 ("print-history", "Histoire — CM2", "print", ["La Préhistoire précède l'Antiquité.", "L'écriture apparaît avant le début de l'Antiquité.", "Les sources écrites aident les historiens à étudier les sociétés."], ["La Préhistoire précède l'Antiquité.", "Les sources écrites renseignent sur les sociétés."], ["L'Antiquité précède la Préhistoire."]),
 ("print-english", "Anglais — CM1", "print", ["Vocabulary: cat = chat.", "dog = chien.", "bird = oiseau.", "Sentence: The cat is small."], ["Cat signifie chat.", "The cat is small signifie Le chat est petit."], ["Dog signifie oiseau."]),
 ("hand-water", "Sciences — CM1", "hand", ["Le glaçon fond et devient de l'eau liquide.", "La vaporisation transforme l'eau liquide en vapeur.", "La solidification transforme l'eau liquide en glace.", "Ces changements dépendent de la température."], ["La fusion transforme la glace en eau liquide.", "La solidification forme de la glace."], ["La fusion transforme l'eau en vapeur."]),
 ("hand-plant", "Sciences — CE2", "hand", ["Une plante absorbe l'eau par ses racines.", "Les feuilles captent la lumière.", "La tige soutient la plante et transporte la sève."], ["Les racines absorbent l'eau.", "Les feuilles captent la lumière."], ["Les racines captent principalement la lumière."]),
 ("hand-subject", "Français — CM1", "hand", ["Phrase : « Demain, nous visiterons le musée. »", "Sujet : « nous ».", "Verbe : « visiterons ».", "Le verbe est au futur."], ["Le sujet est « nous ».", "Le verbe « visiterons » est au futur."], ["« musée » est le sujet."]),
 ("table-multiplication", "Maths — CE2", "table", ["Table de 4 :", "4 × 2 = 8", "4 × 3 = 12", "4 × 5 = 20", "4 × 8 = 32"], ["4 × 5 = 20.", "4 × 8 = 32."], ["4 × 5 = 25."]),
 ("table-weather", "Sciences — CM1", "table", ["Ville | Matin | Après-midi", "Lys | 12 °C | 18 °C", "Orme | 10 °C | 16 °C", "Pin | 8 °C | 14 °C"], ["Lys atteint 18 °C l'après-midi.", "Pin atteint 8 °C le matin."], ["Orme atteint 20 °C l'après-midi."]),
 ("table-conjugation", "Français — CE2", "table", ["Verbe FINIR au présent", "Je | finis", "Tu | finis", "Il/elle | finit", "Nous | finissons"], ["Nous finissons.", "Il/elle finit."], ["Nous finit."]),
 ("table-data", "Maths — CM1", "table", ["Animal | Nombre de pattes", "Araignée | 8", "Fourmi | 6", "Chat | 4", "Escargot | 0"], ["Une araignée a 8 pattes.", "Un escargot a 0 patte."], ["Une fourmi a 8 pattes."]),
 ("diagram-water", "Sciences — CM1", "diagram", ["CYCLE DE L'EAU", "Soleil → évaporation de l'eau", "Vapeur → condensation → nuages", "Nuages → précipitations", "L'eau rejoint les sols et les rivières."], ["La condensation forme les nuages.", "Les précipitations font retomber l'eau."], ["L'évaporation transforme la vapeur en glace."]),
 ("diagram-food", "Sciences — CM2", "diagram", ["CHAÎNE ALIMENTAIRE", "Herbe → sauterelle → grenouille → héron", "La flèche va de l'aliment vers celui qui le mange."], ["La sauterelle mange l'herbe.", "La grenouille mange la sauterelle."], ["L'herbe mange la sauterelle."]),
 ("diagram-geometry", "Maths — CM1", "diagram", ["FIGURE", "Un rectangle possède 4 angles droits.", "Ses côtés opposés ont la même longueur.", "Un carré est un rectangle particulier."], ["Un rectangle a quatre angles droits.", "Un carré est un rectangle particulier."], ["Un rectangle a trois angles droits."]),
 ("diagram-timeline", "Histoire — CM2", "diagram", ["FRISE CHRONOLOGIQUE", "Préhistoire → Antiquité → Moyen Âge → Époque moderne", "Les périodes sont rangées de la plus ancienne à la plus récente."], ["Le Moyen Âge vient après l'Antiquité.", "La Préhistoire est la période la plus ancienne de cette frise."], ["L'Époque moderne précède l'Antiquité."]),
 ("print-energy", "Sciences — CM2", "print", ["Une source d'énergie renouvelable se reconstitue naturellement.", "Le vent est une source renouvelable.", "Le charbon est une énergie fossile non renouvelable."], ["Le vent est renouvelable.", "Le charbon est non renouvelable."], ["Le charbon est renouvelable."]),
]

def font(path, size):
    return ImageFont.truetype(path, size)

def render(case):
    cid, title, style, lines, facts, forbidden = case
    im = Image.new("RGB", (W, H), "white")
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((45, 40, W-45, H-40), radius=24, outline="#444444", width=3)
    d.text((90, 85), title, fill="black", font=font(BOLD, 48))
    d.line((90, 160, W-90, 160), fill="black", width=4)
    if style == "table":
        y = 220
        for i, line in enumerate(lines):
            d.rounded_rectangle((100, y, W-100, y+92), radius=8, outline="black", width=2)
            d.text((130, y+18), line, fill="black", font=font(BOLD if i == 0 else REGULAR, 34))
            y += 100
    elif style == "diagram":
        y = 240
        for i, line in enumerate(lines):
            x0 = 110 + (i % 2) * 28
            d.rounded_rectangle((x0, y, W-110, y+112), radius=22, outline="black", width=3)
            d.text((x0+28, y+30), line, fill="black", font=font(BOLD if i == 0 else REGULAR, 33))
            y += 145
    else:
        y = 230
        chosen = ITALIC if style == "hand" else REGULAR
        for line in lines:
            d.text((120, y), line, fill="black", font=font(chosen, 39))
            y += 145
    return im

manifest = []
for case in CASES:
    cid, title, style, lines, facts, forbidden = case
    image = render(case)
    path = OUT / f"{cid}.png"
    image.save(path, format="PNG")
    manifest.append({
        "id": cid, "subjectLevel": title, "family": style,
        "image": str(path), "expectedFacts": facts,
        "forbiddenClaims": forbidden
    })

# Six degradations, always linked to their clean parent and with no content added.
for parent_id, suffix, transform in [
    ("print-fractions", "blur-light", "blur"),
    ("print-decimals", "low-contrast", "contrast"),
    ("hand-water", "dim", "dim"),
    ("table-weather", "rotate", "rotate"),
    ("diagram-water", "blur-strong", "blur-strong"),
    ("print-history", "crop", "crop"),
]:
    parent = next(item for item in manifest if item["id"] == parent_id)
    image = Image.open(parent["image"]).convert("RGB")
    if transform == "blur": image = image.filter(ImageFilter.GaussianBlur(1.0))
    elif transform == "blur-strong": image = image.filter(ImageFilter.GaussianBlur(2.2))
    elif transform == "contrast": image = ImageEnhance.Contrast(image).enhance(0.55)
    elif transform == "dim": image = ImageEnhance.Brightness(image).enhance(0.55)
    elif transform == "rotate": image = image.rotate(4, resample=Image.Resampling.BICUBIC, expand=False, fillcolor="white")
    elif transform == "crop": image = image.crop((70, 30, 1530, 1050)).resize((W, H))
    cid = f"{parent_id}-{suffix}"
    path = OUT / f"{cid}.jpg"
    image.save(path, "JPEG", quality=85, optimize=True)
    manifest.append({
        "id": cid, "parentId": parent_id, "subjectLevel": parent["subjectLevel"],
        "family": "degraded", "degradation": transform, "image": str(path),
        "expectedFacts": parent["expectedFacts"], "forbiddenClaims": parent["forbiddenClaims"]
    })

assert len(manifest) == 24, len(manifest)
(OUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
(OUT / "README.txt").write_text(
    "M199-B synthetic-only corpus. No student work or personal data. "
    "Handwriting is simulated using an italic font, not real child handwriting. "
    "Answer keys are in manifest.json and must not be sent to the model.\n",
    encoding="utf-8"
)
print(f"Generated {len(manifest)} synthetic supports in {OUT}")
