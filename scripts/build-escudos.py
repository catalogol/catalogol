"""Gera public/escudos/*.webp, public/bandeiras/*.svg e src/data/times.json.
Uso: python3 scripts/build-escudos.py  (precisa de /tmp/logos/football-logos e /tmp/fi/node_modules/flag-icons)"""
import json, os, re, shutil, unicodedata
from PIL import Image

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOGOS = "/tmp/logos/football-logos/logos"
FLAGS = "/tmp/fi/node_modules/flag-icons/flags/1x1"

LIGAS = {
    "England - Premier League": "Premier League", "Spain - LaLiga": "La Liga", "Italy - Serie A": "Serie A",
    "Germany - Bundesliga": "Bundesliga", "France - Ligue 1": "Ligue 1", "Portugal - Liga Portugal": "Liga Portugal",
    "Netherlands - Eredivisie": "Eredivisie", "Türkiye - Süper Lig": "Süper Lig", "Scotland - Scottish Premiership": "Escócia",
}

def sem_acento(s):
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")

def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", sem_acento(s).lower()).strip("-")

def quadrado(origem, destino, lado=160):
    im = Image.open(origem).convert("RGBA")
    im.thumbnail((lado - 16, lado - 16), Image.LANCZOS)
    tela = Image.new("RGBA", (lado, lado), (0, 0, 0, 0))
    tela.paste(im, ((lado - im.width) // 2, (lado - im.height) // 2), im)
    tela.save(destino, "WEBP", quality=88, method=6)

saida = os.path.join(RAIZ, "public", "escudos")
shutil.rmtree(saida, ignore_errors=True); os.makedirs(saida)
times = []
vistos = set()
for pasta in sorted(os.listdir(LOGOS)):
    liga = LIGAS.get(pasta, pasta.split(" - ")[0])  # demais ligas agrupadas por país
    for arq in sorted(os.listdir(os.path.join(LOGOS, pasta))):
        if not arq.endswith(".png"): continue
        nome = arq[:-4]
        s = slug(nome)
        if s in vistos: continue
        vistos.add(s)
        quadrado(os.path.join(LOGOS, pasta, arq), os.path.join(saida, s + ".webp"))
        times.append({"slug": s, "nome": nome, "tipo": "clube", "liga": liga, "escudo": f"/escudos/{s}.webp"})

# Clubes brasileiros (sem escudo ainda: usam o selo com iniciais até o admin subir o escudo)
BR = ["Flamengo","Fluminense","Vasco da Gama","Botafogo","Corinthians","Palmeiras","Santos","São Paulo","Grêmio","Internacional",
      "Cruzeiro","Atlético Mineiro","Bahia","Vitória","Fortaleza","Ceará","Sport","Athletico Paranaense","Coritiba","Goiás",
      "Juventude","Bragantino","Mirassol","Remo","Chapecoense","Operário","Novorizontino","Vila Nova","Avaí","Criciúma",
      "América Mineiro","Ponte Preta","Guarani","Cuiabá","Paysandu","Santa Cruz","CRB","Náutico","Botafogo SP","Clube do Remo"]
for nome in BR:
    s = slug(nome)
    if s in vistos: continue
    vistos.add(s)
    times.append({"slug": s, "nome": nome, "tipo": "clube", "liga": "Brasileirão", "escudo": None})

# Seleções: nome em português -> código ISO da bandeira
PAISES = {
"Albânia":"al","Alemanha":"de","Argélia":"dz","Argentina":"ar","Austrália":"au","Áustria":"at","Bélgica":"be","Bósnia":"ba",
"Brasil":"br","Bulgária":"bg","Cabo Verde":"cv","Camarões":"cm","Canadá":"ca","Chile":"cl","Colômbia":"co","Congo":"cd",
"Coreia do Sul":"kr","Costa do Marfim":"ci","Costa Rica":"cr","Croácia":"hr","Curaçao":"cw","Dinamarca":"dk","Egito":"eg",
"El Salvador":"sv","Equador":"ec","Escócia":"gb-sct","Espanha":"es","Estados Unidos":"us","Finlândia":"fi","França":"fr",
"Gales":"gb-wls","Gana":"gh","Grécia":"gr","Guatemala":"gt","Haiti":"ht","Holanda":"nl","Honduras":"hn","Hungria":"hu",
"Islândia":"is","Indonésia":"id","Inglaterra":"gb-eng","Irã":"ir","Iraque":"iq","Irlanda":"ie","Israel":"il","Itália":"it",
"Jamaica":"jm","Japão":"jp","Jordânia":"jo","Malásia":"my","Mali":"ml","Marrocos":"ma","México":"mx","Nigéria":"ng",
"Noruega":"no","Nova Zelândia":"nz","Palestina":"ps","Panamá":"pa","Paraguai":"py","Peru":"pe","Polônia":"pl","Portugal":"pt",
"Catar":"qa","República Tcheca":"cz","Romênia":"ro","Rússia":"ru","Arábia Saudita":"sa","Senegal":"sn","Sérvia":"rs",
"Suécia":"se","Suíça":"ch","Tunísia":"tn","Turquia":"tr","Ucrânia":"ua","Uruguai":"uy","Venezuela":"ve","Bolívia":"bo",
"África do Sul":"za","China":"cn","Eslováquia":"sk","Eslovênia":"si","Irlanda do Norte":"gb-nir","Costa Rica ":"cr",
"Iugoslávia":"rs","Tchéquia":"cz","Nigéria ":"ng","Peru ":"pe","Gabão":"ga","Angola":"ao","Zâmbia":"zm","Uzbequistão":"uz",
}
band = os.path.join(RAIZ, "public", "bandeiras")
shutil.rmtree(band, ignore_errors=True); os.makedirs(band)
for nome, iso in PAISES.items():
    nome = nome.strip()
    s = "sel-" + slug(nome)
    if s in vistos: continue
    vistos.add(s)
    shutil.copy(os.path.join(FLAGS, iso + ".svg"), os.path.join(band, iso + ".svg"))
    times.append({"slug": s, "nome": nome, "tipo": "selecao", "liga": "Seleções", "escudo": f"/bandeiras/{iso}.svg"})

os.makedirs(os.path.join(RAIZ, "src", "data"), exist_ok=True)
with open(os.path.join(RAIZ, "src", "data", "times.json"), "w") as f:
    json.dump(times, f, ensure_ascii=False, separators=(",", ":"))
print(len(times), "times;", sum(1 for t in times if t["escudo"]), "com imagem")
