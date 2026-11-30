"""Allège une illustration SVG (par défaut assets/axo.svg) sans changer le rendu.

- Les éléments simples consécutifs (circle, ellipse, line, polygon, path, rect) qui portent exactement
  le même style sont regroupés dans un <g> qui porte ce style une seule fois. Seuls des frères qui se
  suivent sont regroupés : l'ordre de dessin ne change pas.
- `opacity` n'est factorisé que là où il équivaut à `fill-opacity` (forme sans contour) ou à
  `stroke-opacity` (forme sans remplissage) : opacité de groupe et opacité par élément diffèrent dès que
  deux formes se chevauchent.
- Les nombres « 659.0 » deviennent « 659 » ; espaces et lignes vides retirés.

Idempotent. Usage : python outils/optimiser_axo.py [chemin.svg]   (aussi pour assets/coupe_tranche.svg)
"""
import re
import sys
from pathlib import Path

from constantes import CHEMIN_AXO

CHEMIN = Path(sys.argv[1]) if len(sys.argv) > 1 else CHEMIN_AXO
STYLE = ("fill", "stroke", "stroke-width", "fill-opacity", "stroke-opacity", "stroke-linecap", "stroke-linejoin", "stroke-dasharray")
ELEMENT = re.compile(r"<(circle|ellipse|line|polygon|path|rect)((?:\s+[\w:-]+=\"[^\"]*\")*)\s*/>")
ATTRIBUT = re.compile(r"([\w:-]+)=\"([^\"]*)\"")


def separer(balise, attributs):
    """Sépare les attributs de style (factorisables) des autres ; convertit `opacity` quand c'est sans perte.

    La conversion exige un style explicite sur l'élément : un élément déjà regroupé hérite son style
    du <g> et garde son `opacity` tel quel (passage suivant sans effet).
    """
    a = dict(ATTRIBUT.findall(attributs))
    if "opacity" in a:
        fond = a.get("fill") not in (None, "none") and balise != "line"       # une ligne n'a pas de surface
        contour = a.get("stroke") not in (None, "none")
        sans_contour = "stroke" not in a or a["stroke"] == "none"
        sans_fond = balise == "line" or a.get("fill") == "none"
        if fond and sans_contour and "fill-opacity" not in a:
            a["fill-opacity"] = a.pop("opacity")
        elif contour and sans_fond and "stroke-opacity" not in a:
            a["stroke-opacity"] = a.pop("opacity")
    style = tuple((k, a.pop(k)) for k in STYLE if k in a)
    return style, a


def ecrire(balise, attributs):
    return f"<{balise}" + "".join(f' {k}="{v}"' for k, v in attributs.items()) + "/>"


def regrouper(texte):
    sortie, pos, run = [], 0, []

    def vider():
        if not run:
            return
        style = run[0][1]
        if len(run) >= 3 and style:
            sortie.append("<g" + "".join(f' {k}="{v}"' for k, v in style) + ">")
            sortie.extend(ecrire(b, a) for b, _, a, _ in run)
            sortie.append("</g>")
        else:
            sortie.extend(brut for *_, brut in run)
        run.clear()

    for m in ELEMENT.finditer(texte):
        entre = texte[pos:m.start()]
        if entre.strip():                     # autre chose qu'un blanc entre deux éléments : la série s'arrête
            vider()
            sortie.append(entre.strip())
        style, autres = separer(m.group(1), m.group(2))
        if run and run[0][1] != style:
            vider()
        run.append((m.group(1), style, autres, m.group(0)))
        pos = m.end()
    vider()
    sortie.append(texte[pos:].strip())
    return "\n".join(s for s in sortie if s)


def main():
    avant = CHEMIN.read_text(encoding="utf-8")
    texte = re.sub(r"(\d)\.0(?=[\s,\"])", r"\1", avant)       # 659.0 → 659 (10.05 intact)
    texte = regrouper(texte) + "\n"
    CHEMIN.write_text(texte, encoding="utf-8", newline="\n")
    print(f"{CHEMIN.name} : {len(avant.encode()):,} -> {len(texte.encode()):,} octets")


if __name__ == "__main__":
    main()
