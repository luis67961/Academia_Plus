$ErrorActionPreference = 'Stop'

Write-Host '1/3 Compilando y ejecutando pruebas Java...' -ForegroundColor Cyan
$maven = Get-Command mvn -ErrorAction SilentlyContinue
if ($maven) { & mvn clean verify } else { & .\mvnw.cmd clean verify }
if ($LASTEXITCODE -ne 0) { throw 'Maven termino con errores.' }

Write-Host '2/3 Ejecutando pruebas del frontend...' -ForegroundColor Cyan
$tests = @()
$tests += Get-ChildItem pruebas\*.test.mjs | ForEach-Object FullName
$tests += Get-ChildItem src\test\js\*.mjs | ForEach-Object FullName
& node --test $tests
if ($LASTEXITCODE -ne 0) { throw 'Las pruebas Node terminaron con errores.' }

Write-Host '3/3 Revisando sintaxis de los modulos JavaScript...' -ForegroundColor Cyan
Get-ChildItem -Recurse src\main\resources\static\PLUSTWENTY\js\*.js | ForEach-Object {
    & node --check $_.FullName
    if ($LASTEXITCODE -ne 0) { throw "Error de sintaxis en $($_.FullName)" }
}

Write-Host 'VALIDACION COMPLETA: proyecto listo para prueba funcional.' -ForegroundColor Green
