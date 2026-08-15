# GitHub alerts

All five types, as rendered on github.com.

> [!NOTE]
> Useful information that users should know, even when skimming content.

> [!TIP]
> Helpful advice for doing things better or more easily.

> [!IMPORTANT]
> Key information users need to know to achieve their goal.

> [!WARNING]
> Urgent info that needs immediate user attention to avoid problems.

> [!CAUTION]
> Deletes are **irreversible** here; there is no undo once the job starts.

## Alerts containing block content

> [!CAUTION]
> Rotating the signing key invalidates every cached token. Drain first:
>
> ```bash
> kubectl -n skyline scale deploy/api --replicas=0
> keyctl schedule-deletion --key-id "$KEY_ID" --pending-window-in-days 30
> ```
>
> | Step | Owner | Reversible |
> |---|---|---|
> | Drain | Platform | yes |
> | Schedule deletion | Security | for 30 days |

## A plain blockquote is not an alert

> This is an ordinary blockquote and must keep the default grey styling, not an
> alert border.
