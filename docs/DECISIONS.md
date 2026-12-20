# Design decisions

Short records of why compactshelf is shaped the way it is. Newest
decisions keep the same form: what was decided, and why.

## Data lives in memory, on purpose

The sample resets when the server restarts. That is a feature of a
work sample: anyone can break it and put it back. Persistence belongs
to the full system this is modelled on. If a database is ever added
here, it comes together with a designed reset, never instead of one.
The Workers-side candidate is D1, and the order is settled: publish
first, read the reaction, then decide on persistence.

## No accounts, no permissions

A work sample is not a service. The write endpoints are open so the
sample can be tried end to end. Adding login would add a security
surface and a maintenance duty that a sample should not carry.

## The MCP server is read-only

An AI assistant may look parts up; it may not change the shelf.
Read-only keeps the trust question small: the worst case is a wrong
answer, never a wrong write.

## BOM relations are code, not data

The parent/child relations live in `server/data.ts`, next to the
sample parts. Import and export deliberately carry part rows only:
a shelf a visitor imports has no relations of its own, and the
lineage map answers for the sample's two assemblies. Making
relations importable data would turn a parts list into a small
graph editor — a different, larger sample. If a real user ever
needs their own relations, that is the signal to revisit this.

## One shared shelf on Workers

Since 2026-12-20 the deployed demo keeps its shelf in one Durable
Object, and the MCP tools are served over HTTP from that same
object (POST /mcp). An outside review pointed out that the signboard
("on Cloudflare Workers, ask it with an AI") was not what a visitor
could actually touch: per-isolate memory meant two visitors could
see different shelves, and the MCP server only ran next to a clone.
One object fixes both: the screen, the API and the AI share a single
state. The object holds the shelf in memory only — nothing is
written to storage, so the persistence decision above (publish,
read the reaction, then decide) still stands. Because reset is off
on the demo, the object books an alarm on every write and restores
the seed shelf 30 minutes after the last one: a shared shelf that
anyone can rearrange has to be able to put itself back.

## History is stored as facts, not sentences

History entries keep the part code, the status number and the count,
never a rendered sentence. The sentence is built at display time, in
the language on screen, so switching languages re-renders the past
too. (2026-12-19)

## Phase C is a separate package

Shelf-layout editing and site maps, if they are ever built, ship as a
separately licensed package. The MIT core never grows a paywall, and
the free shelf stays complete without it.

## The sample does not outgrow the full system

Authentication, photo similarity search and measurement stay out —
not because they are hard here, but because they are the full
system's seat. A sample that quietly becomes the product serves
neither.

## Colour is a sign for status only

Colour appears on data and status, never as decoration and never as
a browser-default control colour. If a screen needs colour to be
understood, the shape is wrong first.

