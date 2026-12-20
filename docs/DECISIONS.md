# Design decisions

Short records of why compactshelf is shaped the way it is. Newest
decisions keep the same form: what was decided, and why.

## Data lives in memory, on purpose

The sample resets when the server restarts. That is a feature of a
work sample: anyone can break it and put it back. Persistence belongs
to the full system this is modelled on. If a database is ever added
here, it comes together with a designed reset, never instead of one.

## No accounts, no permissions

A work sample is not a service. The write endpoints are open so the
sample can be tried end to end. Adding login would add a security
surface and a maintenance duty that a sample should not carry.

## The MCP server is read-only

An AI assistant may look parts up; it may not change the shelf.
Read-only keeps the trust question small: the worst case is a wrong
answer, never a wrong write.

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

## Against Rams' ten principles

This shelf, checked against Dieter Rams' ten principles — written as
what the shelf does, not as the principles' wording.

| Principle | In this shelf |
| --- | --- |
| Innovative | The novelty is the combination: shelf, lineage and an AI-facing read port in one small tool |
| Useful | Three jobs only: find a part, advance its status, see where it sits |
| Aesthetic | Ink, paper, and status colour only. Frames whisper |
| Understandable | Status is a coloured dot plus its word. The first screen tells the current state |
| Unobtrusive | No decorative colour, no extra buttons, no big headlines |
| Honest | What it cannot do is written in the README. It never hides that it is a sample |
| Long-lasting | Three runtime dependencies. No framework fashion |
| Thorough | Focus shapes, measured numbers, edge behaviour pinned by tests |
| Environmentally friendly | About 47 KB over the wire. A small server that resets to the sample on restart |
| As little design as possible | Remove before adding. The list of what is left out is published, with reasons |
