# NFC card reading (MRT Pass & Rapid Pass)

## What D-Metro does

```
NfcAdapter.enableReaderMode(FLAG_READER_NFC_F)          modules/dmetro-nfc (Kotlin)
   └─ NfcF.transceive(Read Without Encryption, 0x220F, blocks 0–9, then 10–19)
        └─ raw 16-byte blocks (hex) ─► JS event "onCardRead"
                                         └─ src/core/felica.ts  buildCardReport()  (unit tested)
```

- **Command:** `[len] 06 [IDm×8] 01 0F 22 [n] (80 b)…` — one service (0x220F, little-endian), 2-byte block-list elements.
- **Response:** `[len] 07 [IDm×8] [status1] [status2] [n] [16×n bytes]`. Non-zero status flags → window ignored.
- **Block layout** (one transaction per block, newest first):

| Bytes | Meaning |
|---|---|
| 0–3 | Header → transaction type (`08 52 10 00` metro trip; `1D 60 02 01` MRT Pass top-up; `42 60 02 00` Rapid Pass top-up; `08 D2 20 00` / `42 D6 30 00` Hatirjheel bus) |
| 4–6 | 24-bit big-endian timestamp: year offset bits 17–21, month 13–16, day 8–12, hour 3–7 (no minutes) |
| 8 | Entry station code |
| 10 | Exit station code |
| 11–13 | Balance after the transaction, 24-bit little-endian, whole taka |

- **Amount** of each transaction = its balance − the next-older balance (negative = fare, positive = top-up).
- **Card type** is inferred from top-up headers when present; otherwise "Transit card".

## What it does not do

- No authentication, no keys, no access to protected services, no writes. The service's attribute bits (`0b001111`) mark it read-only *without* authentication, so this is the card's public data — the same data any reader app shows.
- No network: card data never leaves the phone. On screen the card number is masked (`•••• 2233`).
- A scanned balance is shown as **"Last scan · 5 min ago"** — the balance stored on the card at that moment. It is never shown as a live account balance; online top-ups waiting for AVM activation are not visible on the card until activated.
- A typed balance is shown as **"Entered by you"**.

## Compatibility

Requires Android with NFC **and** NFC-F (FeliCa) support. Most mid/high-range phones have it; some budget models only support NFC-A/B. When unsupported, the Cards tab says so and offers manual balance notes. iOS is out of scope for this Android-first release (Core NFC supports FeliCa; a Swift module could be added).

## Hardware test checklist (Phase 8)

Run on at least: one Samsung (One UI), one Xiaomi/Redmi (HyperOS), one Pixel or Motorola, one budget phone.

- [ ] MRT Pass and Rapid Pass both read; balance matches the station AVM display.
- [ ] Trip entries show correct entry/exit stations; a top-up shows `+৳…`.
- [ ] Moving the card away mid-read → "Card moved away" message, no crash.
- [ ] A bank/NFC-A card → "not a FeliCa transit card".
- [ ] NFC switched off → banner with a button to NFC settings.
- [ ] App backgrounded during scan → reader mode released (no lingering NFC capture).
- [ ] Low-balance notification fires below the threshold.

Credit: the protocol facts were cross-checked against the GPL-3.0 project MRT Buddy (aniruddha-adhikary/mrt-buddy) and others; D-Metro's implementation is independent.
