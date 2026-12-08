"""
VerbaHuman Python NLP Humanizer CLI / Module
Supports NLTK WordNet synonym perturbation when installed, with a zero-dependency pure-Python fallback.
"""

from __future__ import annotations

import argparse
import json
import random
import re
import sys
from typing import Dict, List, Tuple

SYNONYM_MAP: Dict[str, List[str]] = {
    "utilize": ["use", "rely on"],
    "demonstrate": ["show", "make clear"],
    "demonstrates": ["shows", "points out"],
    "indicate": ["point to", "show"],
    "indicates": ["points to", "hints at"],
    "require": ["need", "take"],
    "requires": ["needs", "calls for"],
    "provide": ["give", "offer"],
    "provides": ["gives", "offers"],
    "ensure": ["make sure", "check that"],
    "ensures": ["makes sure", "keeps"],
    "numerous": ["many", "plenty of"],
    "various": ["different", "all sorts of"],
    "several": ["a few", "a handful of"],
    "significant": ["big", "major"],
    "essential": ["key", "needed"],
    "crucial": ["important", "big"],
    "primarily": ["mostly", "mainly"],
    "typically": ["usually", "normally"],
    "currently": ["right now", "these days"],
    "previously": ["earlier", "before"],
    "approximately": ["about", "roughly"],
    "moreover": ["also", "on top of that"],
    "furthermore": ["plus", "besides"],
    "therefore": ["so", "because of that"],
    "however": ["still", "though"],
    "expertise": ["hands-on experience", "real skill"],
    "domains": ["fields", "areas"],
}

PHRASE_REPLACEMENTS: List[Tuple[re.Pattern[str], str]] = [
    (re.compile(r"\b[A-Za-z0-9][A-Za-z0-9_.-]{3,}\s*(?:\(\d+\))?\.(?:pdf|docx?|txt)\b\s*", re.I), ""),
    (re.compile(r"\bin today['’]s fast-paced (?:world|landscape|environment),?\s*", re.I), ""),
    (re.compile(r"\bit(?:\s+is|'s) (?:important|crucial|worth|essential) (?:to note|noting) that\s+", re.I), ""),
    (re.compile(r"\bMy technical skills include\b", re.I), "In my regular work, I lean mostly on"),
    (re.compile(r"\bI(?:'m| am) detail-oriented,\s*analytical\.\s*", re.I), "Because I like digging into messy data, small mistakes rarely slip past me. "),
    (re.compile(r"\bComfortable working with structured guidelines and quality standards\b", re.I), "Clear rubrics and QA checks are already part of my routine"),
    (re.compile(r"\bI(?:'m| am) particularly interested in\b", re.I), "Lately, I have been spending more time on"),
    (re.compile(r"\band I(?:'m| am) looking to continue building my expertise in these areas\b", re.I), "and I want to keep growing there"),
    (re.compile(r"\binformation verification\b", re.I), "fact-checking"),
    (re.compile(r"\bweb research\b", re.I), "online research"),
    (re.compile(r"\bin order to\b", re.I), "to"),
    (re.compile(r"\bdue to the fact that\b", re.I), "because"),
]

CONTRACTIONS: List[Tuple[re.Pattern[str], str]] = [
    (re.compile(r"\bdo not\b", re.I), "don't"),
    (re.compile(r"\bdoes not\b", re.I), "doesn't"),
    (re.compile(r"\bcannot\b", re.I), "can't"),
    (re.compile(r"\bis not\b", re.I), "isn't"),
    (re.compile(r"\bare not\b", re.I), "aren't"),
    (re.compile(r"\bit is\b", re.I), "it's"),
    (re.compile(r"\bwe are\b", re.I), "we're"),
    (re.compile(r"\bthat is\b", re.I), "that's"),
]


def _wordnet_synonym(word: str) -> str | None:
    try:
        from nltk.corpus import wordnet  # type: ignore
        synsets = wordnet.synsets(word)
        for syn in synsets[:2]:
            for lemma in syn.lemmas():
                name = lemma.name().replace("_", " ")
                if name.lower() != word.lower() and " " not in name and name.isalpha():
                    return name
    except Exception:
        return None
    return None


def humanize_python(text: str, tone: str = "natural", seed: int = 0) -> str:
    rng = random.Random(seed)
    out = text.strip()
    out = re.sub(r"[\u200B-\u200D\uFEFF\u00AD]", "", out)
    out = out.replace("—", ", ").replace("–", ", ")
    out = re.sub(r";\s*([a-z])", lambda m: f". Instead, {m.group(1).lower()}", out)

    for pattern, repl in PHRASE_REPLACEMENTS:
        out = pattern.sub(repl, out)

    def swap_word(match: re.Match[str]) -> str:
        raw = match.group(0)
        low = raw.lower()
        choices = SYNONYM_MAP.get(low)
        if not choices:
            wn = _wordnet_synonym(low) if len(low) >= 7 else None
            if not wn:
                return raw
            chosen = wn
        else:
            chosen = rng.choice(choices)
        if raw[0].isupper():
            return chosen[0].upper() + chosen[1:]
        return chosen

    out = re.sub(r"\b[A-Za-z]{4,}\b", swap_word, out)

    if tone not in ("diplomatic", "academic-authentic"):
        for pattern, repl in CONTRACTIONS:
            out = pattern.sub(repl, out)

    out = re.sub(r"[ \t]{2,}", " ", out)
    out = re.sub(r"\s+([,.;!?])", r"\1", out)
    out = re.sub(r"(^|[.!?]\s+)([a-z])", lambda m: m.group(1) + m.group(2).upper(), out)
    return out.strip()


def main() -> int:
    parser = argparse.ArgumentParser(description="VerbaHuman Python NLP Humanizer")
    parser.add_argument("--text", type=str, default="", help="Input text to humanize")
    parser.add_argument("--tone", type=str, default="natural", help="Tone profile")
    parser.add_argument("--json", action="store_true", help="Output JSON payload")
    args = parser.parse_args()

    raw = args.text or sys.stdin.read()
    humanized = humanize_python(raw, tone=args.tone)
    if args.json:
        print(json.dumps({"humanizedText": humanized, "engine": "python-nlp"}))
    else:
        print(humanized)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
