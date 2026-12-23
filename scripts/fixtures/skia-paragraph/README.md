`JsiSkParagraph.h.txt` is the unmodified RN-Skia 2.14.0 native paragraph wrapper
from `cpp/api/JsiSkParagraph.h`, SHA-256
`6edf33ee4ae322320dbff3f9b607e53cbf57be4949f00143315c3c7a2da80c5d`.
Its MIT permission and attribution are retained in `LICENSE.md`.

The isolated patch tests use this actual pinned wrapper to verify application,
idempotence and refusal to overwrite changed dependencies, without editing the
installed native sources during a build.
