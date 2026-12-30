# public-01: comparison

Generated 2026-12-29T07:46:34.351Z from 42 cells over 27 tasks and seeds 1.

## Outcome

saturated: plain Claude Code resolved 25 of 27 at seed 1; the bed is too easy for this question and no kit reading follows

## Per arm

| Arm | Cells | Graded | Resolved | Rate | Mean USD | Total USD | Errors | Verdict source |
|---|---|---|---|---|---|---|---|---|
| B | 27 | 27 | 25 | 0.93 | 0.12 | 3.27 | 0 | {"regrade":27} |
| E | 15 | 15 | 14 | 0.93 | 0.11 | 1.63 | 0 | {"regrade":15} |

## Planned tests

| Id | Test | Statistic | Verdict |
|---|---|---|---|
| PT41 | bed validity: B resolved at seed 1, at most 21 of 30 | 25 of 27 | saturated |
| PT39 | E minus B, resolved per task (paired, 15 tasks) | mean -0.067 [-0.200, 0.000] | no evidence (interval includes 0) |
| PT40 | E over B cost ratio on the same tasks (keep: at most 1.3) | 0.99 [0.89, 1.15] | met |

## Per task

| Task | B resolved | B USD | E resolved | E USD |
|---|---|---|---|---|
| NodeBB__NodeBB-1ea9481af6125ffd6da0592ed439aa62af0bca11-vd59 | 1.00 | 0.08 | — | — |
| NodeBB__NodeBB-445b70deda20201b7d9a68f7224da751b3db728c-v4fb | 1.00 | 0.09 | — | — |
| NodeBB__NodeBB-8168c6c40707478f71b8af60300830fe554c778c-vf2c | 1.00 | 0.26 | — | — |
| NodeBB__NodeBB-f083cd559d69c16481376868c8da65172729c0ca-vnan | 1.00 | 0.09 | — | — |
| ansible__ansible-34db57a47f875d11c4068567b9ec7ace174ec4cf-v1 | 1.00 | 0.10 | 1.00 | 0.12 |
| ansible__ansible-a1569ea4ca6af5480cf0b7b3135f5e12add28a44-v0 | 1.00 | 0.10 | 1.00 | 0.08 |
| ansible__ansible-cd473dfb2fdbc97acf3293c134b21cbbcfa89ec3-vb | 1.00 | 0.12 | 1.00 | 0.09 |
| ansible__ansible-d6d2251929c84c3aa883bad7db0f19cc9ff0339e-v3 | 1.00 | 0.18 | 1.00 | 0.13 |
| ansible__ansible-ecea15c508f0e081525be036cf76bbb56dbcdd9d-vb | 1.00 | 0.37 | 0.00 | 0.32 |
| ansible__ansible-ed6581e4db2f1bec5a772213c3e186081adc162d-v0 | 1.00 | 0.07 | 1.00 | 0.08 |
| element-hq__element-web-53b42e321777a598aaf2bb3eab22d710569f | 1.00 | 0.12 | — | — |
| element-hq__element-web-ad26925bb6628260cfe0fcf90ec0a8cba381 | 1.00 | 0.17 | — | — |
| element-hq__element-web-aec454dd6feeb93000380523cbb0b3681c02 | 1.00 | 0.21 | — | — |
| internetarchive__openlibrary-1894cb48d6e7fb498295a5d3ed0596f | 1.00 | 0.13 | — | — |
| internetarchive__openlibrary-630221ab686c64e75a2ce253c893c03 | 0.00 | 0.15 | — | — |
| internetarchive__openlibrary-6e889f4a733c9f8ce9a9bd2ec6a9344 | 0.00 | 0.10 | — | — |
| internetarchive__openlibrary-6fdbbeee4c0a7e976ff3e46fb1d36f4 | 1.00 | 0.09 | — | — |
| qutebrowser__qutebrowser-1943fa072ec3df5a87e18a23b0916f134c1 | 1.00 | 0.10 | 1.00 | 0.09 |
| qutebrowser__qutebrowser-1af602b258b97aaba69d2585ed499d95e23 | 1.00 | 0.08 | 1.00 | 0.11 |
| qutebrowser__qutebrowser-36ade4bba504eb96f05d32ceab9972df7eb | 1.00 | 0.07 | 1.00 | 0.07 |
| qutebrowser__qutebrowser-3fd8e12949b8feda401930574facf09dd41 | 1.00 | 0.05 | 1.00 | 0.06 |
| qutebrowser__qutebrowser-70248f256f93ed9b1984494d0a1a919ddd7 | 1.00 | 0.07 | 1.00 | 0.09 |
| qutebrowser__qutebrowser-a84ecfb80a00f8ab7e341372560458e3f9c | 1.00 | 0.05 | 1.00 | 0.06 |
| qutebrowser__qutebrowser-e57b6e0eeeb656eb2c84d6547d5a0a7333e | 1.00 | 0.07 | 1.00 | 0.10 |
| qutebrowser__qutebrowser-ebfe9b7aa0c4ba9d451f993e08955004aae | 1.00 | 0.15 | 1.00 | 0.14 |
| qutebrowser__qutebrowser-f91ace96223cac8161c16dd061907e138fe | 1.00 | 0.07 | 1.00 | 0.09 |
| tutao__tutanota-de49d486feef842101506adf040a0f00ded59519-v10 | 1.00 | 0.14 | — | — |
