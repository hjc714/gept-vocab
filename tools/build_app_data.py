"""Build the word data files.

Inputs (kept on this computer only)
  data/gept_elementary_official.json   LTTC elementary list, parsed from the PDF
  data/themes.json                      theme keys -> labels, in teaching order
  data/sample50.json, data/words_*.json word content (our own writing)

Outputs
  public/data/demo.json        50-word demo for the public website (our own
                               Chinese only, nothing from LTTC)
  private/英檢單字資料.json     the full file to import on the iPad (LTTC list
                               with LTTC Chinese + all content). Never published.
"""
import glob, json, os, sys
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from check_words import ipa_to_kk, normalize, official_senses  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def short_zh(zh):
    first = zh.split("；")[0].split()[0] if zh.strip() else ""
    return "、".join([p for p in first.split("、") if p][:3])


def load_content(off):
    files = [os.path.join(ROOT, "data", "sample50.json")] + sorted(glob.glob(os.path.join(ROOT, "private", "content", "words_*.json")))
    words, seen = [], set()
    for f in files:
        d = json.load(open(f, encoding="utf-8"))
        for w in d["words"]:
            w = normalize(w, off)
            if w["word"] in seen:
                print("duplicate content:", w["word"], "in", os.path.basename(f))
                continue
            seen.add(w["word"])
            w["kk"] = ipa_to_kk(w["ipa"])
            words.append(w)
    return words


def main():
    themes = json.load(open(os.path.join(ROOT, "data", "themes.json"), encoding="utf-8"))
    theme_order = {k: i for i, k in enumerate(themes)}
    off = official_senses(os.path.join(ROOT, "data", "gept_elementary_official.json"))
    words = load_content(off)
    bad_theme = [w["word"] for w in words if w["theme"] not in themes]
    if bad_theme:
        print("unknown theme:", bad_theme)

    # ---- public demo: sample50 only, our own Chinese ----
    demo_words = [dict(w) for w in words[:50]]
    demo = {"format": "gept-vocab-data", "version": "demo", "themes": themes,
            "list": [[w["word"], w["pos"], w["zh"], w["zh"]] for w in demo_words], "words": demo_words}
    os.makedirs(os.path.join(ROOT, "public", "data"), exist_ok=True)
    json.dump(demo, open(os.path.join(ROOT, "public", "data", "demo.json"), "w", encoding="utf-8"),
              ensure_ascii=False, separators=(",", ":"))

    # ---- private full file ----
    official = json.load(open(os.path.join(ROOT, "data", "gept_elementary_official.json"), encoding="utf-8"))
    merged = {}
    for e in official:
        m = merged.setdefault(e["word"], {"pos": [], "senses": []})
        for p in e["pos"].split("/"):
            if p not in m["pos"]:
                m["pos"].append(p)
        m["senses"].append((e["pos"], e["zh"]))
    lst, full_zh = [], {}
    for word, m in merged.items():
        if len(m["senses"]) == 1:
            zf = m["senses"][0][1]
        else:
            zf = "；".join(f"{p} {z}" for p, z in m["senses"])
        full_zh[word] = zf
        lst.append([word, "/".join(m["pos"]), short_zh(m["senses"][0][1]), zf])
    index = {w: i for i, w in enumerate(merged)}

    full_words = []
    for w in words:
        x = dict(w)
        if w["word"] in full_zh:
            x["zh"] = full_zh[w["word"]]  # LTTC Chinese on the iPad
        else:
            print("not in official list:", w["word"])
        full_words.append(x)
    # teaching order: easy tier first; within a tier, one theme after another
    full_words.sort(key=lambda w: (w["tier"], theme_order.get(w["theme"], 99), index.get(w["word"], 9999)))

    missing = [w for w in merged if w not in {x["word"] for x in full_words}]
    out_dir = os.path.join(ROOT, "private")
    os.makedirs(out_dir, exist_ok=True)
    full = {"format": "gept-vocab-data", "version": f"{date.today().isoformat()}・{len(full_words)} 字",
            "themes": themes, "list": lst, "words": full_words}
    path = os.path.join(out_dir, "英檢單字資料.json")
    json.dump(full, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"demo: {len(demo_words)} words   full: {len(lst)} headwords, {len(full_words)} with content, "
          f"{len(missing)} still without content   -> {path} ({os.path.getsize(path)//1024} KB)")


if __name__ == "__main__":
    main()
