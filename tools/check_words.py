"""Quality check for word data.

1. Every word in example sentences must be in the GEPT elementary list
   (inflected forms allowed). Proper nouns are reported separately.
2. Each word's 3 sentences must use 3 different grammar tags.
3. Derive KK phonetics from IPA (US) and print both for review.

Usage: python tools/check_words.py data/gept_elementary_official.json data/sample50.json
"""
import json, re, sys

IRREGULAR = {
    "ate": "eat", "eaten": "eat", "went": "go", "gone": "go", "goes": "go",
    "gave": "give", "given": "give", "lost": "lose", "taught": "teach",
    "forgot": "forget", "forgotten": "forget", "wrote": "write", "written": "write",
    "left": "leave", "bought": "buy", "took": "take", "taken": "take",
    "caught": "catch", "ran": "run", "told": "tell", "got": "get", "had": "have",
    "has": "have", "did": "do", "does": "do", "was": "be", "were": "be", "is": "be",
    "are": "be", "am": "be", "been": "be", "broken": "break", "said": "say",
    "made": "make", "knives": "knife", "teeth": "tooth", "children": "child",
    "better": "good", "best": "good", "cried": "cry", "him": "he", "her": "she",
    "his": "he", "them": "they", "us": "we", "me": "i", "my": "i", "our": "we",
    "your": "you", "their": "they", "its": "it", "an": "a",
}
CONTRACTIONS = {"n't": "not", "'m": "am", "'s": "is", "'ll": "will", "'re": "are",
                "'ve": "have", "'d": "would"}
SPECIAL_NEG = {"can't": ["can", "not"], "won't": ["will", "not"], "shouldn't": ["should", "not"],
               "don't": ["do", "not"], "didn't": ["do", "not"], "isn't": ["is", "not"],
               "doesn't": ["do", "not"], "aren't": ["are", "not"], "wasn't": ["was", "not"]}


def load_vocab(path):
    data = json.load(open(path, encoding="utf-8"))
    vocab = set()
    for e in data:
        for w in re.split(r"[\s/]+", e["word"].lower()):
            vocab.add(w.strip("()"))
        for alias in re.findall(r"[A-Za-z][A-Za-z.\-']+", e.get("note", "")):
            vocab.add(alias.lower().strip("."))
    return vocab


def candidates(w):
    yield w
    if w in IRREGULAR:
        yield IRREGULAR[w]
    for suf, rep in [("ies", "y"), ("ied", "y"), ("ier", "y"), ("iest", "y"),
                     ("es", ""), ("s", ""), ("ed", ""), ("ed", "e"), ("d", ""),
                     ("ing", ""), ("ing", "e"), ("er", ""), ("est", ""), ("r", ""),
                     ("st", ""), ("ly", ""), ("'s", ""), ("s'", "")]:
        if w.endswith(suf) and len(w) > len(suf) + 1:
            stem = w[: -len(suf)] + rep
            yield stem
            if len(stem) > 2 and stem[-1] == stem[-2]:  # running -> run
                yield stem[:-1]


def tokens(sentence):
    out = []
    for raw in re.findall(r"[A-Za-z][A-Za-z.'\-]*", sentence):
        raw = raw.rstrip(".")
        if raw.lower() in ("p.m", "a.m"):
            out.append((raw, raw.lower() + "."))
            continue
        low = raw.lower()
        if low in SPECIAL_NEG:
            out += [(raw, p) for p in SPECIAL_NEG[low]]
            continue
        m = re.match(r"(.+?)('m|'s|'ll|'re|'ve|'d)$", low)
        if m:
            out += [(raw, m.group(1)), (raw, CONTRACTIONS[m.group(2)])]
        else:
            out.append((raw, low))
    return out


def ipa_to_kk(ipa):
    s = ipa
    # word-final unstressed bare i (happy, rainy) -> ɪ  (not iː)
    s = re.sub(r"i(?![ːə])(?=$|\s)", "ɪ", s)
    s = s.replace("eɪ", "Ⓔ").replace("oʊ", "Ⓞ")
    s = s.replace("e", "ɛ").replace("Ⓔ", "e").replace("Ⓞ", "o")
    s = s.replace("ː", "").replace("ɡ", "g").replace(".", "")
    s = s.replace("ˈ", "ˋ").replace("ˌ", "ˏ")
    return s


def main(list_path, data_path):
    sys.stdout.reconfigure(encoding="utf-8")
    vocab = load_vocab(list_path)
    data = json.load(open(data_path, encoding="utf-8"))
    problems = 0
    names = set()
    for e in data["words"]:
        tags = [s["g"] for s in e["sentences"]]
        if len(set(tags)) < 3:
            print(f"[文法重複] {e['word']}: {tags}")
            problems += 1
        for s in e["sentences"]:
            first = True
            for raw, w in tokens(s["en"]):
                if not any(c in vocab for c in candidates(w)):
                    if raw[0].isupper():
                        names.add(raw)  # proper noun (Amy, Taipei, Japan, Ms. Lin)
                    else:
                        print(f"[字表外] {e['word']}: '{raw}' in: {s['en']}")
                        problems += 1
                first = False
        e["kk"] = ipa_to_kk(e["ipa"])
    for e in data["words"]:
        print(f"{e['word']:<22} IPA /{e['ipa'].replace('.', '')}/   KK [{e['kk']}]")
    print("專有名詞（請確認）:", ", ".join(sorted(names)))
    print("problems:", problems)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
