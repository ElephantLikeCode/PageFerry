# Compare a quotation from the command line

From the module source directory, run the sample with the MoonBit toolchain.

```sh
moon run cmd/quote --target wasm-gc
```

Supply separate pages with repeated `--before` and `--after` arguments.
Add `--quote` for the selected text and `--json` to list the candidates.
Use `--prefix` or `--suffix` for a repeated phrase. For private documents,
use the plaintext package in-process to avoid storing excerpts in shell history.

### Review a phrase that wraps twice

```sh
moon run cmd/quote --target wasm-gc -- --breaks
moon run cmd/quote --target js -- --breaks --json
```

Use `--breaks` first. Without other inputs it prints two locations in a
fictional log about two piers. To check your own short quotation use
`--breaks --quote OLD_EXCERPT --after NEW_PAGE` with actual line endings.
This mode searches a single page. No option selects a winner. Offsets are
zero-based UTF-16 positions, with exclusive ends. Each dash offset is
relative to the original quote when `earlier` is true and to the entire
new page otherwise. Explanations are only for mixed breaks.
Check `truncated` before interpreting a count. Output may contain the
original text.
