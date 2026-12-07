# Git workflow policy

## Purpose

This policy preserves a reviewable integration branch and a production branch that always represents the deployed release. It applies to every contributor, maintainer, automation account, and Codex task.

The model is GitFlow-style with GitLab Flow practices: short-lived topic branches, traceable pull requests, continuous integration, and explicit promotion to production. We use two long-lived branches only.

## Branches and flow

| Branch    | Purpose                                                                                | Allowed inbound pull requests                                  |
| --------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `develop` | Stable integration line and default branch. Every merged commit must be release-ready. | Topic branches, `release/*`, and synchronization from `master` |
| `master`  | Production state. Its head is the deployed release and is tagged.                      | `release/*` and `hotfix/*` only                                |

All normal work starts from the latest `develop` and returns to `develop` through a pull request (PR). A release branch starts from `develop`, receives only release preparation and fixes, and is merged to `master` through a PR. Immediately afterward, merge `master` back to `develop` through a PR so that release and hotfix fixes are not lost.

Use the following branch names, with a lowercase ASCII `<slug>` of words separated by hyphens. Include an issue identifier when one exists.

| Purpose           | Pattern                                         | Example                        |
| ----------------- | ----------------------------------------------- | ------------------------------ |
| Feature           | `feat/<ticket>-<slug>`                          | `feat/123-conversation-search` |
| Defect            | `fix/<ticket>-<slug>`                           | `fix/456-readiness-timeout`    |
| Documentation     | `docs/<ticket>-<slug>`                          | `docs/78-git-policy`           |
| Tests             | `test/<ticket>-<slug>`                          | `test/91-owner-isolation`      |
| Refactor          | `refactor/<ticket>-<slug>`                      | `refactor/102-memory-port`     |
| Chore or CI       | `chore/<ticket>-<slug>` or `ci/<ticket>-<slug>` | `ci/103-cache-pnpm`            |
| Release           | `release/vX.Y.Z`                                | `release/v0.2.0`               |
| Production hotfix | `hotfix/<ticket>-<slug>`                        | `hotfix/104-mongo-connection`  |
| Synchronization   | `sync/<source>-to-<target>`                     | `sync/master-to-develop`       |

Do not create long-lived branches for environments. Deployments are identified by immutable tags on `master` (`vX.Y.Z`), not by a mutable environment branch.

## Protected branches and pull requests

`develop` and `master` are protected. No person or automation may push directly, force-push, delete either branch, or bypass the rules. Every change enters through a PR.

For PRs into either protected branch:

- Open normal work as a draft. Draft pushes run `CI / quick-check` and `CI / commit-policy` for fast feedback without starting Docker or Bruno.
- Before opening a PR, pushing a repaired PR branch, changing a PR to ready for review, or merging, run `pnpm pr:ready:guard` after committing the intended changes. This fast local guard blocks protected branches, invalid branch names, dirty readiness declarations, merge commits relative to `origin/develop`, duplicate `package.json` keys, and stale maintainer approval SHA handling.
- Before changing a PR to ready for review, run `pnpm validate` locally with Docker available.
- A ready PR runs the complete regression gate as parallel policy, integration, API, artifact, and Bruno acceptance jobs.
- Require the aggregate `CI / final-gate` status check to pass. This job uses `always()` and fails unless every named final job, `CI / quick-check`, and `CI / commit-policy` succeeded.
- Require the `Manual approval / checklist` status check to pass.
- Require a PR but, while the repository has one maintainer, require zero approving reviews. Keep dismissal of stale approvals enabled. When a second maintainer is added, require one approving review from someone other than the last pusher.
- Require all review conversations to be resolved.
- Require a linear history and use **squash merge**. The squash commit title and body must satisfy this policy.
- Delete the source branch after merge.

The manual approval job is skipped while a PR is a draft. It becomes active only when the PR is ready and is the single-maintainer substitute for a separate approving review. After the automated checks pass, the maintainer reviews the final diff, Bruno reports, and exact current head SHA. The maintainer may then check `Maintainer acceptance approval` and record the SHA directly, or explicitly say `approved`/`aprobado` in the active Codex task after those final results and SHA have been presented. In the latter case, Codex may record the checkbox and exact SHA as an administrative action on the maintainer's explicit instruction.

