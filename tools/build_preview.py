"""Build preview/sample50.html from data/sample50.json (adds KK + syllables)."""
import json, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from check_words import ipa_to_kk  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

SYLL = {
    "breakfast": "break·fast", "hungry": "hun·gry", "delicious": "de·li·cious",
    "kitchen": "kitch·en", "homework": "home·work", "eraser": "e·ras·er",
    "borrow": "bor·row", "absent": "ab·sent", "library": "li·brar·y",
    "uniform": "u·ni·form", "forget": "for·get", "polite": "po·lite",
    "weather": "weath·er", "rainy": "rain·y", "umbrella": "um·brel·la",
    "station": "sta·tion", "ticket": "tick·et", "subway": "sub·way",
    "until": "un·til", "hospital": "hos·pi·tal", "fever": "fe·ver",
    "medicine": "med·i·cine", "doctor": "doc·tor", "dentist": "den·tist",
    "afraid": "a·fraid", "advice": "ad·vice", "because": "be·cause",
    "ability": "a·bil·i·ty", "achieve": "a·chieve", "decide": "de·cide",
    "although": "al·though", "during": "dur·ing", "address": "ad·dress",
    "Dragon Boat Festival": "Drag·on Boat Fes·ti·val",
    "air conditioner": "air con·di·tion·er",
}


def main():
    data = json.load(open(os.path.join(ROOT, "data", "sample50.json"), encoding="utf-8"))
    for w in data["words"]:
        w["kk"] = ipa_to_kk(w["ipa"])
        w.setdefault("syll", SYLL.get(w["word"], w["word"]))
    tpl = open(os.path.join(ROOT, "tools", "preview_template.html"), encoding="utf-8").read()
    payload = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
    html = tpl.replace("/*DATA*/", payload)
    os.makedirs(os.path.join(ROOT, "preview"), exist_ok=True)
    out = os.path.join(ROOT, "preview", "sample50.html")
    open(out, "w", encoding="utf-8").write(html)
    print("wrote", out, len(html), "bytes")


if __name__ == "__main__":
    main()
