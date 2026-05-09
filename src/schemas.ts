/**
 * Built-in extraction schemas.
 * Each schema is a prompt telling Claude exactly what JSON structure to return.
 * You can add your own here or pass a `customPrompt` in the request body.
 */

export type SchemaName = "krs" | "faktura" | "umowa" | "generic";

export const SCHEMAS: Record<SchemaName, string> = {
  // ─── KRS full extract ──────────────────────────────────────────────────────
  krs: `
Extract all data from this KRS (Krajowy Rejestr Sądowy) document.
Return ONLY valid JSON — no markdown fences, no explanation, no comments.

Use this exact structure (use null for missing fields, empty arrays [] for missing lists):
{
  "numer_krs": "string",
  "data_sporządzenia": "string",
  "forma_prawna": "string",
  "nazwa": "string",
  "regon": "string",
  "nip": "string",
  "siedziba": {
    "kraj": "string",
    "województwo": "string",
    "powiat": "string",
    "gmina": "string",
    "miejscowość": "string"
  },
  "adres": {
    "ulica": "string",
    "numer": "string",
    "lokal": "string",
    "kod_pocztowy": "string",
    "poczta": "string",
    "kraj": "string"
  },
  "email": "string",
  "www": "string",
  "adres_elektroniczny": "string",
  "kapitał_zakładowy": "string",
  "liczba_akcji": "number",
  "wartość_nominalna_akcji": "string",
  "czas_trwania": "string",
  "zarząd": [
    {
      "imię_nazwisko": "string",
      "funkcja": "string",
      "pesel": "string",
      "zawieszony": "boolean"
    }
  ],
  "rada_nadzorcza": [
    {
      "imię_nazwisko": "string",
      "pesel": "string"
    }
  ],
  "prokurenci": [
    {
      "imię_nazwisko": "string",
      "pesel": "string",
      "rodzaj_prokury": "string"
    }
  ],
  "oddziały": [
    {
      "firma_oddziału": "string",
      "siedziba": "string",
      "adres": "string"
    }
  ],
  "emisje_akcji": [
    {
      "seria": "string",
      "liczba": "number",
      "uprzywilejowanie": "string"
    }
  ],
  "połączenia": [
    {
      "okoliczność": "string",
      "opis": "string",
      "podmioty_przejęte": [
        {
          "nazwa": "string",
          "krs": "string",
          "regon": "string"
        }
      ]
    }
  ],
  "przedmiot_działalności": {
    "przeważający": "string",
    "pozostały": ["string"]
  },
  "historia_wpisów": [
    {
      "nr_wpisu": "number",
      "data": "string",
      "opis": "string"
    }
  ],
  "ostatni_wpis": {
    "nr": "number",
    "data": "string"
  }
}`,

  // ─── Invoice ───────────────────────────────────────────────────────────────
  faktura: `
Extract all data from this invoice document.
Return ONLY valid JSON — no markdown fences, no explanation, no comments.

{
  "numer_faktury": "string",
  "data_wystawienia": "string",
  "data_sprzedaży": "string",
  "termin_płatności": "string",
  "forma_płatności": "string",
  "numer_konta": "string",
  "sprzedawca": {
    "nazwa": "string",
    "nip": "string",
    "adres": "string",
    "email": "string",
    "telefon": "string"
  },
  "nabywca": {
    "nazwa": "string",
    "nip": "string",
    "adres": "string"
  },
  "pozycje": [
    {
      "lp": "number",
      "nazwa": "string",
      "jednostka": "string",
      "ilość": "number",
      "cena_netto": "number",
      "stawka_vat": "string",
      "wartość_netto": "number",
      "wartość_vat": "number",
      "wartość_brutto": "number"
    }
  ],
  "podsumowanie": {
    "suma_netto": "number",
    "suma_vat": "number",
    "suma_brutto": "number",
    "waluta": "string"
  },
  "uwagi": "string"
}`,

  // ─── Contract ──────────────────────────────────────────────────────────────
  umowa: `
Extract all data from this contract document.
Return ONLY valid JSON — no markdown fences, no explanation, no comments.

{
  "rodzaj_umowy": "string",
  "numer_umowy": "string",
  "data_zawarcia": "string",
  "miejsce_zawarcia": "string",
  "strony": [
    {
      "rola": "string",
      "nazwa": "string",
      "nip": "string",
      "krs": "string",
      "adres": "string",
      "reprezentant": "string",
      "podstawa_reprezentacji": "string"
    }
  ],
  "przedmiot_umowy": "string",
  "wartość": "string",
  "waluta": "string",
  "wynagrodzenie": "string",
  "warunki_płatności": "string",
  "termin_realizacji": "string",
  "data_wejścia_w_życie": "string",
  "data_zakończenia": "string",
  "okres_wypowiedzenia": "string",
  "kary_umowne": "string",
  "gwarancja": "string",
  "prawo_właściwe": "string",
  "sąd_właściwy": "string",
  "poufność": "string",
  "inne_postanowienia": ["string"]
}`,

  // ─── Generic fallback ──────────────────────────────────────────────────────
  generic: `
Analyze this document and extract all meaningful structured data from it.
Identify the document type automatically.
Return ONLY valid JSON — no markdown fences, no explanation, no comments.

Structure the output as:
{
  "document_type": "string — detected type (e.g. invoice, contract, KRS, report, etc.)",
  "language": "string — detected language",
  "date": "string — main document date if found",
  "title": "string — document title if found",
  "parties": [
    { "role": "string", "name": "string", "identifier": "string" }
  ],
  "key_fields": {
    "field_name": "value — include all important fields found"
  },
  "amounts": [
    { "label": "string", "value": "string", "currency": "string" }
  ],
  "dates": [
    { "label": "string", "value": "string" }
  ],
  "summary": "string — 2-3 sentence summary of the document"
}`,
};

export function getPrompt(
  schema: SchemaName | undefined,
  customPrompt: string | undefined
): string {
  if (customPrompt && customPrompt.trim().length > 0) {
    return (
      customPrompt.trim() +
      "\n\nReturn ONLY valid JSON. No markdown fences, no explanation."
    );
  }
  return SCHEMAS[schema ?? "generic"];
}
