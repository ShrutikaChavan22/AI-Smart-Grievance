import re

CATEGORIES = {
    "Water": [
        "water leakage", "water leak", "pipe leak", "leaking pipe",
        "water supply", "drinking water", "no water",
        "water shortage", "water contamination", "dirty drinking water",
        "tap water", "pipeline", "water", "leakage", "tap"
    ],
    "Electricity": [
        "streetlight", "street light", "street lights",
        "public light", "public lighting", "lamp post", "lamp",
        "light is not working", "light not working", "no light",
        "electricity", "power cut", "power supply", "power outage",
        "electric pole", "electric wire", "electricwire",
        "live wire", "exposed wire", "exposed electric wire",
        "exposed live wire", "hanging electric wire",
        "electric wire hanging", "electrical wire",
        "electric shock", "transformer"
    ],
    "Roads": [
        "damaged road", "broken road", "road damage",
        "pothole", "potholes", "road repair", "road",
        "footpath", "pavement", "traffic"
    ],
    "Sanitation": [
        "garbage", "rubbish", "trash", "waste collection",
        "waste", "dustbin", "cleanliness", "sanitation",
        "drainage", "blocked drain", "drain blockage",
        "drain", "sewage", "sewer", "sewer overflow",
        "dirty water in drain", "drain water", "overflowing drain"
    ],
    "Public Infrastructure": [
        "public building", "public park", "publicpark",
        "public garden", "park bench", "broken bench", "bench",
        "public toilet", "broken bridge", "bus stop",
        "damaged infrastructure", "public facility",
        "broken public facility", "community hall"
    ]
}


def normalize_text(text):
    """Convert text to lowercase and remove extra characters."""
    text = str(text or "").lower()
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def classify_complaint(title, description):
    """
    Classify a grievance using keyword rules.
    Confidence is a heuristic score, not a calibrated probability.
    """

    title_text = normalize_text(title)
    description_text = normalize_text(description)
    text = f"{title_text} {description_text}".strip()

    if not text:
        return {"category": "Other", "confidence": 0.0}

    # Phrases that indicate the issue is absent or already resolved.
    resolved_patterns = [
        r"\bno water leakage\b",
        r"\bno water leak\b",
        r"\bno leakage\b",
        r"\bno leak\b",
        r"\bthere is no .{0,30}\b(?:leakage|leak)\b",
        r"\b(?:streetlight|street light|public light)\s+is\s+working(?:\s+properly|\s+fine)?\b",
        r"\b(?:streetlight|street light|public light)\s+works?\s+(?:fine|properly|normally)\b",
        r"\bworking properly\b",
        r"\bworking fine\b",
        r"\bworking normally\b",
        r"\bfunctioning properly\b",
        r"\bwas repaired\b",
        r"\bhas been repaired\b",
        r"\bwas fixed\b",
        r"\bhas been fixed\b",
        r"\bwas removed\b",
        r"\bhas been removed\b",
        r"\bproblem is resolved\b",
        r"\bissue is resolved\b",
        r"\barea is clean\b",
        r"\bno fire\b",
        r"\bno immediate danger\b",
        r"\bno danger\b",
        r"\bnot dangerous\b",
        r"\bno problem\b",
        r"\bno issue\b",
        r"\bnot broken\b"
    ]

    # Remove resolved/negated phrases before checking for active faults.
    active_text = text
    found_resolved_phrase = False

    for pattern in resolved_patterns:
        active_text, count = re.subn(pattern, " ", active_text)
        if count:
            found_resolved_phrase = True

    active_text = re.sub(r"\s+", " ", active_text).strip()
        # Treat clearly resolved complaints as non-active issues.
    resolved_issue_patterns = [
        r"\bgarbage was removed\b",
        r"\bgarbage has been removed\b",
        r"\bwaste was collected\b",
        r"\btrash was removed\b",
        r"\brubbish was removed\b",
        r"\bdrain was cleaned\b",
        r"\bissue has been fixed\b",
        r"\bproblem has been fixed\b",
        r"\barea is clean\b",
        r"\bgarbage was collected\b"
    ]

    if any(
        re.search(pattern, text)
        for pattern in resolved_issue_patterns
    ):
        return {"category": "Other", "confidence": 0.85}
    # If the complaint only describes a resolved or absent problem,
    # do not classify it as an active fault.
    active_fault_patterns = [
        r"\bleaking\b",
        r"\bleakage\b",
        r"\bleak\b",
        r"\bdamaged\b",
        r"\bbroken\b",
        r"\bblocked\b",
        r"\bnot working\b",
        r"\bdoes not work\b",
        r"\bdoesn't work\b",
        r"\boverflowing\b",
        r"\bpotholes?\b",
        r"\bgarbage\b",
        r"\bpower cut\b",
        r"\bno water supply\b",
        r"\bwater shortage\b",
        r"\bunsafe\b",
        r"\bexposed wire\b",
        r"\blive wire\b",
        r"\belectric shock\b",
        r"\baccident risk\b",
        r"\bcausing accidents\b"
    ]

    has_active_fault = any(
        re.search(pattern, active_text)
        for pattern in active_fault_patterns
    )

    if found_resolved_phrase and not has_active_fault:
        return {"category": "Other", "confidence": 0.85}

    # Score categories using the original complaint.
    scores = {category: 0 for category in CATEGORIES}

    for category, keywords in CATEGORIES.items():
        for keyword in keywords:
            pattern = r"\b" + re.escape(keyword) + r"\b"

            title_matches = len(re.findall(pattern, title_text))
            description_matches = len(
                re.findall(pattern, description_text)
            )

            scores[category] += (
                title_matches * 2
            ) + description_matches

    # Give extra weight to clear issue descriptions.
    if any(term in text for term in [
        "blocked drain", "drain blockage", "drainage",
        "sewage", "sewer overflow", "drain water",
        "overflowing drain"
    ]):
        scores["Sanitation"] += 3

    if any(term in text for term in [
        "streetlight", "street light", "public light",
        "public lighting", "lamp post", "power cut",
        "power outage", "live wire", "exposed wire",
        "electric shock", "electric wire hanging"
    ]):
        scores["Electricity"] += 3

    if any(term in text for term in [
        "garbage", "rubbish", "trash", "waste collection",
        "dustbin", "garbage collection"
    ]):
        scores["Sanitation"] += 2

    # No matching category.
    best_score = max(scores.values())

    if best_score == 0:
        return {"category": "Other", "confidence": 0.0}

    # Sort categories by score.
    ranked = sorted(
        scores.items(),
        key=lambda item: item[1],
        reverse=True
    )

    best_category, best_score = ranked[0]
    second_score = ranked[1][1]

    total_score = sum(scores.values())
    confidence = best_score / total_score if total_score else 0.0

    if second_score == best_score:
        confidence *= 0.75

    return {
        "category": best_category,
        "confidence": round(confidence, 2)
    }


if __name__ == "__main__":
    examples = [
        ("Water leakage", "A pipe is leaking near my house."),
        ("Exposed live wire", "A live electric wire is hanging near a school."),
        ("Streetlight working", "The streetlight is working properly."),
        ("No water leakage", "There is no water leakage in our area."),
        ("Resolved garbage", "The garbage was removed and the area is clean."),
        ("Blocked drain", "Garbage is blocking the drain."),
        ("Road damage", "A deep pothole is causing accidents."),
        ("Water shortage", "There is no water supply for three days."),
        ("General complaint", "Please solve the problem in my area.")
    ]

    for title, description in examples:
        print(
            f"{title}: "
            f"{classify_complaint(title, description)}"
        )