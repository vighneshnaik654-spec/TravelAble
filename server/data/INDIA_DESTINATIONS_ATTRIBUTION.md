# Indian Tourist Places & Hotels Open Data Attribution

This project includes open geographic datasets for India:

1. **GeoNames India Gazetteer (`IN.zip`)**
   - Source: https://download.geonames.org/export/dump/
   - License: [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/)
   - Used for Indian tourist landmarks (temples, forts, palaces, monuments, museums, waterfalls, lakes, parks, beaches, mountain passes, hills/peaks) and 4,572 Indian hotel/resort coordinates in `india-hotels.json`.

2. **Wikidata**
   - Source: https://www.wikidata.org/
   - License: [CC0 1.0 Universal (Public Domain Dedication)](https://creativecommons.org/publicdomain/zero/1.0/)
   - Used for notable Indian palaces, forts, beaches, archaeological sites, religious monuments, and Wikimedia Commons image links in `india-destinations.json`.

3. **OpenStreetMap Overpass API (on-demand nearby hotels & restaurants)**
   - Source: https://www.openstreetmap.org/copyright
   - License: [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/)
   - Used at runtime (with MongoDB caching) to fetch nearby hotels and restaurants within 5 km of any destination.

Accessibility features are not included in GeoNames records and are only populated when explicitly mapped in OpenStreetMap or the demo catalog.
