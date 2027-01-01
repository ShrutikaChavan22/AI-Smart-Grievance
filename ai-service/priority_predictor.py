
import re


def predict_priority(title, description):
    """
    Predict grievance priority using rule-based keywords.
    This is a heuristic, not a trained machine learning model.
    """

    text = f"{title or ''} {description or ''}".lower()
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()

    # Handle resolved or explicitly absent problems first.
    resolved_patterns = [
        r"\bwas repaired\b",
        r"\bhas been repaired\b",
        r"\bwas fixed\b",
        r"\bhas been fixed\b",
        r"\bwas removed\b",
        r"\bhas been removed\b",
        r"\bproblem is resolved\b",
        r"\bissue is resolved\b",
        r"\barea is clean\b",
        r"\bworking properly\b",
        r"\bworking fine\b",
        r"\bworking normally\b",
        r"\bfunctioning properly\b",
        r"\bno water leakage\b",
        r"\bno leakage\b",
        r"\bnot leaking\b",
        r"\bno fire\b",
        r"\bno immediate danger\b",
        r"\bno danger\b",
        r"\bnot dangerous\b",
        r"\bno problem\b",
        r"\bno issue\b",
        r"\bnot broken\b",
    ]

    if any(re.search(pattern, text) for pattern in resolved_patterns):
        return {
            "priority": "Low",
            "priority_confidence": 0.80
        }

    # Immediate safety hazards.
    high_priority_phrases = [
        "life threatening",
        "life at risk",
        "danger to life",
        "electric wire exposed",
        "exposed electric wire",
        "live wire",
        "electric shock",
        "fire",
        "building collapse",
        "bridge collapse",
        "road accident",
        "accident risk",
        "causing accidents",
        "causing an accident",
        "deep pothole",
        "dangerous pothole",
        "severe flooding",
        "major water leakage",
        "burst water pipeline",
        "emergency",
        "urgent",
        "immediate danger",
        "live electric wire",
        "electric wire hanging",
        "hanging electric wire",
        "live electrical wire",
        "exposed live wire",
        "no water supply for three days",
        "no water for three days",
        "no water supply for several days",
        "no water for several days"
    ]

    medium_priority_phrases = [
        "not working",
        "broken",
        "damaged",
        "leaking",
        "leakage",
        "blocked",
        "overflowing",
        "no water",
        "power cut",
        "streetlight",
        "street light",
        "pothole",
        "garbage",
        "drainage",
        "sewage",
        "repair",
        "unsafe",
        "pathole",
        "patholes",
        "several days"
    ]

    if any(phrase in text for phrase in high_priority_phrases):
        return {
            "priority": "High",
            "priority_confidence": 0.80
        }

    if any(phrase in text for phrase in medium_priority_phrases):
        return {
            "priority": "Medium",
            "priority_confidence": 0.65
        }

    return {
        "priority": "Low",
        "priority_confidence": 0.60
    }
