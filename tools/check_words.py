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

IRREGULAR_VERBS = """arise arose arisen|awake awoke awoken|be was were been|bear bore born|beat beat beaten|become became become|begin began begun|bend bent bent|bet bet bet|bite bit bitten|bleed bled bled|blow blew blown|break broke broken|bring brought brought|build built built|burn burnt burnt|buy bought bought|catch caught caught|choose chose chosen|come came come|cost cost cost|cut cut cut|dig dug dug|do did done|draw drew drawn|dream dreamt dreamt|drink drank drunk|drive drove driven|eat ate eaten|fall fell fallen|feed fed fed|feel felt felt|fight fought fought|find found found|fly flew flown|forget forgot forgotten|forgive forgave forgiven|freeze froze frozen|get got gotten|give gave given|go went gone|grow grew grown|hang hung hung|have had had|hear heard heard|hide hid hidden|hit hit hit|hold held held|hurt hurt hurt|keep kept kept|know knew known|lay laid laid|lead led led|learn learnt learnt|leave left left|lend lent lent|let let let|lie lay lain|light lit lit|lose lost lost|make made made|mean meant meant|meet met met|pay paid paid|put put put|quit quit quit|read read read|ride rode ridden|ring rang rung|rise rose risen|run ran run|say said said|see saw seen|sell sold sold|send sent sent|set set set|shake shook shaken|shine shone shone|shoot shot shot|show showed shown|shut shut shut|sing sang sung|sink sank sunk|sit sat sat|sleep slept slept|slide slid slid|speak spoke spoken|spend spent spent|spread spread spread|stand stood stood|steal stole stolen|stick stuck stuck|sting stung stung|strike struck struck|swim swam swum|swing swung swung|take took taken|teach taught taught|tear tore torn|tell told told|think thought thought|throw threw thrown|understand understood understood|wake woke woken|wear wore worn|weep wept wept|win won won|write wrote written|can could|will would|shall should|may might"""
for grp in IRREGULAR_VERBS.split("|"):
    base, *forms = grp.split()
    for f in forms:
        if f != base:
            IRREGULAR.setdefault(f, base)
IRREGULAR.update({"loaves": "loaf", "wolves": "wolf", "swept": "sweep", "thieves": "thief", "scarves": "scarf", "shelves": "shelf", "sought": "seek", "dying": "die", "lying": "lie", "tying": "tie", "mine": "my", "yours": "your", "hers": "her", "ours": "our", "theirs": "their",
                  "men": "man", "women": "woman", "feet": "foot", "mice": "mouse", "geese": "goose",
                  "people": "person", "wives": "wife", "leaves": "leaf", "lives": "life", "halves": "half",
                  "worse": "bad", "worst": "bad", "more": "many", "most": "many", "less": "little", "least": "little",
                  "further": "far", "farther": "far", "elder": "old", "oxen": "ox", "sheep": "sheep",
                  "themselves": "themselves", "ourselves": "ourselves"})
CONTRACTIONS = {"n't": "not", "'m": "am", "'s": "is", "'ll": "will", "'re": "are",
                "'ve": "have", "'d": "would"}
SPECIAL_NEG = {"can't": ["can", "not"], "won't": ["will", "not"], "shouldn't": ["should", "not"],
               "don't": ["do", "not"], "didn't": ["do", "not"], "isn't": ["is", "not"],
               "doesn't": ["do", "not"], "aren't": ["are", "not"], "wasn't": ["was", "not"],
               "couldn't": ["can", "not"], "wouldn't": ["will", "not"], "hasn't": ["have", "not"],
               "haven't": ["have", "not"], "hadn't": ["have", "not"], "weren't": ["be", "not"],
               "mustn't": ["must", "not"], "needn't": ["need", "not"]}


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
    for suf, rep in [("ies", "y"), ("ied", "y"), ("ier", "y"), ("iest", "y"), ("ily", "y"), ("men", "man"),
                     ("es", ""), ("s", ""), ("ed", ""), ("ed", "e"), ("d", ""),
                     ("ing", ""), ("ing", "e"), ("er", ""), ("est", ""), ("r", ""),
                     ("st", ""), ("ly", ""), ("'s", ""), ("s'", "")]:
        if w.endswith(suf) and len(w) > len(suf) + 1:
            stem = w[: -len(suf)] + rep
            yield stem
            if len(stem) > 2 and stem[-1] == stem[-2]:  # running -> run
                yield stem[:-1]


def initial_words(sentence):
    """Raw words that start a sentence (their capital letter says nothing)."""
    out = set()
    for m in re.finditer(r"[A-Za-z][A-Za-z.'\-]*", sentence):
        before = re.sub(r"[\s\"“”‘]+$", "", sentence[:m.start()])
        if not before or before[-1] in ".!?":
            out.add(m.group(0).rstrip("."))
    return out


