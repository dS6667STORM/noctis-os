NOCTIS OS — MANGA + GAMES INTEGRATION
====================================

Base project
------------
This package is based on the supplied Noctis-OS.zip archive.

Integrated apps
---------------
1. Noctis Manga
   - Integrated as a native Noctis desktop app.
   - Includes the supplied manga UI, search, genres, saved titles, chapter lookup,
     and reader.
   - Catalog data and chapter/page data are fetched from the services configured
     in the supplied manga app.
   - The general catalog excludes titles explicitly marked with mature ratings.

2. Noctis Games
   - Integrated as a native Noctis desktop app.
   - Reads the supplied game catalog sources and the supplied CDN file mapping.
   - Includes a general-audience selection from those catalogs, with search,
     category filters, cover art where available, and an in-app player.
   - Games and catalog data require an internet connection. Individual game
     sources may refuse iframe embedding; the player includes an Open Source
     action for those cases.

Where to open
-------------
Open the Noctis OS desktop, then use the Start / All Apps launcher and search
for "Noctis Manga" or "Noctis Games". Both apps are registered in the desktop
app registry and can be launched as desktop windows.

Files changed
-------------
- assets/desktop/apps.js
- assets/noctis.js (desktop asset cache version)
- index.html (loader cache version)
- apps/noctis-manga/index.html (standalone integrated manga source)
- cdn-files.json (trimmed CDN mapping for the included game selection)

Validation
----------
- JavaScript syntax checks passed for the desktop app bundle.
- JavaScript syntax checks passed for the embedded Games app.
- JavaScript syntax checks passed for the Manga app.
- A live browser launch test could not be completed in this environment because
  the browser runtime blocks local/file URLs. External catalog/game embedding
  still depends on the remote providers and deployment origin.
