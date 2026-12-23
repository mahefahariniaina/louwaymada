#!/usr/bin/env python3
"""Générateur du site LouWay Mada.

Les pages sont écrites dans _pages/*.html (contenu seulement).
La première ligne de chaque page contient ses métadonnées :
<!--META {"path": "/tarifs/", "title": "...", "description": "...", "nav": "tarifs"} -->

Lancer :  python3 build.py
Le site complet est généré à la racine du dossier (prêt pour GitHub Pages).
"""
import json, re, pathlib, datetime, shutil, sys

ROOT = pathlib.Path(__file__).parent

# ─── À COMPLÉTER AVANT LA MISE EN LIGNE ─────────────────────────────
SITE = "https://louwaymada.com"
WHATSAPP = "261329039795"
PHONE = "+261 32 90 397 95"    # WhatsApp et appels
PHONE2 = "+261 32 47 014 17"   # appels
EMAIL = "contact@louwaymada.com"   # redirigée vers le Gmail de Mahefa (Porkbun)
HOURS = "7j/7 et 24h/24 · devis rapide sur WhatsApp"
# ────────────────────────────────────────────────────────────────────

LOGO = ('<img class="logo-img logo-col" src="/assets/img/logo/logo-horizontal-couleur.svg" '
        'width="170" height="44" alt="LouWay Mada">'
        '<img class="logo-img logo-neg" src="/assets/img/logo/logo-horizontal-negatif.svg" '
        'width="170" height="44" alt="" aria-hidden="true">')
LOGO_NEG = ('<img class="logo-img" src="/assets/img/logo/logo-horizontal-negatif.svg" '
            'width="200" height="52" alt="LouWay Mada" loading="lazy">')


ICONS = {
    "chat": '<path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.5L3 21l2-5.5A8.5 8.5 0 1 1 21 11.5z"/>',
    "phone": '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.9.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
    "clock": '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    "pin": '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
    "car": '<path d="M19 17h2v-4l-2.5-5.5A2 2 0 0 0 16.7 6H7.3a2 2 0 0 0-1.8 1.5L3 13v4h2"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/><path d="M9.5 17h5M3 13h18"/>',
    "shield": '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
    "user": '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a7 7 0 0 1 16 0v1"/>',
    "users": '<circle cx="9" cy="8" r="4"/><path d="M2 21v-1a7 7 0 0 1 14 0v1M16 3.1a4 4 0 0 1 0 7.8M22 21v-1a7 7 0 0 0-4-6.3"/>',
    "plane": '<path d="M17.8 19.2L16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
    "map": '<path d="M9 3L3 6v15l6-3 6 3 6-3V3l-6 3-6-3z"/><path d="M9 3v15M15 6v15"/>',
    "heart": '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/>',
    "fuel": '<path d="M3 22V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v17M2 22h14M15 10h2a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0V8l-3-3M7 8h4"/>',
    "snow": '<path d="M12 2v20M2 12h20M5 5l14 14M19 5L5 19"/>',
    "star": '<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
    "calendar": '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    "wallet": '<path d="M20 12V8H6a2 2 0 0 1 0-4h12v4"/><path d="M4 6v12a2 2 0 0 0 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>',
    "camera": '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    "mail": '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 6l-10 7L2 6"/>',
    "menu": '<path d="M3 6h18M3 12h18M3 18h18"/>',
    "route": '<circle cx="6" cy="19" r="3"/><circle cx="18" cy="5" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/>',
}


def icon(name):
    return ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" '
            'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + '</svg>')


ROAD = ('<svg class="road" viewBox="0 0 1440 80" preserveAspectRatio="none" aria-hidden="true">'
        '<path d="M-20 62 C 300 8, 640 78, 980 40 S 1360 18, 1460 34" fill="none" stroke="#FF9D2E" '
        'stroke-width="5" stroke-linecap="round" stroke-dasharray="20 14" vector-effect="non-scaling-stroke"/></svg>')


def unsplash(pid, w):
    return f"https://images.unsplash.com/photo-{pid}?auto=format&fit=crop&w={w}&q=70"


