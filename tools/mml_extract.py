# -*- coding: utf-8 -*-
"""Extrai a base de comandos MML (igual ao Command Editor do MAE) do pacote de software da BTS (.csp).

Uso:  python tools/mml_extract.py <arquivo.csp>[,<outro.csp>…] <ne> [<saida>]
      (.csp grande dividido em partes pelo 7-Zip: junte antes — Windows: copy /b comm.csp.001+comm.csp.002+… comm.csp)
      ne = enodeb | nodeb | gnodeb | comm | ...   saída padrão: data/mml
O .csp guarda, compactados (zip/gzip), os arquivos da ajuda MML do WebLMT:
  - "<CMD>.xml"     macro do comando: parâmetros, faixas, listas, obrigatórios (must_give) e campos condicionais (child_select)
  - cmdtree_*.xml   árvore de comandos: grupo, nível de risco e avisos de confirmação
  - "<cmd>.xml"     ajuda (DITA mmlref): função, observações, significado de cada parâmetro, exemplo e campos da saída
Só a versão em inglês de cada arquivo é usada. Gera <saida>/<ne>/index.json e <saida>/<ne>/help/<id>.json.
"""
import json, os, re, struct, sys, zlib, html


def carve(path, out=None):
    """Lê o .csp (mmap: aguenta arquivos de GB) e devolve {nome: [conteúdo, ...]} de todos os arquivos zip/gzip embutidos."""
    import mmap

    f = open(path, "rb")
    d = mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ)
    out = {} if out is None else out

    def put(n, b):
        # .gz dentro do pacote (comum no COMM): guarda já descompactado, com o nome sem .gz
        if n.endswith(".gz") and b[:2] == b"\x1f\x8b":
            try:
                b = zlib.decompress(b, 47)
                n = n[:-3]
            except Exception:
                pass
        # .tar (ex.: weblmtmini/help.tar): abre e guarda cada arquivo
        if n.endswith(".tar") or b[257:262] == b"ustar":
            try:
                import io, tarfile

                with tarfile.open(fileobj=io.BytesIO(b)) as tf:
                    for m in tf.getmembers():
                        if m.isfile():
                            put(os.path.basename(m.name), tf.extractfile(m).read())
                return
            except Exception:
                pass
        out.setdefault(n, []).append(b)

    i = 0
    while True:  # membros zip
        i = d.find(b"PK\x03\x04", i)
        if i < 0:
            break
        try:
            _, _, meth, _, _, _, cs, _, fl, el = struct.unpack("<HHHHHIIIHH", d[i + 4 : i + 30])
            name = d[i + 30 : i + 30 + fl].decode("latin1")
            st = i + 30 + fl + el
            if meth == 8 and cs > 0:
                put(os.path.basename(name), zlib.decompressobj(-15).decompress(d[st : st + cs]))
            elif meth == 0 and cs > 0:
                put(os.path.basename(name), d[st : st + cs])
        except Exception:
            pass
        i += 4
    i = 0
    while True:  # membros gzip com nome
        i = d.find(b"\x1f\x8b\x08", i)
        if i < 0:
            break
        try:
            flg = d[i + 3]
            j = i + 10
            fn = ""
            if flg & 4:
                j += 2 + (d[j] | d[j + 1] << 8)
            if flg & 8:
                e = d.find(b"\0", j, j + 400)
                fn = d[j:e].decode("latin1") if e > 0 else ""
                j = e + 1
            if flg & 16:
                j = d.find(b"\0", j) + 1
            if flg & 2:
                j += 2
            if fn:
                put(os.path.basename(fn), gunzip_at(d, j))
        except Exception:
            pass
        i += 3
    return out


def gunzip_at(d, j, limit=300000000):
    """Descompacta o deflate que começa em j, lendo aos poucos (rápido mesmo com o .csp de 2 GB em mmap)."""
    do = zlib.decompressobj(-15)
    res, tot, p = [], 0, j
    while not do.eof and p < len(d) and tot < limit:
        chunk = d[p : p + 1000000]
        p += len(chunk)
        r = do.decompress(chunk)
        res.append(r)
        tot += len(r)
    return b"".join(res)


CJK = re.compile(r"[　-鿿]")


def en_of(blobs):
    """Escolhe a cópia em inglês (sem caracteres chineses) de um arquivo."""
    for b in blobs:
        t = b.decode("utf-8", "replace")
        if not CJK.search(t):
            return t
    return None


def attrs(s):
    return {k: html.unescape(v) for k, v in re.findall(r'(\w+)="([^"]*)"', s)}


def ints(s):
    return [int(x) for x in (s or "").split() if x.isdigit()]