KNOWN_NAMES = set("""Amy Tom Lin Chen Wang Lee Mei Ken Jack Mary Ben Lucy David Peter Kevin Linda Sam Anna Emma
Taipei Taiwan Tainan Taichung Kaohsiung Hualien Kinmen Yilan Taoyuan MRT London Japan Tokyo Korea Seoul China London Paris Canada
Ms Mr Mrs Dr Santa Claus Christmas Halloween Easter Valentine Valentine's English Chinese Japanese Monday Tuesday Wednesday
Thursday Friday Saturday Sunday P.E Moon Festival New Year I""".split())


def tokens(sentence):
    out = []
    for raw in re.findall(r"[A-Za-z][A-Za-z.'\-]*", sentence):
        raw = raw.rstrip(".")
        if raw.lower() in ("p.m", "a.m"):
            out.append((raw, raw.lower() + "."))
            continue
        low = raw.lower()
        if "-" in low and all(p for p in low.split("-")):
            parts = low.split("-")
            if all(p.isalpha() for p in parts):
                out += [(raw, p) for p in parts]
                continue
        if low in SPECIAL_NEG:
            out += [(raw, p) for p in SPECIAL_NEG[low]]
            continue
        m = re.match(r"(.+?)('m|'s|'ll|'re|'ve|'d)$", low)
        if m:
            out += [(raw, m.group(1)), (raw, CONTRACTIONS[m.group(2)])]
        else:
            out.append((raw, low))
    return out


POS_SHORT = {"noun": "n.", "verb": "v.", "determiner": "det.", "number": "num.", "noun.": "n."}


def normalize(w, official=None):
    """Expand the compact batch format into the app's Word shape."""
    if "w" in w:
        w = {"word": w["w"], "ipa": w["ipa"], "syll": w.get("sy") or w["w"], "emoji": w.get("e", ""),
             "theme": w["t"], "tier": w["tier"], "forms": w.get("f"), "colloc": w.get("c"),
             "confuse": w.get("x"), "derived": w.get("d"), "tip": w.get("tip"),
             "sentences": [{"en": a, "zh": b, "g": c, "pic": d} for a, b, c, d in w["s"]],
             "pos": w.get("pos", ""), "zh": w.get("zh", "")}
        w = {k: v for k, v in w.items() if v not in (None, [], {})}
    if official and (not w.get("pos") or not w.get("zh")):
        senses = official.get(w["word"], [])
        if senses and not w.get("pos"):
            parts = []
            for p, _ in senses:
                for q in p.split("/"):
                    q = POS_SHORT.get(q, q)
                    if q not in parts:
                        parts.append(q)
            w["pos"] = "/".join(parts)
        if senses and not w.get("zh"):
            w["zh"] = senses[0][1]
    w["ipa"] = w["ipa"].replace("\u032c", "")  # flap t̬ -> t
    w.setdefault("pos", "")
    w.setdefault("zh", "")
    w.setdefault("syll", w["word"])
    w.setdefault("emoji", "")
    return w


def official_senses(path):
    out = {}
    for e in json.load(open(path, encoding="utf-8")):
        out.setdefault(e["word"], []).append((e["pos"], e["zh"]))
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


problems_extra = []


def main(list_path, data_path):
    sys.stdout.reconfigure(encoding="utf-8")
    vocab = load_vocab(list_path)
    data = json.load(open(data_path, encoding="utf-8"))
    off = official_senses(list_path)
    data["words"] = [normalize(w, off) for w in data["words"]]
    for w in data["words"]:
        if w["word"] not in off:
            print(f"[不在字表] {w['word']}")
            problems_extra.append(w["word"])
    problems = 0
    names = set()
    for e in data["words"]:
        tags = [s["g"] for s in e["sentences"]]
        if len(set(tags)) < 3:
            print(f"[文法重複] {e['word']}: {tags}")
            problems += 1
        for s in e["sentences"]:
            first = True
            starts = initial_words(s["en"])
            for raw, w in tokens(s["en"]):
                if not any(c in vocab for c in candidates(w)):
                    if raw[0].isupper() and (raw not in starts or raw in KNOWN_NAMES):
                        names.add(raw)  # proper noun (Amy, Taipei, Japan, Ms. Lin)
                    else:
                        print(f"[字表外] {e['word']}: '{raw}' in: {s['en']}")
                        problems += 1
                first = False
        e["kk"] = ipa_to_kk(e["ipa"])
    if "--kk" in sys.argv:
        for e in data["words"]:
            print(f"{e['word']:<22} IPA /{e['ipa'].replace('.', '')}/   KK [{e['kk']}]")
    print("專有名詞（請確認）:", ", ".join(sorted(names)))
    print("words:", len(data["words"]), "problems:", problems + len(problems_extra))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