# Nos propres photos du véhicule (plaque floutée), en WebP dans assets/img/vehicule/ : nom -> (largeurs, ratio h/l)
LOCAL = {
    "van-lac": ((700, 1100), 1750 / 1500), "van-face": ((700, 1100), 1750 / 1500),
    "van-34": ((700, 1100), 1750 / 1500), "van-profil": ((700, 1100), 1750 / 1500),
    "van-large": ((960, 1600, 2200), 1780 / 3024), "van-hero": ((960, 1600, 2400), 2330 / 3024), "coffre": ((700, 1100), 1750 / 1500),
    "interieur": ((800, 1400), 0.75), "porte": ((800, 1400), 0.75),
    "mariage-parking": ((960, 1600, 2000), 0.75), "mariage-guirlandes": ((700, 1100), 2000 / 1500),
    "mariage-palmiers": ((700, 1100), 2000 / 1500),
    "van-route-camion": ((800, 1400, 2000), 0.75), "van-route-retro": ((800, 1400), 0.75),
    "van-porte-ouverte": ((960, 1600, 2000), 0.75), "van-nuages": ((700, 1100), 2000 / 1500),
    "van-orage": ((700, 1100), 2000 / 1500), "van-ponton": ((800, 1400), 1500 / 1780),
    "poste-conduite": ((800, 1400), 2000 / 1500), "rangees": ((800, 1400), 0.75),
    "van-trois-quarts": ((700, 1100), 1750 / 1500), "van-avant": ((700, 1100), 1750 / 1500),
    "van-calandre": ((700, 1100), 1750 / 1500), "van-arriere": ((700, 1100), 1750 / 1500), "sieges": ((800, 1400), 0.75), "allee": ((800, 1400), 0.75),
}


def img_tag(pid, alt="", cls="", sizes="100vw", eager=False):
    load = 'fetchpriority="high"' if eager else 'loading="lazy" decoding="async"'
    c = f' class="{cls}"' if cls else ""
    if pid.startswith("local:"):
        name = pid[6:]
        widths, ratio = LOCAL[name]
        srcset = ", ".join(f"/assets/img/vehicule/{name}-{w}.webp {w}w" for w in widths)
        w = widths[-1]
        return (f'<img{c} src="/assets/img/vehicule/{name}-{w}.webp" srcset="{srcset}" sizes="{sizes}" '
                f'width="{w}" height="{round(w * ratio)}" alt="{alt}" {load}>')
    srcset = ", ".join(f"{unsplash(pid, w)} {w}w" for w in (640, 960, 1400, 2000))
    return f'<img{c} src="{unsplash(pid, 1400)}" srcset="{srcset}" sizes="{sizes}" alt="{alt}" {load}>'


# Photos de paysages (Unsplash, licence libre) — à remplacer par nos propres photos au fil du temps
PHOTOS = {
    "baobabs": "1570742544137-3a469196c32b",      # allée des Baobabs, lumière dorée
    "baobabs-route": "1781428269454-b1e740749fd1", # route bordée de baobabs avec un véhicule
    "baobabs-groupe": "1659944984855-776187144baf",
    "morondava": "1558694440-03ade9215d7b",
    "rn7": "1723541605872-74c66b6d99ab",           # route et massif rocheux
    "isalo": "1539186030936-9ea82f3f4ca4",
    "andasibe": "1656163157905-ac6ffdb30a1f",      # lémurien en forêt
    "antsirabe": "1707772775063-a6a33b61f561",     # pousse-pousse
    "ampefy": "1649187642473-6de7d8ed472c",        # lac et montagnes
    "majunga": "1714978382993-0b74eb01d2d9",
    "est": "1677667495307-10e01bd9530f",           # palmiers, côte Est
    "tana": "1624272909636-4995421e37e7",          # Antananarivo
    "tana-route": "1652020706058-223a55175214",
    "coucher": "1585335740623-f7a1f0c446eb",
    # Notre minibus (photos LouWay Mada)
    **{k: "local:" + k for k in LOCAL},
}


SERVICES = [
    ("location", "/location-voiture-madagascar/", "Location voiture avec chauffeur", "À Tana et dans toute l'île"),
    ("minibus", "/location-minibus-avec-chauffeur/", "Minibus 12 places", "Familles, groupes, événements"),
    ("aeroport", "/transfert-aeroport-ivato/", "Transfert aéroport Ivato", "Arrivées et départs, jour et nuit"),
    ("destinations", "/destinations/", "Voyages en province", "RN2, RN4, RN7 et plus"),
    ("entreprises", "/location-voiture-entreprise/", "Location au mois", "Entreprises et ONG"),
]
NAV = [
    ("tarifs", "/tarifs/", "Tarifs"),
    ("blog", "/blog/", "Blog"),
    ("contact", "/contact/", "Contact"),
]


