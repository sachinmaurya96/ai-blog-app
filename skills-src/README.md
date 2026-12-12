# Downloadable skill sources

Each folder here is a skill that can be offered as a download: `skills-src/<folder>/SKILL.md` plus any supporting files. Point a published Skills document's **Download path** field at `skills-src/<folder>`; the build zips the folder deterministically and publishes its exact size and SHA-256 checksum.

Only folders referenced by **published** skills are packaged. Do not put secrets, personal data or large binaries here.
