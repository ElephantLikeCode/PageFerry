# Compare a quotation from the command line

From the module source directory, run the sample with the MoonBit toolchain.

```sh
moon run cmd/quote --target wasm-gc
```

Supply separate pages with repeated `--before` and `--after` arguments.
Add `--quote` for the selected text and `--json` to list the candidates.
Use `--prefix` or `--suffix` for a repeated phrase. For private documents,
use the plaintext package in-process to avoid storing excerpts in shell history.