def quote_form(title="Votre devis en 2 minutes", sub="Réponse rapide sur WhatsApp, sans engagement."):
    return f'''<div class="quote">
<h2>{title}</h2>
<p class="small">{sub}</p>
<form class="js-quote" data-wa="{WHATSAPP}">
<div class="field"><label for="q-service">Prestation</label>
<select id="q-service" name="service">
<option>Journée avec chauffeur en ville (Tana)</option>
<option>Voyage en province</option>
<option>Transfert aéroport Ivato</option>
<option>Location au mois (entreprise)</option>
<option>Mariage</option>
<option>Événement</option>
<option>Autre demande</option>
</select></div>
<div class="field-row">
<div class="field"><label for="q-depart">Départ *</label><input id="q-depart" name="depart" required placeholder="Ville, hôtel, aéroport…"></div>
<div class="field"><label for="q-dest">Destination *</label><input id="q-dest" name="destination" required placeholder="Antsirabe…"></div>
</div>
<div class="field-row">
<div class="field"><label for="q-date">Dates ou période *</label><input id="q-date" name="periode" required placeholder="Ex. du 12 au 15 décembre"></div>
<div class="field"><label for="q-pax">Passagers</label><select id="q-pax" name="passagers"><option>1 à 4</option><option>5 à 8</option><option>9 et plus (12 places avec chauffeur)</option></select></div>
</div>
<div class="field-row">
<div class="field"><label for="q-nom">Votre nom *</label><input id="q-nom" name="nom" required autocomplete="name"></div>
<div class="field"><label for="q-tel">Téléphone / WhatsApp *</label><input id="q-tel" type="tel" name="tel" required autocomplete="tel" placeholder="+261 34 …"></div>
</div>
<div class="field"><label for="q-mail">E-mail (facultatif)</label><input id="q-mail" type="email" name="email" autocomplete="email" placeholder="vous@exemple.com"></div>
<button class="btn btn-wa" type="submit">{icon("chat")} Recevoir mon devis sur WhatsApp</button>
<p class="note">Vous restez libre : aucun paiement en ligne.</p>
</form>
</div>'''


def cta(title="Prêt à prendre la route ?", text="Dites-nous où vous allez : nous vous répondons avec un prix clair, qui dit tout ce qui est inclus."):
    return f'''<section class="section"><div class="container"><div class="cta">
{img_tag(PHOTOS["van-porte-ouverte"], alt="Le minibus LouWay Mada, porte latérale ouverte, au bord d'un lac", sizes="(max-width:1240px) 100vw, 1240px")}
<span class="label">Réservation</span>
<h2>{title}</h2>
<p>{text}</p>
<div class="hero-ctas">
<a class="btn btn-wa" href="https://wa.me/{WHATSAPP}" target="_blank" rel="noopener">{icon("chat")} Écrire sur WhatsApp</a>
<a class="btn btn-ghost" href="tel:{PHONE.replace(' ', '')}">{icon("phone")} {PHONE}</a>
<a class="btn btn-ghost" href="tel:{PHONE2.replace(' ', '')}">{icon("phone")} {PHONE2}</a>
</div></div></div></section>'''


CHEVRON = '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'


def header(active):
    cur = lambda key: ' aria-current="page"' if key == active else ""
    in_services = any(key == active for key, *_ in SERVICES)
    items = "".join(
        f'<a href="{href}"{cur(key)}><b>{label}</b><small>{sub}</small></a>' for key, href, label, sub in SERVICES)
    links = (f'<div class="dropdown"><button type="button" class="dd-toggle{" is-active" if in_services else ""}" '
             f'aria-expanded="false" aria-controls="dd-services">Services {CHEVRON}</button>'
             f'<div class="dd-menu" id="dd-services">{items}</div></div>'
             + "".join(f'<a href="{href}"{cur(key)}>{label}</a>' for key, href, label in NAV))
    return f'''<a class="skip" href="#main">Aller au contenu</a>
<header class="site-header"><div class="container header-inner">
<a class="brand" href="/" aria-label="LouWay Mada, accueil">{LOGO}</a>
<nav class="nav" id="nav" aria-label="Menu principal">{links}
<a class="btn btn-wa" href="https://wa.me/{WHATSAPP}" target="_blank" rel="noopener">{icon("chat")} WhatsApp</a></nav>
<button class="menu-toggle" aria-label="Ouvrir le menu" aria-expanded="false" aria-controls="nav">{icon("menu")}</button>
</div></header>'''


