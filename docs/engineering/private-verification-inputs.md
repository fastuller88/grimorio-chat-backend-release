# Private verification inputs

The audit checkout reads private corpora and original specifications through local directory links
at `evals`, `test/fixtures` and `docs/product`. Their real files live in an independently preserved
private archive. All three mounts are excluded by Git and Docker ignore rules. They are development
and verification inputs, not a public documentation surface or a new runtime knowledge source.

An authorized operator must provision the original inputs before running private evaluations.
Verify their inventory fingerprints and mount destinations. Missing inputs must fail verification;
do not replace them with neutral examples, refresh frozen expectations, or skip required checks.
No symlink or absolute private archive location should be committed. Build and publication pipelines
must honor the exclusions and independently inspect their output. Git history, source tests and old
artifacts still require a separate privacy review. The checkout is not publication-ready.
