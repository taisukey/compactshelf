# Security

compactshelf is a work sample with fictional data only. It has no
authentication, and its write endpoints are open by
design so anyone can try the sample. On the public demo, import and
reset are turned off (see the README's Limitations). Do not deploy it
with real data, and do not add real data to it.

If you find a security problem in the code itself, please write to
info@studiotico.com instead of opening a public issue. Support is
best-effort, with no promise of a reply date.

Spreadsheet files: exported CSV cells that begin with =, +, - or @
are prefixed with a quote so a spreadsheet cannot run them as
formulas, and XLSX cells are written as plain strings, never as
formulas. Import accepts at most 200 rows and validates every row
before anything is replaced.
