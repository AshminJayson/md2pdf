# Page break behaviour

Blocks shorter than 85% of a page are kept whole; taller ones stay splittable so
they do not strand a mostly-empty page ahead of themselves.

## Filler so the next heading lands near a page foot

Filler text exists so that the heading below lands near the foot of a page. It
needs enough length to push the following block across a boundary, and enough
variation that the extracted text is easy to locate when inspecting the result.
It says nothing of consequence, and is repeated several times over to occupy the
remainder of this page.

Filler text exists so that the heading below lands near the foot of a page. It
needs enough length to push the following block across a boundary, and enough
variation that the extracted text is easy to locate when inspecting the result.
It says nothing of consequence, and is repeated several times over to occupy the
remainder of this page.

Filler text exists so that the heading below lands near the foot of a page. It
needs enough length to push the following block across a boundary, and enough
variation that the extracted text is easy to locate when inspecting the result.
It says nothing of consequence, and is repeated several times over to occupy the
remainder of this page.

Filler text exists so that the heading below lands near the foot of a page. It
needs enough length to push the following block across a boundary, and enough
variation that the extracted text is easy to locate when inspecting the result.
It says nothing of consequence, and is repeated several times over to occupy the
remainder of this page.

## This heading must not be the last thing on its page

The paragraph belonging to a heading must travel with it. If this sentence
appears on a different page from its heading, `break-after: avoid` failed.

## A short code block that must not split

```python
def screen(document, reference):
    """Return a Verdict for one document against the reference set."""
    entities = extract(document)
    hits = [e for e in entities if reference.contains(e)]
    return Verdict(matched=bool(hits), score=score(hits))
```

## A code block taller than one page — must stay splittable

Keeping this whole is impossible, so it must be allowed to break rather than
pushed to a fresh page and split anyway.

```python
# line 001 - a deliberately tall block to exceed one printed page
# line 002
# line 003
# line 004
# line 005
# line 006
# line 007
# line 008
# line 009
# line 010
# line 011
# line 012
# line 013
# line 014
# line 015
# line 016
# line 017
# line 018
# line 019
# line 020
# line 021
# line 022
# line 023
# line 024
# line 025
# line 026
# line 027
# line 028
# line 029
# line 030
# line 031
# line 032
# line 033
# line 034
# line 035
# line 036
# line 037
# line 038
# line 039
# line 040
# line 041
# line 042
# line 043
# line 044
# line 045
# line 046
# line 047
# line 048
# line 049
# line 050
# line 051
# line 052
# line 053
# line 054
# line 055
# line 056
# line 057
# line 058
# line 059
# line 060
# line 061
# line 062
# line 063
# line 064
# line 065
# line 066
# line 067
# line 068
# line 069
# line 070
```

## Orphans and widows

A paragraph must never leave a single line stranded at the bottom of a page or
carry a single line onto the next. This paragraph exists to be pushed around by
the preceding block so that the three-line minimum can be observed in the output.
It needs to be long enough that its wrapping actually crosses a page boundary in
at least one render, which is why it continues for several more clauses than a
reader would otherwise tolerate in a test fixture.
