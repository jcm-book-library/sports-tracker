"""Build the GitHub Pages copies from the app sources.

index.html            <- apps/hub/index.html (home page listing every competition)
a-league/index.html   <- apps/team-match/index.html (A-League)
world-cup/index.html  <- apps/tournament/index.html (Rugby League World Cup)
formula-e/index.html  <- apps/race/index.html (Formula E; data in Supabase, schema formula_e)
cricket/index.html    <- apps/cricket/index.html (Big Bash League; data in Supabase, seed data in cricket/bbl-seed.json)
Each app folder has its own manifest.webmanifest and its own icons/ (made by tools/make_icons.py), so it can be saved to a phone
home screen on its own and is easy to tell apart in tabs and sidebars. The hub uses the shared star icons in /icons.


The app sources are the claude.ai artifact sources: page content only, no <html>/<head>.
GitHub Pages needs a full document, plus the manifest and icons so a phone can save it as an app.
Run after every change to the app:  python3 tools/build_pages.py
"""
from pathlib import Path

root = Path(__file__).resolve().parent.parent
HEAD = """<!doctype html>
<html lang="en-AU">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="@THEME@">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="@TITLE@">
<link rel="manifest" href="manifest.webmanifest">
@FAVICON@<link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>
</head>
<body>
<!-- Built from @SRC@ by tools/build_pages.py. Edit the source, not this file. -->
"""
for src, out, title, up, theme in [("apps/hub/index.html", "index.html", "Sports", "", "#16141f"),
                                   ("apps/team-match/index.html", "a-league/index.html", "A-League", "../", "#2121b8"),
                                   ("apps/tournament/index.html", "world-cup/index.html", "World Cup", "../", "#061633"),
                                   ("apps/race/index.html", "formula-e/index.html", "Formula E", "../", "#13171e"),
                                   ("apps/cricket/index.html", "cricket/index.html", "Big Bash", "../", "#000000"),
                                   ("apps/sports-hub/index.html", "sports-hub/index.html", "Sports Hub", "../", "#c9cdd3")]:
    app = (root / src).read_text(encoding="utf-8")
    fav = '<link rel="icon" type="image/png" sizes="32x32" href="icons/favicon-32.png">\n' if (root / out).parent.joinpath("icons", "favicon-32.png").exists() else ""
    head = HEAD.replace("@FAVICON@", fav).replace("@TITLE@", title).replace("@UP@", up).replace("@SRC@", src).replace("@THEME@", theme)
    (root / out).parent.mkdir(parents=True, exist_ok=True)
    (root / out).write_text(head + app + "\n</body>\n</html>\n", encoding="utf-8")
    print("wrote", out)

# The Sports Hub's extra files, copied as they are.
for f in ("bbl.js", "bbl-wrap.js", "football-games.js", "football.js", "roundup.js", "flags.js", "motor.js", "home.js", "insights.js", "sw.js"):
    (root / "sports-hub" / f).write_bytes((root / "apps/sports-hub" / f).read_bytes())
    print("copied sports-hub/" + f)
