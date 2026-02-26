# Git Workflow (FLIRTY)

## Ветки

- `main`: только стабильный код для продакшена.
- `develop`: интеграционная ветка перед релизом.
- `feature/<задача>`: разработка новой фичи.
- `test/<задача>`: экспериментальные изменения и тесты.
- `hotfix/<задача>`: срочные исправления для `main`.

## Базовый процесс

1. Всегда начинайте с `develop` или `main` (в зависимости от задачи).
2. Создавайте отдельную ветку для задачи.
3. Делайте коммиты маленькими и осмысленными.
4. Мержите через Pull Request.
5. Никогда не пушьте экспериментальные правки прямо в `main`.

## Pre-commit hooks

В проекте используются локальные git-hooks из папки `.githooks`.

Установка:

```powershell
cd flirty-platform
.\scripts\setup-hooks.ps1
```

Что проверяется перед коммитом:

- merge conflict markers
- вероятные утечки секретов в staged-патче
- синтаксис измененных backend JS (`node --check`)

Дополнительно проверяется формат commit message (conventional commits).

## Примеры команд

```bash
git checkout develop
git pull

git checkout -b feature/matching-refactor
# работа...
git add .
git commit -m "feat: improve matching filters"

git push -u origin feature/matching-refactor
```

Для тестовой ветки:

```bash
git checkout develop
git checkout -b test/payment-mock
```

## Правила безопасности

- Перед merge в `main` убедитесь, что локально проект собирается.
- Секреты не коммитить (использовать только `.env.example`).
- Любые risky-изменения проводить в `test/*` ветках.
