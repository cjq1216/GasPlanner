# Contributing

## 本仓分支工作流

- `dev` 用于日常开发。功能和修复直接在 `dev` 上进行，或从 `dev` 创建短期分支，完成后合回 `dev`。
- `master` 保留已验证的整合版本。开发完成并通过相关测试后，在本仓发起 `dev` → `master` 的 Pull Request，不直接在 `master` 上开发。
- 同步源仓时，先将 `upstream/master`（`jirkapok/GasPlanner`）的更新合入本仓 `master` 并验证，再将 `master` 合回 `dev`。保留本仓提交，不用强制推送覆盖历史。
- 日常推送目标是 `origin`（`cjq1216/GasPlanner`），不是 `upstream`。

## List of contributors

* [Michael Czolko](https://github.com/mCzolko) - CNS and OTU calculations
* [Joseg Bogar](https://github.com/josefbogar) - All kinds of automated tests
* [Mark Tai](https://github.com/marktai) - UI improvements
* [Marshall Asch](https://github.com/MarshallAsch) - Various UI improvements

## Bachelor/Master's thesis

* [Denis Lebo](https://github.com/xlebod) - Profiles comparison
* [Viktor Konupčík](https://github.com/Darkvikis) - Help and learn quizzes
* [Marek Dlouhý](https://github.com/WortoxCZ) - Automated release process

