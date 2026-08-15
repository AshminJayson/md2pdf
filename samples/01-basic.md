---
title: Frontmatter is stripped, not rendered
name: skill-metadata-shaped
description: The corpus uses frontmatter for agent-skill metadata, not documents.
metadata:
  version: 0.22.5
  openclaw:
    category: productivity
---

# Basic markdown

The frontmatter above is agent-skill metadata with a nested mapping. It must be
stripped entirely, and its `title:` must **not** become the PDF title — that
comes from this H1.

## Second level

### Third level

#### Fourth level

##### Fifth level

###### Sixth level

## Emphasis and inline

*italic*, **bold**, ***both***, ~~strikethrough~~, `inline code`, and a
[link to a heading](#second-level) plus an [external link](https://github.com).

Autolink: <https://github.com/anthropics/claude-code>

## Setext headings
=================

A `---` line after a paragraph is an H2, not a horizontal rule.

Setext level two
----------------

## Horizontal rule

A rule needs a blank line before it:

---

## Blockquote

> A single-level quote.
>
> > And a nested one.

## Long unbreakable tokens

Paths and URLs offer no break opportunity:
`/home/user/workspace/acme/example-dashboard/docs/architecture/specs/2026-05-11-trainings-draft-publish-design.md`
and https://console.aws.amazon.com/cloudwatch/home?region=ap-south-1#logsV2:log-groups/log-group/$252Faws$252Feks$252Fskyline-prod$252Fcluster

## Hard line break

First line ends with two spaces  
so this is a new line in the same paragraph.
