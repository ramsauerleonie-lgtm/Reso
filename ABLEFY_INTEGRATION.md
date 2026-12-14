# ABLEFY_INTEGRATION – RESO | Resonanz Valley

Stand der Anbindung an Ablefy (Verkauf von Programmen/Lizenzen) und was für die direkte Anbindung noch fehlt.

> **Es sind keine Ablefy-Endpunkte, Felder oder Signaturverfahren umgesetzt.** Die offizielle Dokumentation und ein Zugang liegen nicht vor; nichts davon wird erfunden. Bis dahin ist der Webhook gesperrt (`501`).

## 1. Heute (freigegeben in Phase 10: „neutral + manuell“)

Freischaltung gekaufter Programme ohne direkte Anbindung:
1. **Aktivierungscodes** (nur Erwachsene): `/admin/licenses` erzeugt Codes für ein Produkt; die Käufer:in löst ihn unter `/licenses` ein. Codes sind zufällig, gehasht gespeichert, ablaufend und rate-limitiert.
2. **Administrative Zuordnung:** Lizenz direkt einer Person oder Schule zuweisen (`/admin/licenses`, Recht `licenses.manage`).
3. **Testmodus** (nur Test-/Staging-Umgebungen, `PURCHASE_TEST_MODE=true`): fiktive Käufe mit Test-Adressen (`*.test`, `*.invalid`, `example.*`) durchlaufen dieselbe Verarbeitung wie echte – zum Prüfen von Zuordnung, Verlängerung und Widerruf. `npm run check:env` blockiert den Testmodus für Produktion.

## 2. Vorbereitete Schnittstelle

```
Ablefy  ──Webhook──▶  POST /api/webhooks/purchases/ablefy
                         │  Adapter: Echtheit prüfen + in neutrales Format übersetzen
                         ▼
                      ingest_purchase_event (Datenbank, Service-Rolle)
                         │  Doppelerkennung · Produktzuordnung · Lizenz anlegen/verlängern/widerrufen
                         ▼
                      purchase_events (Protokoll, E-Mail maskiert) · Benachrichtigung an die Person
```

- **Neutrales Ereignis** (`src/lib/integrations/purchases.ts`, Zod-geprüft): `externalId` (eindeutig, für Doppelerkennung), `eventType` (`purchase` · `renewal` · `refund` · `cancellation` · `expiry`), `productRef`, `purchaseRef`, `email` (Käufer:in), optional `occurredAt`, `months`.
- **Adapter-Vertrag** `PurchaseAdapter.verifyAndParse(request)`: prüft die Echtheit (z. B. Signatur mit serverseitigem Geheimnis, konstante Zeit) und liefert Ereignisse oder `null` (→ `401`). Registrierung in `ADAPTERS` in derselben Datei – derzeit leer.
- **Produktzuordnung:** Je Produkt die Ablefy-Produktkennung im Feld `ablefy_product_ref` pflegen (`/admin/integrations`). Unbekannte Kennungen landen im Protokoll mit Status „Fehler“.
- **Zuordnung zur Person:** über die **bestätigte** E-Mail eines Erwachsenenkontos (nicht Demo). Ohne passendes Konto: „wartet auf Konto“; nach Registrierung und Bestätigung übernimmt die Person den Kauf unter `/licenses` („Käufe übernehmen“). Die E-Mail wird danach gelöscht und im Protokoll maskiert.
- **Wirkung:** Kauf → Lizenz mit der Standardlaufzeit des Produkts · Verlängerung → ab dem späteren Zeitpunkt (Ende/heute) · Rückerstattung → Widerruf · Ablauf → Ende · Kündigung → nur protokolliert (Zugang bis Laufzeitende).
- **Protokoll und Nacharbeit:** `/admin/integrations` zeigt alle Ereignisse; „Erneut versuchen“ bzw. „Ignorieren“ (protokolliert).

## 3. Was für die direkte Anbindung benötigt wird

Von Ablefy bzw. der Organisation bereitzustellen:
- [ ] Offizielle Dokumentation der Webhooks/API: Ereignisarten, Felder (Produkt-, Bestell-, Kunden-ID, E-Mail, Zeitpunkte, Laufzeiten, Abo-Status), Wiederholversuche, Reihenfolge.
- [ ] **Verfahren zur Echtheitsprüfung** (Signatur, Geheimnis, Algorithmus, Zeitstempel/Replay-Schutz) – ohne dokumentierte Prüfung wird kein Adapter aktiviert.
- [ ] Test-/Sandbox-Zugang und Beispiel-Ereignisse.
- [ ] Liste der Ablefy-Produktkennungen je RESO-Produkt.
- [ ] AV-Vertrag und Klärung, welche Daten Ablefy übermittelt (Datenminimierung: nur E-Mail + Produkt + Ereignis).

Umsetzung danach (Aufwand gering, da Verarbeitung fertig):
1. Adapter `src/lib/integrations/ablefy.ts` nach Doku: Signatur prüfen, Felder auf das neutrale Format abbilden.
2. Geheimnis als serverseitige Variable (z. B. `ABLEFY_WEBHOOK_SECRET`, nie `NEXT_PUBLIC_`), in `.env.example` und `scripts/check-env.mjs` ergänzen.
3. In `ADAPTERS` registrieren; Unit-Tests mit den offiziellen Beispiel-Ereignissen (gültige/ungültige Signatur, Doppelzustellung, unbekanntes Produkt).
4. Webhook-Adresse in Ablefy eintragen: `https://<domain>/api/webhooks/purchases/ablefy`.
5. Testmodus und Codes bleiben als Rückfall.
