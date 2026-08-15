# Remaining GFM features

## Footnotes

GitHub renders them, so the tool does too.[^1] A second reference follows
here.[^longnote]

[^1]: The first footnote.
[^longnote]: A footnote with multiple blocks.

    Including an indented paragraph.

## Strikethrough in awkward positions

### ~~Missing tile purge endpoint~~ — added in 4.2

| Removed fields | Status | Notes |
|---|---|---|
| ~~`locale`~~ ~~`zone`~~ ~~`legacy`~~ | -- | **Removed.** Sending them now returns `422` (unknown field). |

## Autolinks

Bare URL: https://example.com/project/overview?id=skyline-ingest

Angle form: <https://github.com/anthropics/claude-code>

Email: <security@example.com>

## Math is off by default

Without `--math`, these stay literal, which is what shell-heavy documents need:

The variable $HOME expands to the home directory, and $? holds the exit code.
A price range of $5 to $10 must not become math either.

With `--math`, $E = mc^2$ and the block below would render.

$$
\int_0^\infty e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}
$$

## Escapes

\*not emphasis\*, \_not emphasis\_, \# not a heading, \| not a cell divider.

Backslash at line end is a hard break:\
this is the next line.

## HTML entities

&amp; &lt; &gt; &quot; &copy; &mdash; &hellip; &nbsp; &#8594;
