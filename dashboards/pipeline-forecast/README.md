# Pipeline a forecast licencí

Dashboard pro jednání s investory: kumulativní náběh MRR po kvartálech, náběh proti stropu po dealech a pipeline podle fáze dealu. CZ / EN.
Statická stránka (`public/`) a Netlify funkce (`netlify/functions/data.mjs`), která při každém otevření přečte z Notionu databáze Initiatives a Forecast licencí. Žádná data z CRM nejsou v repozitáři.

Vstupy se nastavují v Notionu na stránce „Pipeline a forecast licencí“ (sekce ⚙️ Nastavení forecastu).

## Proměnné prostředí v Netlify
- `NOTION_TOKEN` — token Notion integrace jen pro čtení, nasdílené na databáze Initiatives a Forecast licencí
- `DASH_KEY` — náhodný klíč; stránka se otevírá jako `https://<web>/?key=<DASH_KEY>` (volitelně `&lang=en`)
- `FORECAST_DB_ID`, `INITIATIVES_DB_ID` — jen pokud se databáze změní (výchozí hodnoty jsou ve funkci)

## Nasazení
Netlify site s base directory `dashboards/pipeline-forecast`, nebo ručně z této složky:

```bash
npx netlify-cli deploy --prod --dir public --functions netlify/functions
```

## Vložení do Notionu
`/embed` s adresou včetně `?key=…`. Stránka jde vložit do rámečku jen na doménách Notionu (`netlify.toml`).
