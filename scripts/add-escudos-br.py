"""Adiciona escudos dos clubes brasileiros (Drive padrão + repo barbosavhj/escudos-brasileirao) em public/escudos e atualiza src/data/times.json."""
import json, os
from PIL import Image, ImageDraw
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = "/tmp/claude-tool-results/60a26ae6-91e3-554f-b3be-eb13486c0560/mcp-Google_Drive-blob-"
DRIVE = {"corinthians": "1796319336738-8tusvg-4bdcde90", "flamengo": "1796319340067-qouw79-d481f1a2", "palmeiras": "1796319340744-gr0vep-7aadd6c4",
         "vasco-da-gama": "1796319340842-acpbrf-c24f84a0", "santos": "1796319341295-2fuf14-b982f6df", "sao-paulo": "1796319341676-kfwiem-e8e53fdf"}
REPO = {"atletico-mineiro": "atleticomg", "bahia": "bahia", "botafogo": "botafogo", "bragantino": "bragantino", "ceara": "ceara", "cruzeiro": "cruzeiro",
        "fluminense": "fluminense", "fortaleza": "fortaleza", "gremio": "gremio", "internacional": "inter", "juventude": "juventude",
        "mirassol": "mirassol", "sport": "sport", "vitoria": "vitoria"}

def tira_fundo_branco(im):
    im = im.convert("RGBA"); w, h = im.size
    m = Image.new("L", (w, h), 0)
    px = im.load()
    # flood fill a partir das bordas: só o branco ligado ao fundo vira transparente
    from collections import deque
    vis = bytearray(w * h); q = deque()
    for x in range(w):
        q.append((x, 0)); q.append((x, h - 1))
    for y in range(h):
        q.append((0, y)); q.append((w - 1, y))
    while q:
        x, y = q.popleft()
        if x < 0 or y < 0 or x >= w or y >= h or vis[y * w + x]: continue
        r, g, b, a = px[x, y]
        if a < 10 or (r > 238 and g > 238 and b > 238):
            vis[y * w + x] = 1; px[x, y] = (255, 255, 255, 0)
            q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    return im

def salva(im, slug, lado=160):
    bb = im.getbbox(); im = im.crop(bb)
    im.thumbnail((lado - 16, lado - 16), Image.LANCZOS)
    tela = Image.new("RGBA", (lado, lado), (0, 0, 0, 0))
    tela.paste(im, ((lado - im.width) // 2, (lado - im.height) // 2), im)
    tela.save(os.path.join(RAIZ, "public", "escudos", slug + ".webp"), "WEBP", quality=88, method=6)

# Série A/B antigas do sprite SVG hugomiura/escudos-times-brasil-svg (renderizadas em /tmp/sym/*.png)
SYM = {"america-mineiro": "america-mg", "avai": "avai", "chapecoense": "chapecoense", "coritiba": "coritiba", "goias": "goias", "ponte-preta": "ponte-preta",
       "criciuma": "criciuma", "crb": "crb", "nautico": "nautico", "paysandu": "paysandu", "santa-cruz": "santa-cruz", "vila-nova": "vila-nova", "athletico-paranaense": "atletico-pr"}
feitos = []
for s, f in DRIVE.items():
    salva(tira_fundo_branco(Image.open(D + f + ".png")), s); feitos.append(s)
for s, f in REPO.items():
    salva(Image.open(f"/tmp/eb/{f}-removebg-preview.png").convert("RGBA"), s); feitos.append(s)

for s_, f in SYM.items():
    salva(Image.open(f"/tmp/sym/{f}.png").convert("RGBA"), s_); feitos.append(s_)

p = os.path.join(RAIZ, "src", "data", "times.json")
times = json.load(open(p)); n = 0
for t in times:
    if t["slug"] in feitos:
        t["escudo"] = f"/escudos/{t['slug']}.webp"; n += 1
json.dump(times, open(p, "w"), ensure_ascii=False, separators=(",", ":"))
print(n, "clubes atualizados de", len(feitos))
print([t["nome"] for t in times if t["liga"] == "Brasileirão" and not t["escudo"]])
