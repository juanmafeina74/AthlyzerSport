#!/usr/bin/env pwsh
<#
.SYNOPSIS
    Validates Helmet security headers on the running API server
.DESCRIPTION
    Sends a HEAD request to the API and checks for security headers
.EXAMPLE
    .\test-helmet-headers.ps1
#>

param(
    [string]$ApiUrl = "http://localhost:3000/api",
    [int]$Port = 3000
)

Write-Host "🔐 Testing Helmet Security Headers..." -ForegroundColor Cyan
Write-Host "Connecting to: $ApiUrl`n" -ForegroundColor Gray

# Security headers to check
$securityHeaders = @(
    'Strict-Transport-Security',
    'X-Frame-Options',
    'X-Content-Type-Options',
    'X-XSS-Protection',
    'Content-Security-Policy',
    'Referrer-Policy',
    'X-DNS-Prefetch-Control',
    'X-Download-Options',
    'X-Permitted-Cross-Domain-Policies'
)

try {
    # Try to connect to the server first
    $testConnection = Test-NetConnection -ComputerName localhost -Port $Port -WarningAction SilentlyContinue
    
    if (-not $testConnection.TcpTestSucceeded) {
        Write-Host "❌ Cannot connect to localhost:$Port" -ForegroundColor Red
        Write-Host "Make sure backend is running: npm run start:dev" -ForegroundColor Yellow
        exit 1
    }

    # Make the request
    Write-Host "📡 Sending HEAD request..." -ForegroundColor Gray
    $response = Invoke-WebRequest -Uri $ApiUrl -Method Head -SkipHttpErrorCheck -SkipCertificateCheck -ErrorAction SilentlyContinue

    Write-Host "📊 Status Code: $($response.StatusCode)`n" -ForegroundColor Green
    Write-Host "🛡️  Security Headers Found:`n" -ForegroundColor Cyan

    $foundHeaders = 0
    foreach ($header in $securityHeaders) {
        $value = $response.Headers[$header]
        if ($value) {
            Write-Host "✅ $header" -ForegroundColor Green
            if ($header -eq 'Content-Security-Policy') {
                Write-Host "   Value: $($value.Substring(0, [Math]::Min(60, $value.Length)))..." -ForegroundColor DarkGray
            } else {
                Write-Host "   Value: $value" -ForegroundColor DarkGray
            }
            $foundHeaders++
        } else {
            Write-Host "❌ $header - NOT FOUND" -ForegroundColor Yellow
        }
    }

    Write-Host "`n📈 Summary: $foundHeaders/$($securityHeaders.Count) security headers present" -ForegroundColor Cyan

    if ($foundHeaders -ge 7) {
        Write-Host "`n✅ HELMET CONFIGURATION VALIDATED SUCCESSFULLY" -ForegroundColor Green
        exit 0
    } else {
        Write-Host "`n⚠️  WARNING: Some headers are missing or Helmet may not be configured correctly" -ForegroundColor Yellow
        exit 1
    }
}
catch {
    Write-Host "❌ Error: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "`nMake sure:" -ForegroundColor Yellow
    Write-Host "  1. Backend is running: npm run start:dev" -ForegroundColor Gray
    Write-Host "  2. Database is accessible" -ForegroundColor Gray
    exit 1
}