def footer():
    year = datetime.date.today().year
    return f'''<footer class="site-footer"><div class="container">
<div class="footer-top"><p>Madagascar, en toute confiance.</p>
<a class="btn btn-orange" href="https://wa.me/{WHATSAPP}" target="_blank" rel="noopener">{icon("chat")} Demander un devis</a></div>
<div class="footer-grid">
<div class="footer-brand"><p class="brand">{LOGO_NEG}</p>
<p>Location de voiture avec chauffeur à Madagascar. Antananarivo et toutes les provinces.</p></div>
<div><h3>Nos services</h3><ul>
<li><a href="/location-voiture-madagascar/">Location voiture Madagascar</a></li>
<li><a href="/location-minibus-avec-chauffeur/">Minibus 12 places avec chauffeur</a></li>
<li><a href="/transfert-aeroport-ivato/">Transfert aéroport Ivato</a></li>
<li><a href="/location-voiture-entreprise/">Location au mois entreprises</a></li>
<li><a href="/destinations/">Voyages en province</a></li></ul></div>
<div><h3>LouWay Mada</h3><ul>
<li><a href="/tarifs/">Tarifs</a></li>
<li><a href="/blog/">Blog</a></li>
<li><a href="/a-propos/">À propos</a></li>
<li><a href="/contact/">Contact</a></li>
<li><a href="/mentions-legales/">Mentions légales</a></li></ul></div>
<div><h3>Contact</h3><ul>
<li><a href="https://wa.me/{WHATSAPP}" target="_blank" rel="noopener">WhatsApp : {PHONE}</a></li>
<li><a href="tel:{PHONE.replace(' ', '')}">Appels : {PHONE}</a></li>
<li><a href="tel:{PHONE2.replace(' ', '')}">Appels : {PHONE2}</a></li>
<li><a href="mailto:{EMAIL}">{EMAIL}</a></li>
<li>{HOURS}</li>
<li>Antananarivo, Madagascar</li></ul></div>
</div>
<p class="footer-trust">{icon("shield")} Entreprise déclarée à Madagascar (NIF et STAT) · Véhicule et passagers assurés</p>
<div class="footer-bottom"><span>© {year} LouWay Mada. Tous droits réservés. · <a href="/mentions-legales/">Mentions légales et confidentialité</a> · <button type="button" class="cookie-reopen" data-cookie-reopen>Cookies</button></span><span>Location de voiture avec chauffeur à Madagascar</span><a class="footer-credit" href="https://mahefatech.com/" target="_blank" rel="noopener" aria-label="Site réalisé par Mahefa Tech (nouvel onglet)">Site réalisé par <svg viewBox="126 52 108 119" aria-hidden="true"><path d="M180 58l48 27v53l-48 27-48-27V85z" fill="#0A2218" stroke="#00C49A" stroke-width="6" stroke-linejoin="round"/><path d="M150 138V85l15 23 15-16 15 16 15-23v53" fill="none" stroke="#F5F0E8" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg><b>MAHEFA <i>TECH</i></b></a></div>
</div></footer>
<a class="wa-float" href="https://wa.me/{WHATSAPP}" target="_blank" rel="noopener" aria-label="Nous écrire sur WhatsApp">{icon("chat")}</a>'''


BUSINESS = {
    "@type": "AutoRental",
    "@id": SITE + "/#business",
    "name": "LouWay Mada",
    "url": SITE + "/",
    "logo": SITE + "/assets/img/icon-512.png",
    "image": SITE + "/assets/img/og-image.png",
    "description": "Location de voiture et de minibus 12 places avec chauffeur à Antananarivo et dans toutes les provinces de Madagascar.",
    "slogan": "Madagascar, en toute confiance",
    "telephone": [PHONE.replace(" ", ""), PHONE2.replace(" ", "")],
    "email": EMAIL,
    "priceRange": "À partir de 120 000 Ar / jour",
    "currenciesAccepted": "MGA, EUR",
    "address": {"@type": "PostalAddress", "addressLocality": "Antananarivo", "addressCountry": "MG"},
    "areaServed": {"@type": "Country", "name": "Madagascar"},
    "contactPoint": {"@type": "ContactPoint", "contactType": "reservations", "telephone": [PHONE.replace(" ", ""), PHONE2.replace(" ", "")],
                     "email": EMAIL, "availableLanguage": ["fr", "mg"]},
    "makesOffer": [
        {"@type": "Offer", "name": "Journée avec chauffeur en ville (Antananarivo, moins de 50 km)", "priceSpecification": {"@type": "PriceSpecification", "minPrice": "120000", "priceCurrency": "MGA"}},
        {"@type": "Offer", "name": "Journée avec chauffeur, en province jusqu'à 600 km", "priceSpecification": {"@type": "PriceSpecification", "minPrice": "200000", "priceCurrency": "MGA"}},
        {"@type": "Offer", "name": "Journée avec chauffeur, voyage de plus de 600 km", "priceSpecification": {"@type": "PriceSpecification", "minPrice": "250000", "priceCurrency": "MGA"}},
        {"@type": "Offer", "name": "Location au mois avec chauffeur (entreprises et ONG), sur devis",
         "priceSpecification": {"@type": "PriceSpecification", "minPrice": "3000000", "priceCurrency": "MGA"}},
    ],
}


