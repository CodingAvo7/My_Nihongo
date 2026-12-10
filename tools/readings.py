# Builds tools/readings.json: for each line in audio-texts.json, the same line with every kanji word
# replaced by its kana reading, so ElevenLabs can't misread a kanji (e.g. 水 → みず).
# Needs: pip install fugashi unidic-lite.   Run after tools/texts.mjs:  python3 tools/readings.py
import json, re, fugashi
KJ = re.compile(r'[一-鿿々]')
H = lambda s: ''.join(chr(ord(c) - 0x60) if 'ァ' <= c <= 'ヶ' else c for c in s)
tagger = fugashi.Tagger()
# Readings unidic gets wrong in this book (add more as you find them)
FIX = {'日本': 'にほん', '日本語': 'にほんご', '日本人': 'にほんじん'}
out = {}
for text, _ in json.load(open('tools/audio-texts.json', encoding='utf-8')):
    if not KJ.search(text): continue
    parts = []; prev = ''
    for w in tagger(text):
        s = w.surface
        if s in FIX:
            parts.append(FIX[s])
        elif KJ.search(s) and (re.search(r'[0-9０-９]$', prev) or re.match(r'[0-9０-９]', s)):
            parts.append(s)          # counters after numbers (7日, 20日, 2人…): leave for the voice to read
        elif KJ.search(s):
            k = w.feature.kana
            parts.append(H(k) if k and k != '*' else s)
        else:
            parts.append(s)
        prev = s
    r = ''.join(parts)
    if r != text: out[text] = r
json.dump(out, open('tools/readings.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(len(out), 'lines read as kana')
