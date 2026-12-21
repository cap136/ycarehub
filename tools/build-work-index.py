"""Locks a list of one Dropbox folder into data/work.enc for the Drop and sort page.
Usage: WORKCODE=<code> python3 -I tools/build-work-index.py out.enc list1.json list2.json ...
The lists are Dropbox list_folder results (entries with path, object_type, file.size). Only names, folders and sizes are kept.
LINKS=<links.json> adds TPT links: {products:{id:[title,url,cover,own]}, sure:{path:id}, guess:{path:id}}.
The code is never saved here: it lives in the browser (Drop and sort > Settings shows it)."""
import sys, os, json, gzip, datetime
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes
dirs, files = {""}, {}
for p in sys.argv[2:]:
    for e in json.load(open(p))["entries"]:
        path = e["path"].split("//", 1)[1]
        if e["object_type"] == "file": files[path] = e["file"]["size"]
        else: dirs.add(path)
for f in files:
    parts = f.split("/")[:-1]
    for i in range(len(parts)): dirs.add("/".join(parts[:i + 1]))
D = sorted(dirs, key=str.lower); ix = {d: i for i, d in enumerate(D)}
F = sorted(([ix[f.rpartition("/")[0]], f.rpartition("/")[2], s] for f, s in files.items()), key=lambda x: (x[0], x[1].lower()))
T = []
if os.environ.get("LINKS"):
    K = json.load(open(os.environ["LINKS"])); ids = {}
    for i, (t, u, c, own) in K["products"].items():
        ids[i] = len(T); T.append([t, u.split("/Product/")[-1], c.split("/thumbitem/")[-1] if "/thumbitem/" in c else "", own])
    for r in F:
        path = (D[r[0]] + "/" if D[r[0]] else "") + r[1]
        if path in K["sure"]: r.append(ids[K["sure"][path]] + 1)
        elif path in K["guess"]: r.append(-ids[K["guess"][path]] - 1)
# BANK=<bank.json> adds the link bank: [[title,url,description,[sources]],...]
BK, SRC = [], []
if os.environ.get("BANK"):
    for t, u, d, ss in json.load(open(os.environ["BANK"])):
        for x in ss:
            if x not in SRC: SRC.append(x)
        BK.append([t, u, d, [SRC.index(x) for x in ss]])
raw = gzip.compress(json.dumps({"root": "/Caitlin/Work", "at": datetime.date.today().isoformat(), "D": D, "F": F, "T": T, "B": BK, "S": SRC}, ensure_ascii=False, separators=(",", ":")).encode(), 9)
salt, iv = os.urandom(16), os.urandom(12)
key = PBKDF2HMAC(hashes.SHA256(), 32, salt, 250000).derive(os.environ["WORKCODE"].encode())
open(sys.argv[1], "wb").write(b"YW1" + salt + iv + AESGCM(key).encrypt(iv, raw, None))
print(len(D) - 1, "folders", len(F), "files", os.path.getsize(sys.argv[1]), "bytes")