LLMS = """# LouWay Mada

> LouWay Mada loue un minibus 12 places climatisé, toujours avec chauffeur, partout à Madagascar (basé à Antananarivo), pour la ville, l'aéroport d'Ivato et les voyages en province. Entreprise déclarée à Madagascar (NIF et STAT), véhicule et passagers assurés.

## Prix par jour, chauffeur compris (carburant et frais du chauffeur en voyage en plus, même prix quel que soit le nombre de passagers)
- En ville, Antananarivo et moins de 50 km : à partir de 120 000 Ar
- En province, jusqu'à 600 km (Ampefy, Mantasoa, Antsirabe, Andasibe, Tamatave, Fianarantsoa, Majunga…) : à partir de 200 000 Ar
- Voyage de plus de 600 km (Morondava, Tuléar, Diego, Fort-Dauphin…) : à partir de 250 000 Ar
- Hors de la ville, repas et nuitée du chauffeur en plus, à la charge du client
- Location uniquement avec chauffeur : pas de location sans chauffeur
- Location au mois pour entreprises et ONG : sur devis, à partir de 3 000 000 Ar par mois pour 20 jours ouvrés (chauffeur, assurance, entretien compris) ; 7j/7, 24h/24 ou soirées sur devis ; NIF et STAT communiqués sur demande
- Transfert aéroport Ivato : sur devis, 7j/7 et 24h/24 sur réservation
- Disponibilité : 7j/7 et 24h/24 pour répondre aux demandes de devis

## Contact
- WhatsApp : {PHONE}
- Téléphone : {PHONE} ou {PHONE2}
- E-mail : {EMAIL}
- Zone : Antananarivo et toutes les provinces de Madagascar
- Langues : malgache, français ; les chauffeurs comprennent l'anglais

## Pages
- [Location voiture avec chauffeur à Madagascar]({SITE}/location-voiture-madagascar/)
- [Minibus 12 places avec chauffeur]({SITE}/location-minibus-avec-chauffeur/)
- [Transfert aéroport Ivato]({SITE}/transfert-aeroport-ivato/)
- [Voyages en province]({SITE}/destinations/)
- [Location au mois pour entreprises]({SITE}/location-voiture-entreprise/)
- [Tarifs détaillés]({SITE}/tarifs/)

## Trajets depuis Antananarivo (distance, durée, prix)
- [Tana – Antsirabe]({SITE}/trajets/tana-antsirabe/)
- [Tana – Andasibe]({SITE}/trajets/tana-andasibe/)
- [Tana – Ampefy]({SITE}/trajets/tana-ampefy/)
- [Tana – Tamatave]({SITE}/trajets/tana-tamatave/)
- [Tana – Fianarantsoa]({SITE}/trajets/tana-fianarantsoa/)
- [Tana – Majunga]({SITE}/trajets/tana-majunga/)
- [Tana – Morondava]({SITE}/trajets/tana-morondava/)
- [Blog]({SITE}/blog/)
"""

VERSION = datetime.datetime.now().strftime("%Y%m%d%H%M")


GA_ID = "G-RSN8RBYYT9"  # Google Analytics 4 (propriété LouWay Mada)


