# pdf-to-json-api

REST API pobierające PDF z adresu URL i zwracające ustrukturyzowany JSON dzięki modelowi Claude.

## Szybki start

```bash
# 1. Instalacja zależności
npm install

# 2. Konfiguracja środowiska
cp .env.example .env
# Edytuj .env i ustaw ANTHROPIC_API_KEY

# 3. Tryb deweloperski (automatyczny restart przy zmianach)
npm run dev

# 4. Zbudowanie i uruchomienie produkcyjne
npm run build
npm start
```

## Dokumentacja API

### `POST /extract`

Pobiera PDF z podanego URL i zwraca ustrukturyzowany JSON.

**Treść żądania (JSON)**

| Pole | Typ | Wymagane | Opis |
|---|---|---|---|
| `url` | `string` | tak | Adres URL pliku PDF |
| `schema` | `"krs" \| "faktura" \| "umowa" \| "generic"` | nie | Wbudowany schemat ekstrakcji (domyślnie: `generic`) |
| `customPrompt` | `string` | nie | Własny prompt ekstrakcji (nadpisuje `schema`) |
| `model` | `string` | nie | Model Claude (domyślnie: `claude-sonnet-4-20250514`) |
| `includeRaw` | `boolean` | nie | Dołączenie surowej odpowiedzi Claude w odpowiedzi API (domyślnie: `false`) |

**Przykład — ekstrakcja KRS**

```bash
curl -X POST http://localhost:3000/extract \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://example.com/krs_orlen.pdf",
    "schema": "krs"
  }'
```

**Przykład — własny prompt**

```bash
curl -X POST http://localhost:3000/extract \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://example.com/report.pdf",
    "customPrompt": "Extract all financial figures with labels. Return as { \"figures\": [{ \"label\": \"\", \"value\": \"\", \"currency\": \"\" }] }"
  }'
```

**Odpowiedź przy powodzeniu**

```json
{
  "ok": true,
  "data": {
    "numer_krs": "0000028860",
    "nazwa": "ORLEN SPÓŁKA AKCYJNA",
    "nip": "7740001454",
    ...
  },
  "meta": {
    "source_url": "https://example.com/krs_orlen.pdf",
    "schema": "krs",
    "model": "claude-sonnet-4-20250514",
    "pdf_size_bytes": 524288,
    "usage": {
      "input_tokens": 12400,
      "output_tokens": 850
    }
  }
}
```

**Odpowiedź przy błędzie**

```json
{
  "ok": false,
  "error": "PDF exceeds size limit of 50 MB"
}
```

---

### `GET /schemas`

Zwraca nazwy dostępnych wbudowanych schematów.

```bash
curl http://localhost:3000/schemas
```

---

### `GET /health`

```bash
curl http://localhost:3000/health
```

---

## Postman

Upewnij się, że serwer działa (`npm run dev` lub `npm start`). Domyślny adres bazowy: `http://localhost:3000`.

**Uwaga:** API nie udostępnia osobnego endpointu typu „pobierz PDF”. Serwer sam pobiera plik PDF z publicznego adresu URL — podajesz go w polu `url` w żądaniu **POST `/extract`**. Poniżej: jak ustawić **extract** oraz proste żądania **GET** w Postman.

### POST `/extract` (ekstrakcja JSON z PDF)

1. **New** → utwórz żądanie.
2. Metoda: **POST**.
3. Pole adresu: `http://localhost:3000/extract` (lub inny host/port, jeśli zmieniono `PORT`).
4. Zakładka **Headers**: dodaj `Content-Type` = `application/json` (Postman często ustawi to sam po wyborze Body → raw → JSON).
5. Zakładka **Body** → **raw** → z listy wybierz **JSON**.
6. Wklej przykładową treść (podmień `url` na działający link do pliku PDF):

```json
{
  "url": "https://example.com/dokument.pdf",
  "schema": "krs"
}
```

7. Kliknij **Send**. W odpowiedzi powinny pojawić się pola `ok`, `data` oraz `meta`.

Opcjonalnie w tym samym body możesz użyć `"schema": "generic"`, `"faktura"`, `"umowa"` albo pola `"customPrompt"` zgodnie z tabelą powyżej.

### GET `/health` i GET `/schemas`

1. Metoda: **GET**.
2. Adres: `http://localhost:3000/health` lub `http://localhost:3000/schemas`.
3. Body pozostaw puste — **Send**.

`GET /health` służy do sprawdzenia, czy serwer odpowiada. `GET /schemas` zwraca podgląd wbudowanych schematów (bez wysyłania PDF).

---

## Wbudowane schematy

| Nazwa | Opis |
|---|---|
| `krs` | Pełna ekstrakcja KRS: dane spółki, zarząd, rada nadzorcza, prokurenci, oddziały, połączenia, emisje akcji |
| `faktura` | Faktura: strony, pozycje, sumy, dane płatności |
| `umowa` | Umowa: strony, przedmiot, wartość, daty, warunki, prawo właściwe |
| `generic` | Automatyczne rozpoznanie typu dokumentu i ekstrakcja istotnych pól |

## Dodawanie własnych schematów

Edytuj `src/schemas.ts` i dodaj nowy wpis do obiektu `SCHEMAS`:

```typescript
export const SCHEMAS = {
  // ... istniejące schematy ...

  my_schema: `
Extract data from this document and return ONLY valid JSON:
{
  "field1": "string",
  "field2": "number"
}
`,
};
```

Następnie zaktualizuj typ `SchemaName` w sposób zgodny z nową nazwą.

## Zmienne środowiskowe

| Zmienna | Domyślnie | Opis |
|---|---|---|
| `ANTHROPIC_API_KEY` | — | **Wymagane.** Klucz API Claude |
| `PORT` | `3000` | Port HTTP |
| `NODE_ENV` | `development` | Środowisko uruchomienia |
| `MAX_PDF_SIZE_MB` | `50` | Maksymalny rozmiar pliku PDF (MB) |
| `REQUEST_TIMEOUT_MS` | `120000` | Limit czasu pobierania (ms) |
