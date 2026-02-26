param(
  [string]$RepoPath = "."
)

$full = Resolve-Path $RepoPath

if (-not (Test-Path (Join-Path $full ".git"))) {
  Write-Error "Указанная папка не является git-репозиторием: $full"
  exit 1
}

git -C $full config core.hooksPath .githooks
if ($LASTEXITCODE -ne 0) {
  Write-Error "Не удалось выставить core.hooksPath"
  exit 1
}

Write-Output "Git hooks path установлен: .githooks"
Write-Output "Проверка: "
git -C $full config --get core.hooksPath
