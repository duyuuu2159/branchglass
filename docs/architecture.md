# Why both paths and spans?

A pointer describes a **step**, not a line in the input. Suppose the old order is [discard, a, b] and the new order [b, a]. Removing index 0 changes the position of b from 2 to 1. A valid patch then moves index 1 to 0. A link into the original file still has to find index 2.

## Data model

`src/tree.js` scans JSON with a cursor. Double-quoted tokens are decoded individually by the native string parser; keys are checked *after* decoding. Objects have null prototypes. Numeric leaves hold the original JSON number token. A serializer writes these tokens verbatim and quotes other strings. No evaluation, coercion of IDs to numbers or implicit case normalization occurs.

The optional fourth argument `review(beforeText, afterText, field, true)` enables value ranges. While parsing, a weak map associates each container with the half-open ranges of its immediate child values, counted in UTF-16 units, plus one root range per side. Ranges include string quotes but not surrounding spaces. The browser passes its textarea values, so ranges use the editor's newline normalization. A change carries only the two relevant ranges, one of which may be absent for adds or removes. The navigation map is not in the exported patches.

## Record alignment

1. In each nonempty pair of record arrays, collect identity tokens with their type preserved. Reject a missing, non-string/non-number or repeated token on either side. The fallback path is surfaced, never silently guessed.
2. Map each original identity to its source index. Remove vanished records in descending order from a temporary list of IDs.
3. Process the desired IDs left to right. New records are inserted. An existing record is moved to the next target position if needed. At step i the prefix [0, i) is already correct, so a move can never disturb it. Compare the matched pair recursively **at the target path**, using the original indices for source spans.
4. All remaining IDs are wanted, and every target is unique. At completion none can be left over. This is deterministic, not a minimum-edit or minimum-move solver.

Looking up IDs and inserting into the temporary list can cost quadratic time in the length of a matched array. The 2,500-entry bound is local to this optimization. Other arrays use positional comparison with descending tail removal or ascending append. Global limits on changes and aggregate paths bound output growth. They are guardrails, not a promise of fixed latency.

## Reversibility

Inverting a sequence reverses the operation order, swaps add/remove, replaces with the previous value, and swaps the endpoints of each move. Array removal uses the position before removal; insertion uses the post-removal position. The limited interpreter works on a copy and never aliases mutable operation values. Both directions must agree under structural equality before a review is returned. This is not a validator or runner for arbitrary third-party patches.

The test suite checks 1,200 deterministic record-array edits and 1,500 other pairs using a second replay implementation based on ordinary JavaScript values and small integers. Separate tests exercise numbers outside that oracle's range. Browser tests verify the strings actually downloaded and jump through a moved record to the exact original selection.

## Local handling

The app does not send network requests or write to persistent browser storage. It processes files in memory and downloads only on explicit action. Source text is inserted with text nodes, not interpreted as markup. Review pages escape all document values and include no scripts or external resources. An exported HTML report or a reverse patch may still reveal deleted data. Treat the files as confidential when comparing confidential inputs.
