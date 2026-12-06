# Isolated QA experiment (not a delivery)

WebKit issue 218086 documents blocked parent-installed event listeners on a sandboxed srcdoc without allow-scripts. Diagnostic run 47680595770 matches: focused copy button, no delivered events, no clipboard write, blank status. Test the documented workaround only on this QA branch: sandbox allow-scripts plus a restrictive CSP in the trusted static srcdoc, with script-src 'none' and no network/embedded frame/form/object permissions. Existing buttons and clipboard checks are unchanged; add explicit inline-script/handler denial probes. No external/untrusted HTML is embedded. The runtime manifest is deliberately left at the approved baseline because this is an isolated source experiment, not an installable DRA payload. Do not deploy this branch. Only after the tests pass, produce a versioned candidate with regenerated hashes, updated sandbox assertions and full QA. No design change.

Reference: https://bugs.webkit.org/show_bug.cgi?id=218086