def page(meta, body):
    path = meta["path"]
    url = SITE + path
    graph = [BUSINESS, {"@type": "WebPage", "@id": url, "url": url, "name": meta["title"],
                        "description": meta["description"], "inLanguage": "fr",
                        "isPartOf": {"@type": "WebSite", "@id": SITE + "/#website", "name": "LouWay Mada", "url": SITE + "/"}}]
    if path != "/":
        crumbs = [("Accueil", "/")] + meta.get("crumbs", [(meta.get("crumb", meta["title"]), path)])
        graph.append({"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": i + 1, "name": n, "item": SITE + p} for i, (n, p) in enumerate(crumbs)]})
    graph += meta.get("extra", [])
    # FAQ automatique : chaque <details> de la page devient une question de la FAQ
    faqs = re.findall(r"<details><summary>(.*?)</summary>\s*<p>(.*?)</p>", body, re.S)
    if faqs:
        graph.append({"@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": re.sub("<[^>]+>", "", q),
             "acceptedAnswer": {"@type": "Answer", "text": re.sub("<[^>]+>", "", a)}} for q, a in faqs]})
    schema = json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False)
    robots_tag = '<meta name="robots" content="noindex">' if meta.get("noindex") else f'<link rel="canonical" href="{url}">'
    return f'''<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{meta["title"]}</title>
<meta name="description" content="{meta["description"]}">
{robots_tag}
<meta property="og:type" content="website">
<meta property="og:site_name" content="LouWay Mada">
<meta property="og:title" content="{meta["title"]}">
<meta property="og:description" content="{meta["description"]}">
<meta property="og:url" content="{url}">
<meta property="og:locale" content="fr_FR">
<meta property="og:image" content="{SITE}/assets/img/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="LouWay Mada, location de véhicules avec chauffeur à Madagascar">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0A1A3F">
<link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
<link rel="icon" type="image/png" sizes="32x32" href="/assets/img/favicon-32.png">
<link rel="icon" type="image/png" sizes="48x48" href="/assets/img/favicon-48.png">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="preconnect" href="https://images.unsplash.com">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@600;700;800&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/css/brand.css?v={VERSION}">
<link rel="stylesheet" href="/assets/css/style.css?v={VERSION}">
<script type="application/ld+json">{schema}</script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){{dataLayer.push(arguments);}}var lwc=null;try{{lwc=localStorage.getItem('lw-consent');}}catch(e){{}}gtag('consent','default',{{analytics_storage:lwc==='granted'?'granted':'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'}});gtag('js',new Date());gtag('config','{GA_ID}');</script>
<script async src="https://www.googletagmanager.com/gtag/js?id={GA_ID}"></script>
</head>
<body>
{header(meta.get("nav", ""))}
<main id="main">
{body}
</main>
{footer()}
<script src="/assets/js/main.js?v={VERSION}" defer></script>
</body>
</html>
'''


# Section « Nos chauffeurs » (accueil + à propos) : parcours de l'équipe, sans fiche nominative.
CHAUFFEURS = """<section class="section" id="chauffeurs"><div class="container"><div class="drivers">
<div class="drivers-intro"><span class="label">Nos chauffeurs</span>
<h2>Des pros de la route, en ville comme en province</h2>
<p>Des années de taxi dans les rues de Tana, plus de 7 ans sur les routes nationales : ils savent quand partir, par où passer et où s'arrêter.</p>
<figure class="drivers-photo">{{IMG:poste-conduite|Le poste de conduite du minibus|(max-width:960px) 100vw, 40vw}}</figure></div>
<ul class="drivers-points">
<li>{{ICON:route}}<span><b>15 ans de taxi à Tana</b>Puis chauffeur personnel, en ville et en région</span></li>
<li>{{ICON:map}}<span><b>7 ans et + sur les nationales</b>RN2, RN4, RN7 : routes, étapes, bons arrêts</span></li>
<li>{{ICON:chat}}<span><b>Malgache et français</b>Et ils comprennent l'anglais</span></li>
<li>{{ICON:shield}}<span><b>Zéro alcool au volant</b>Ponctuels, discrets et accueillants</span></li>
</ul>
</div></div></section>"""