def parse_macro(t):
    """Macro do comando → dicionário compacto (chaves curtas para o arquivo ficar pequeno)."""
    m = re.search(r"<command ([^>]*)>", t)
    if not m:
        return None
    ca = attrs(m.group(1))
    cmd = {"n": ca.get("name", "").strip(), "d": ca.get("macro_name", ""), "m": ints(ca.get("must_give")), "p": []}
    if ca.get("multicmd"):
        cmd["v"] = ca["multicmd"]
    for pm in re.finditer(r"<para ([^>]*?)(/>|>(.*?)</para>)", t, re.S):
        pa = attrs(pm.group(1))
        body = pm.group(3) or ""
        p = {"i": int(pa.get("index", "0")), "n": pa.get("name", ""), "d": pa.get("description", "")}
        dt = pa.get("datatype")
        if dt:
            p["t"] = dt
        if "default" in pa:
            p["df"] = pa["default"]
        if pa.get("prompt"):
            p["pr"] = pa["prompt"]
        if pa.get("multi_value") == "1":
            p["mv"] = 1  # lista de escolha múltipla (ex.: ATL=NodeB&eNodeB)
        rg = [[attrs(r).get("min"), attrs(r).get("max")] for r in re.findall(r"<range ([^>]*)/>", re.sub(r"<complex.*?</complex>", "", body, flags=re.S))]
        if rg:
            p["r"] = [[_num(a), _num(b)] for a, b in rg]
        ln = re.search(r"<length ([^>]*)/>", body)
        if ln:
            la = attrs(ln.group(1))
            p["l"] = [_num(la.get("min")), _num(la.get("max"))]
        ea = [attrs(e) for e in re.findall(r"<enum ([^>]*)/>", body)]
        en = [[x.get("name"), x.get("description")] for x in ea]
        if en:
            p["e"] = [[a, b] if b and b != a else [a] for a, b in en]
            # número real de cada opção (o que o MAE grava no XML): só quando não é a posição na lista
            ev = [_num(x.get("value")) for x in ea]
            if all(v is not None for v in ev) and ev != list(range(len(ev))):
                p["ev"] = ev
        fx = [attrs(e) for e in re.findall(r"<fieldarray ([^>]*)/>", body)]
        fa = [[x.get("name"), x.get("description")] for x in fx]
        if fa:
            p["f"] = [[a, b] if b and b != a else [a] for a, b in fa]
            # nº do bit de cada switch: só quando não é a posição na lista
            fv = [_num(x.get("value")) for x in fx]
            if all(v is not None for v in fv) and fv != list(range(len(fv))):
                p["fv"] = fv
        cx = []
        for c in re.finditer(r'<complex name="([^"]*)">(.*?)</complex>', body, re.S):
            r = re.search(r"<range ([^>]*)/>", c.group(2))
            ra = attrs(r.group(1)) if r else {}
            cx.append([c.group(1), _num(ra.get("min")), _num(ra.get("max"))])
        if cx:
            p["c"] = cx
        cs = []
        for c in re.finditer(r"<child_select>(.*?)</child_select>", body, re.S):
            va = attrs((re.search(r"<value ([^>]*)/>", c.group(1)) or re.match("", "")).group(1) or "") if re.search(r"<value ", c.group(1)) else {}
            oa = attrs((re.search(r"<open ([^>]*)/>", c.group(1))).group(1)) if re.search(r"<open ", c.group(1)) else {}
            cs.append({"v": va.get("min"), "x": va.get("max"), "o": ints(oa.get("index")), "m": ints(oa.get("must_give"))})
        if cs:
            p["cs"] = [{k: v for k, v in c.items() if v not in (None, [], "")} for c in cs]
        cmd["p"].append(p)
    return cmd


def _num(v):
    if v is None:
        return None
    try:
        return int(v)
    except ValueError:
        try:
            return float(v)
        except ValueError:
            return v


def parse_tree(t):
    """cmdtree → {comando(+variante): {g: grupo, r: risco, mc: confirmar, cf: avisos, h: id da ajuda}}."""
    out = {}
    path = {}
    for m in re.finditer(r"<(node(\d)|leaf|confirm|/leaf)([^>]*?)(/?)>", t):
        tag, lvl, rest = m.group(1), m.group(2), m.group(3)
        a = attrs(rest)
        if lvl is not None:
            path[int(lvl)] = a.get("name", "")
            for k in list(path):
                if k > int(lvl):
                    del path[k]
            cur = None
        elif tag == "leaf":
            key = a.get("cmd", "") + ("|" + a["multicmd"] if a.get("multicmd") else "")
            h = re.sub(r"^.*/|\.html?$", "", a.get("help", ""))
            cur = {"g": " › ".join(path[k] for k in sorted(path)), "h": h}
            if a.get("cmd_risk_level"):
                cur["r"] = int(a["cmd_risk_level"])
            if a.get("must_be_confirm"):
                cur["mc"] = 1
            if a.get("isnotshow") == "1" or a.get("isnotshow") == "true":
                cur["hide"] = 1
            out[key] = cur
            if m.group(4) == "/":
                cur = None
        elif tag == "confirm" and cur is not None:
            cur.setdefault("cf", []).append({"p": a.get("para", "").split(), "m": a.get("msg", "")})
    return out


