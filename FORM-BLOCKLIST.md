# Inquiry keyword filter

Managed privately at https://fatmouthmedia.com/portal/ → Keyword blocklist.

The initial list is empty. Literal words/phrases match without case sensitivity, with Unicode/whitespace normalization and word boundaries. Visitor text is checked after the existing security gate and before delivery. Matching items are durably retained in the private Quarantine for seven days, without notifications. Removing a phrase never replays a quarantined inquiry.

Clear items pass to the existing delivery code with the original request/payload, destinations and deduplication. Service failure preserves existing delivery (privacy-safe warning only); a known match that cannot be saved returns a retry response. No third-party embedded form is intercepted.

No live or local form submissions or delivery tests are permitted. Use builds, source/binding comparison and GET/HEAD checks only.