def render(body):
    body = body.replace("{{QUOTE_FORM}}", quote_form())
    body = body.replace("{{ROAD}}", ROAD)
    body = body.replace("{{CTA}}", cta())
    body = body.replace("{{CHAUFFEURS}}", CHAUFFEURS)
    body = re.sub(r"\{\{HERO:([\w-]+)\}\}", lambda m: img_tag(PHOTOS[m.group(1)], cls="hero-bg", eager=True), body)
    body = re.sub(r"\{\{IMG:([\w-]+)\|([^|}]*)\|?([^}]*)\}\}",
                  lambda m: img_tag(PHOTOS[m.group(1)], alt=m.group(2), sizes=m.group(3) or "(max-width:960px) 100vw, 50vw"), body)
    body = re.sub(r"\{\{ICON:(\w+)\}\}", lambda m: icon(m.group(1)), body)
    return (body.replace("{{WA}}", WHATSAPP).replace("{{PHONE}}", PHONE)
                .replace("{{PHONE_TEL}}", PHONE.replace(" ", "")).replace("{{PHONE2}}", PHONE2)
                .replace("{{PHONE2_TEL}}", PHONE2.replace(" ", "")).replace("{{EMAIL}}", EMAIL)
                .replace("{{HOURS}}", HOURS))


# ─── Blog ───────────────────────────────────────────────────────────
# Articles dans _blog/*.html, première ligne :
# <!--META {"slug": "...", "title": "titre SEO", "h1": "...", "description": "...",
#           "date": "2026-12-08", "category": "Guide", "excerpt": "..."} -->
# Un article n'est publié qu'à partir de sa date (publication programmée).
# Aperçu de tous les articles, même futurs :  python3 build.py --tout
MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août",
        "septembre", "octobre", "novembre", "décembre"]


def date_fr(iso):
    d = datetime.date.fromisoformat(iso)
    return f"{d.day} {MOIS[d.month - 1]} {d.year}"


def reading_time(html):
    words = len(re.sub("<[^>]+>", " ", html).split())
    return max(1, round(words / 200))


def load_articles(include_future):
    today = datetime.date.today().isoformat()
    arts = []
    for src in sorted((ROOT / "_blog").glob("*.html")):
        raw = src.read_text(encoding="utf-8")
        m = re.match(r"<!--META (.*?) -->\n", raw, re.S)
        meta = json.loads(m.group(1))
        meta["content"] = raw[m.end():]
        meta["future"] = meta["date"] > today
        if include_future or not meta["future"]:
            arts.append(meta)
    return sorted(arts, key=lambda a: a["date"], reverse=True)


def article_page(a, others):
    path = f"/blog/{a['slug']}/"
    live = {o["slug"] for o in others}
    a = dict(a, content=re.sub(r'<a href="/blog/([^/"]+)/">(.*?)</a>',
                               lambda m: m.group(0) if m.group(1) in live else m.group(2), a["content"]))
    minutes = reading_time(a["content"])
    related = "".join(
        f'<li><a href="/blog/{o["slug"]}/">{o["h1"]}</a></li>' for o in [o for o in others if o["slug"] != a["slug"]][:3])
    body = f"""<section class="hero navy page-hero"><div class="container">
<div class="breadcrumb"><a href="/">Accueil</a> › <a href="/blog/">Blog</a> › {a['category']}</div>
<p class="kicker">{a['category']} · {date_fr(a['date'])} · {minutes} min de lecture</p>
<h1>{a['h1']}</h1>
<p class="lead">{a['excerpt']}</p>
</div>{{{{ROAD}}}}</section>

<section class="section"><div class="container article-grid">
<article class="prose article">
{a['content']}
</article>
<aside class="article-aside">
<div class="aside-box">
<h3>Besoin d'un chauffeur ?</h3>
<p>Minibus 12 places climatisé avec chauffeur, partout à Madagascar.</p>
<p class="price" style="font-size:26px"><small>à partir de</small>120 000 Ar<small>la journée en ville, carburant en plus</small></p>
<a class="btn btn-wa" style="width:100%" href="https://wa.me/{{{{WA}}}}" target="_blank" rel="noopener">{{{{ICON:chat}}}} Demander un devis</a>
<a class="aside-link" href="/tarifs/">Voir tous les tarifs →</a>
</div>
{('<div class="aside-box"><h3>À lire aussi</h3><ul class="aside-list">' + related + '</ul></div>') if related else ''}
</aside>
</div></section>
{{{{CTA}}}}"""
    meta = {"path": path, "title": a["title"], "description": a["description"], "nav": "blog",
            "crumbs": [("Blog", "/blog/"), (a["h1"], path)],
            "extra": [{"@type": "BlogPosting", "headline": a["h1"], "description": a["description"],
                       "datePublished": a["date"], "dateModified": a["date"], "inLanguage": "fr",
                       "mainEntityOfPage": SITE + path, "image": SITE + "/assets/img/og-image.png",
                       "author": {"@type": "Organization", "name": "LouWay Mada", "url": SITE + "/"},
                       "publisher": {"@id": SITE + "/#business"}}]}
    return path, page(meta, render(body))


