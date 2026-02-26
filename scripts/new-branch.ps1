param(
  [Parameter(Mandatory = $true)]
  [string]$Name,
  [ValidateSet("test", "feature", "hotfix")]
  [string]$Type = "test",
  [string]$Base = "develop"
)

$clean = $Name.ToLower().Trim() -replace "[^a-z0-9-]+", "-"
if ([string]::IsNullOrWhiteSpace($clean)) {
  Write-Error "Имя ветки пустое после нормализации"
  exit 1
}

$branch = "$Type/$clean"

git rev-parse --is-inside-work-tree | Out-Null
if ($LASTEXITCODE -ne 0) {
  Write-Error "Текущая папка не является git-репозиторием"
  exit 1
}

git checkout $Base
if ($LASTEXITCODE -ne 0) {
  Write-Error "Не удалось переключиться на базовую ветку $Base"
  exit 1
}

git pull

git checkout -b $branch
if ($LASTEXITCODE -ne 0) {
  Write-Error "Не удалось создать ветку $branch"
  exit 1
}

Write-Output "Создана ветка: $branch"
