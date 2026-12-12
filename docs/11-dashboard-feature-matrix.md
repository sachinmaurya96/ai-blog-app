# WordPress-style capability matrix
| Capability | Implementation | Scope |
|---|---|---|
| Create/edit/draft/publish posts | Native Outstatic | Required |
| Cover images and content uploads | Native Outstatic + build media pipeline | Required |
| Categories, authors, skills, pages | Native collections/custom fields | Required |
| Revision history | Git commits and rollback | Required |
| SEO fields | Custom fields + validated metadata | Required |
| SEO report | Local companion / CLI | Required |
| Search | Pagefind on public export | Required |
| Subscribers and preferences | Resend provider or confirmed form provider | Required when configured |
| Newsletter preview and manual campaign | Local preview + provider dashboard | Required when configured |
| New post automatic email | Optional gated Worker + DO | After owner verification |
| Scheduled posts | Optional approved automation | Not native assumption |
| Site settings | Validated repo config | Required |
| Analytics | GA4/GSC actual dashboards; optional import | Required links/setup |
| AdSense | Off/verify/live + owner config | Required readiness |
| Multi-user editorial roles | GitHub permissions; paid advanced roles excluded | Later |
| Public user accounts/comments | Not required | Out of scope |
| Plugin marketplace, arbitrary PHP/JS | Not required; unsafe and costly | Out of scope |

This is a purpose-built publishing system rather than a full WordPress plugin ecosystem. Use real native CMS features rather than a cosmetic replica. A remote admin panel is optional; local dashboard is the free-first default.