def blog_index(arts):
    if arts:
        items = "".join(f"""<article class="post-row" data-cat="{a['category']}">
<p class="post-meta">{a['category']} · {date_fr(a['date'])}{' · <b>programmé</b>' if a['future'] else ''}</p>
<h2><a href="/blog/{a['slug']}/">{a['h1']}</a></h2>
<p>{a['excerpt']}</p>
<a class="post-more" href="/blog/{a['slug']}/">Lire l'article →</a>
</article>""" for a in arts)
    else:
        items = '<p class="lead">Les premiers articles arrivent bientôt : guides pratiques, budgets et récits de nos trajets.</p>'
    body = f"""<section class="hero navy page-hero"><div class="container">
<div class="breadcrumb"><a href="/">Accueil</a> › Blog</div>
<p class="kicker">Le carnet de route</p>
<h1>Actualités, aventures et conseils de route</h1>
<p class="lead">Les nouvelles de LouWay Mada, les récits de nos trajets sur les routes de Madagascar et nos conseils pratiques : prix, itinéraires, temps de trajet.</p>
</div>{{{{ROAD}}}}</section>
<section class="section"><div class="container"><div class="post-list">
<div class="blog-filters" role="group" aria-label="Filtrer par rubrique">
<button type="button" data-cat="" aria-pressed="true">Tout</button>
<button type="button" data-cat="Actualités" aria-pressed="false">Actualités</button>
<button type="button" data-cat="Aventures" aria-pressed="false">Aventures</button>
<button type="button" data-cat="Conseils" aria-pressed="false">Conseils</button>
</div>
{items}
<p class="lead blog-empty" hidden>Rien ici pour l'instant : les récits de nos premiers trajets arrivent bientôt.</p>
</div></div></section>
{{{{CTA}}}}"""
    meta = {"path": "/blog/", "title": "Blog : voyager à Madagascar avec chauffeur | LouWay Mada",
            "description": "Prix de location, itinéraires, temps de trajet et récits de voyage : les conseils de LouWay Mada pour circuler à Madagascar.",
            "nav": "blog", "crumb": "Blog"}
    return page(meta, render(body))


def build_blog(include_future):
    out_dir = ROOT / "blog"
    if out_dir.exists():
        shutil.rmtree(out_dir)
    arts = load_articles(include_future)
    urls = ["/blog/"]
    (out_dir).mkdir(parents=True)
    (out_dir / "index.html").write_text(blog_index(arts), encoding="utf-8")
    for a in arts:
        path, html = article_page(a, arts)
        f = ROOT / path.strip("/") / "index.html"
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(html, encoding="utf-8")
        if not a["future"]:
            urls.append(path)
        print("✓", path, "(programmé)" if a["future"] else "")
    return urls


def main():
    urls = []
    for src in sorted((ROOT / "_pages").glob("*.html")):
        raw = src.read_text(encoding="utf-8")
        m = re.match(r"<!--META (.*?) -->\n", raw, re.S)
        meta = json.loads(m.group(1))
        html = page(meta, render(raw[m.end():]))
        out = ROOT / meta["path"].strip("/") / "index.html" if meta["path"] != "/404/" else ROOT / "404.html"
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(html, encoding="utf-8")
        if meta["path"] != "/404/":
            urls.append(meta["path"])
        print("✓", meta["path"])
    urls += build_blog("--tout" in sys.argv)
    today = datetime.date.today().isoformat()
    sm = "".join(f"<url><loc>{SITE}{u}</loc><lastmod>{today}</lastmod></url>\n" for u in urls)
    (ROOT / "sitemap.xml").write_text(
        f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{sm}</urlset>\n',
        encoding="utf-8")
    bots = "".join(f"User-agent: {b}\nAllow: /\n\n" for b in
                   ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "ClaudeBot", "Claude-SearchBot", "Google-Extended"])
    (ROOT / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\n{bots}Sitemap: {SITE}/sitemap.xml\n", encoding="utf-8")
    (ROOT / "llms.txt").write_text(LLMS.format(SITE=SITE, PHONE=PHONE, PHONE2=PHONE2, EMAIL=EMAIL), encoding="utf-8")
    (ROOT / "CNAME").write_text("louwaymada.com\n", encoding="utf-8")
    print("✓ sitemap.xml, robots.txt, CNAME")


if __name__ == "__main__":
    main()
