# Transport catalog sources

The open vehicle data in `src/open-vehicle-catalog.mjs` is derived from
[VehiclesDB](https://github.com/vehiclesdb/vehiclesdb), version 2026.12.2,
distributed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Source data blob: `0a46e19c793a3e5169873b08c85bac323087aa6b`.

PARTFLOW groups car and van entries as cars, motorcycle and moped entries as
motorcycles, and trucks and buses as special equipment. Make/model names are
deduplicated and normalized, with existing PARTFLOW labels retained for
compatibility. The separate transport catalog includes supplemental common
construction and agricultural equipment models. Manufacturer references include
Caterpillar (cat.com), Komatsu (komatsu.com) and John Deere (deere.com).
The catalog is not a guarantee of exhaustive international or historical coverage.
