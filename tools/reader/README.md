# Reader build input

The compressed file holds the exact static HTML from [the 0.11 Pages commit](https://github.com/ElephantLikeCode/PageFerry/blob/72d8787472386ef6b4577ffae91634396301db70/index.html).
The extracted file is 6,900,230 bytes, SHA-256
`864637c533fe60a8c906680b51acce8069c5c0a466149b0b9be9b060997accbb`.
It includes synthetic examples and bundled browser dependencies.
See [notices](../../THIRD_PARTY_NOTICES.md) and [license](../../LICENSE).

The [reader build](../reader_kit.py) compiles the MoonBit adapters, applies
the changes in order, and verifies each resulting document. This is an
incremental rebuild from a frozen public reader. It does not recompile the
older PDF.js bundle or the baseline matcher. Replacing that input requires
rechecking the historical comparisons and intermediate digests.
It never reads an unrelated dist/index.html. The Mooncakes library is built
directly from MoonBit sources and does not ship this input.