TAGS = {"p": "p", "ul": "ul", "ol": "ol", "li": "li", "b": "b", "i": "i", "screen": "pre", "codeph": "code", "sup": "sup", "sub": "sub"}


def dita_html(s):
    """Converte trecho DITA em HTML simples e seguro (só tags conhecidas, sem atributos)."""
    s = re.sub(r"<xref[^>]*>(.*?)</xref>", r"\1", s, flags=re.S)
    s = re.sub(r"<table.*?</table>", "", s, flags=re.S)

    def tag(m):
        close, name = m.group(1), m.group(2).lower()
        t = TAGS.get(name)
        return "<" + close + t + ">" if t else ""

    s = re.sub(r"<(/?)([a-zA-Z0-9]+)[^>]*?/?>", tag, s)
    return re.sub(r"\s+\n", "\n", s).strip()


def parse_help(t):
    """Ajuda DITA → {t: título, f: função, nt: observações, p: {PARAM: significado}, ex: exemplo, o: [[campo, descrição]]}."""
    g = lambda tag: (re.search(r"<%s>(.*?)</%s>" % (tag, tag), t, re.S) or [None, ""])[1]
    h = {"t": html.unescape(re.sub(r"<[^>]+>", "", g("title"))).strip()}
    for k, tag in (("f", "mmlfunc"), ("nt", "mmlnote")):
        v = dita_html(g(tag))
        if v:
            h[k] = v
    ps = {}
    for pm in re.finditer(r"<parameter>(.*?)</parameter>", t, re.S):
        pid = re.sub(r"<[^>]+>", "", (re.search(r"<paramid>(.*?)</paramid>", pm.group(1), re.S) or [0, ""])[1]).strip()
        pd = (re.search(r"<paramdesc>(.*?)</paramdesc>", pm.group(1), re.S) or [0, ""])[1]
        if pid:
            ps[pid.upper()] = dita_html(pd)
    if ps:
        h["p"] = ps
    ex = re.findall(r"<screen>(.*?)</screen>", g("mmlexample"), re.S)
    if ex:
        h["ex"] = html.unescape(re.sub(r"<[^>]+>", "", "\n".join(ex))).strip()
    fo = []
    for fm in re.finditer(r"<field>(.*?)</field>", t, re.S):
        fn = re.sub(r"<[^>]+>", "", (re.search(r"<fieldname>(.*?)</fieldname>", fm.group(1), re.S) or [0, ""])[1]).strip()
        fd = dita_html((re.search(r"<fielddesc>(.*?)</fielddesc>", fm.group(1), re.S) or [0, ""])[1])
        if fn:
            fo.append([html.unescape(fn), fd])
    if fo:
        h["o"] = fo
    return h


def main():
    srcs, ne = sys.argv[1].split(","), sys.argv[2]
    src = " + ".join(os.path.basename(x) for x in srcs)
    outdir = os.path.join(sys.argv[3] if len(sys.argv) > 3 else "data/mml", ne)
    files = {}
    for x in srcs:
        carve(x, files)
    trees = {}
    for n, b in files.items():
        if n.startswith("cmdtree") and n.endswith(".xml"):
            t = en_of(b)
            if t:
                trees.update(parse_tree(t))
    cmds = {}
    for n, b in files.items():
        if not re.match(r"^[A-Z][A-Z0-9]{1,15}( [A-Za-z0-9_]+)?\.xml$", n):  # "ADD CELL.xml" e também os de uma palavra só (PING, TRACERT…)
            continue
        t = en_of(b)
        c = parse_macro(t) if t else None
        if not c or not c["n"]:
            continue
        tr = trees.get(c["n"] + ("|" + c["v"] if c.get("v") else "")) or trees.get(c["n"]) or {}
        c.update({k: v for k, v in tr.items()})
        old = cmds.get(c["n"])
        if old is None or len(c["p"]) > len(old["p"]):  # variantes IMP/MET: fica a com mais parâmetros
            cmds[c["n"]] = c
    os.makedirs(os.path.join(outdir, "help"), exist_ok=True)
    helps = set(c.get("h") for c in cmds.values() if c.get("h"))
    nh = 0
    for n, b in files.items():
        hid = n[:-4] if n.endswith(".xml") else None
        if hid in helps and re.match(r"^[a-z][a-z0-9]{1,15}(_[a-z0-9_]+)?$", hid):
            t = en_of(b)
            if t and "<mmlref" in t:
                json.dump(parse_help(t), open(os.path.join(outdir, "help", hid + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
                nh += 1
    for c in cmds.values():
        c.pop("v", None)
    idx = {"ne": ne, "src": src, "cmds": [cmds[k] for k in sorted(cmds)]}
    json.dump(idx, open(os.path.join(outdir, "index.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(ne, len(cmds), "comandos,", nh, "ajudas")


if __name__ == "__main__":
    main()
