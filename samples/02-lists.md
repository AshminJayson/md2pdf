# Lists

## List with no blank line before it

CommonMark treats this as a list. Pandoc's markdown dialect needs
`+lists_without_preceding_blankline` to agree.
- first item
- second item
- third item

## Nesting past three levels

- Level 1
  - Level 2
    - Level 3
      - Level 4
        - Level 5
          - Level 6 still needs a distinct marker and indent

## Ordered, and mixed

1. Configure the gateway
2. Deploy the service
   1. Build the image
   2. Push to ECR
      1. Tag with the commit SHA
      2. Scan for CVEs
   3. Roll the deployment
3. Verify the health probe

## Task lists

Checked and unchecked, with bold text immediately after the box.

- [ ] **Draft the schema** — add the new station fields
- [x] **Cover it with a test** — see `ingest_test.go`
- [ ] **Update the runbook**
  - [ ] nested unchecked
  - [x] nested checked

## Tight versus loose

Tight:
- one
- two
- three

Loose:

- one, with its own paragraph

- two, likewise

- three

## Intraword underscores must not italicise

Bare snake_case in prose is common. CommonMark forbids intraword emphasis, so
these stay literal:

- rds_skip_final_snapshot and rds_backup_retention_period
- some_var_name plus another_var_name in the same line
- but *this is emphasis* and **this is strong**

## Content between list items

1. First step.

   A continuation paragraph belonging to step 1.

   ```bash
   echo "and a code block too"
   ```

2. Second step.