Codex must never infer approval from successful tests, a request to open a PR, or an approval message given before the final head existed. A new commit changes the head SHA and invalidates the prior approval until the maintainer reviews and explicitly approves the new result. The PR remains open while this check is pending or failing.

The PR title uses the same Conventional Commits format as a commit. Its description explains the problem, solution, validation, and any operational or security impact. The PR template is mandatory; use `N/A` only when a section genuinely does not apply.

Every ready PR runs the complete regression and Bruno acceptance gates described in `docs/architecture/testing-strategy.md`. Draft PRs intentionally run only the fast feedback checks. Material PRs update `docs/project/status.md` and append to `docs/project/progress-log.md` when required by `docs/project/README.md`.

If a PR branch is rejected for non-linear history or protected-branch policy, do not push through the failure or merge locally into `develop`. Create a clean topic branch from `origin/develop`, cherry-pick only the intended commits, run `pnpm pr:ready:guard`, then update the draft PR branch.

After squash merge, `develop` or `master` runs a bounded typecheck and production build smoke. It does not repeat the complete gate that already passed before merge. A failed post-merge smoke is an integration incident and must be repaired through a new policy-compliant PR.

Do not use workflow-level path filters or commit-message skip directives for required checks. GitHub can leave a required workflow pending when the workflow does not start. Job-level draft conditions are safe for iteration because GitHub reports skipped jobs successfully and draft PRs cannot merge; changing the PR to ready triggers the complete jobs.

## Commit messages

Use Conventional Commits:

```text
<type>(<optional-scope>): <short imperative description>

<optional body explaining why and impact>

<optional trailers>
```

The title is at most 72 characters, begins its description with lowercase text, has no terminal period, and is written in English. Make it a precise, imperative summary. The allowed types are:

- `feat`: product capability.
- `fix`: defect correction.
- `docs`: documentation only.
- `test`: tests only.
- `refactor`: code restructuring without intended behavior change.
- `perf`: measurable performance improvement.
- `build`: dependencies or build tooling.
- `ci`: CI/CD configuration.
- `chore`: maintenance not covered above.
- `revert`: reversal of a prior change.

Use an optional lowercase scope for the affected area, such as `api`, `health`, `config`, or `deps`. Add `!` after type or scope and a `BREAKING CHANGE: <description>` footer when a public API, configuration, or operational contract is incompatible.

Examples:

```text
feat(health): expose dependency readiness
fix(config): reject an empty MongoDB URI
test(api): cover malformed request identifiers
docs: define the repository Git workflow
ci!: require Node 24 in pull request validation

BREAKING CHANGE: Node 22 is no longer supported.
```

The repository-native `pnpm commit:check -- <range>` command validates commit titles. `pnpm branch:check -- <base> <head>` validates the allowed PR flow. CI runs both for every PR targeting `develop` or `master`. Developers should run the relevant command before pushing; they complement, rather than replace, code review.

## Releases and hotfixes

1. Create `release/vX.Y.Z` from an up-to-date `develop` after integration validation.
2. Open a PR from the release branch to `master`; allow only release notes, versioning, release validation, and release-blocking fixes.
3. After approval and CI, squash merge, create the annotated tag `vX.Y.Z` at the resulting `master` commit, and deploy that tag.
4. Open `sync/master-to-develop` and merge it through a PR.

For a production incident, create `hotfix/<ticket>-<slug>` from `master`, merge it to `master` through the same protected PR controls, tag the patch release, and synchronize `master` back into `develop` via PR.

## Repository settings

The repository administrator configures the default branch as `develop` and applies the protected-branch requirements above to `develop` and `master`. Set the required approval count to zero while there is one maintainer; raise it to one as soon as a second maintainer is added. If the hosting plan cannot enforce a setting for this private repository, the documented rule still applies; enable it when the plan supports it and retain the CI checks in this repository.

The one-time repository bootstrap that creates `master`, `develop`, and their protections is the only exception to the no-direct-push rule.

## References

- [GitLab: branch workflows](https://docs.gitlab.com/user/project/repository/branches/)
- [GitLab: branching strategies](https://docs.gitlab.com/user/project/repository/branches/strategies/)
- [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/)
- [GitHub: protected branches](https://docs.github.com/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
