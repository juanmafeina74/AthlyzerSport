# Validación de Headers de Seguridad Helmet

## 📋 Descripción

Este documento explica cómo validar que los headers de seguridad Helmet están siendo servidos correctamente por el API backend.

## 🚀 Procedimiento de Validación

### Paso 1: Iniciar el Backend

```bash
cd backend
npm run start:dev
```

Espera a ver el mensaje:
```
[Nest] XXXX  - DD/MM/YYYY, HH:MM:SS     LOG [NestFactory] Starting Nest application...
```

### Paso 2: Ejecutar el Test de Headers (en otra terminal)

#### Opción A: PowerShell Script (Windows)

```bash
cd backend
.\test-helmet-headers.ps1
```

**Salida esperada:**
```
🔐 Testing Helmet Security Headers...
Connecting to: http://localhost:3000/api

📡 Sending HEAD request...
📊 Status Code: 200

🛡️  Security Headers Found:

✅ Strict-Transport-Security
   Value: max-age=31536000; includeSubDomains; preload
✅ X-Frame-Options
   Value: DENY
✅ X-Content-Type-Options
   Value: nosniff
✅ X-XSS-Protection
   Value: 1; mode=block
✅ Content-Security-Policy
   Value: default-src 'self'; script-src 'self'; style-src...
✅ Referrer-Policy
   Value: strict-origin-when-cross-origin
✅ X-DNS-Prefetch-Control
   Value: off
✅ X-Download-Options
   Value: noopen
✅ X-Permitted-Cross-Domain-Policies
   Value: none

📈 Summary: 9/9 security headers present

✅ HELMET CONFIGURATION VALIDATED SUCCESSFULLY
```

#### Opción B: curl Command (Linux/Mac o WSL)

```bash
curl -i -H "Authorization: Bearer test" http://localhost:3000/api
```

**Busca estos headers en la respuesta:**
```
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
X-XSS-Protection: 1; mode=block
Content-Security-Policy: ...
Referrer-Policy: strict-origin-when-cross-origin
X-DNS-Prefetch-Control: off
X-Download-Options: noopen
X-Permitted-Cross-Domain-Policies: none
```

#### Opción C: Python Script

```bash
python3 test-helmet-headers.py
```

Crear `backend/test-helmet-headers.py`:
```python
import http.client
import sys

def test_helmet_headers():
    print("🔐 Testing Helmet Security Headers...\n")
    
    headers_to_check = [
        'Strict-Transport-Security',
        'X-Frame-Options',
        'X-Content-Type-Options',
        'X-XSS-Protection',
        'Content-Security-Policy',
        'Referrer-Policy',
        'X-DNS-Prefetch-Control',
        'X-Download-Options',
        'X-Permitted-Cross-Domain-Policies'
    ]
    
    try:
        conn = http.client.HTTPConnection('localhost', 3000)
        conn.request('HEAD', '/api')
        response = conn.getresponse()
        
        print(f"📊 Status Code: {response.status}\n")
        print("🛡️  Security Headers Found:\n")
        
        found_headers = 0
        for header in headers_to_check:
            value = response.headers.get(header)
            if value:
                print(f"✅ {header}")
                if header == 'Content-Security-Policy':
                    print(f"   Value: {value[:60]}...")
                else:
                    print(f"   Value: {value}")
                found_headers += 1
            else:
                print(f"❌ {header} - NOT FOUND")
        
        print(f"\n📈 Summary: {found_headers}/{len(headers_to_check)} headers present")
        
        if found_headers >= 7:
            print("\n✅ HELMET CONFIGURATION VALIDATED SUCCESSFULLY")
            return 0
        else:
            print("\n⚠️  Some headers are missing")
            return 1
            
    except ConnectionRefusedError:
        print("❌ Cannot connect to localhost:3000")
        print("Make sure backend is running: npm run start:dev")
        return 1
    except Exception as e:
        print(f"❌ Error: {e}")
        return 1
    finally:
        conn.close()

if __name__ == '__main__':
    sys.exit(test_helmet_headers())
```

### Paso 3: Verificar Resultado

✅ Si ves **9/9 headers** o **7+/9**, Helmet está correctamente configurado.

❌ Si ves **0/9 headers**, verifica:
1. Backend está ejecutándose en puerto 3000
2. main.ts tiene importación y configuración de helmet
3. No hay errores en la consola del backend

## 📊 Headers de Seguridad Explicados

| Header | Propósito | Valor |
|--------|----------|-------|
| **Strict-Transport-Security** | Fuerza HTTPS | 1 año + subdomains |
| **X-Frame-Options** | Previene clickjacking | DENY (nunca iframe) |
| **X-Content-Type-Options** | Previene MIME sniffing | nosniff |
| **X-XSS-Protection** | Protección XSS | enabled |
| **Content-Security-Policy** | Controla recursos cargables | restrictiva |
| **Referrer-Policy** | Privacidad del referrer | strict-origin |
| **X-DNS-Prefetch-Control** | Desactiva DNS prefetch | off |
| **X-Download-Options** | Protección descarga IE | noopen |
| **X-Permitted-Cross-Domain-Policies** | Flash security | none |

## 🧪 Testing de CSP

Para verificar que la Content-Security-Policy es correcta:

```bash
# Frontend React debe funcionar con CSP actual
npm run dev  # En otra terminal desde frontend/

# Si hay errores de CSP en console:
# - Volver a main.ts
# - Ajustar directivas de CSP según el error
# - Reiniciar backend
```

## 🔍 Troubleshooting

### "Cannot connect to localhost:3000"
- Verifica que `npm run start:dev` está ejecutándose en backend/
- Verifica que puerto 3000 no está bloqueado por firewall

### "0/9 headers found"
- Verifica backend/src/main.ts tiene `import helmet from 'helmet'`
- Verifica `app.use(helmet({...}))` está llamado ANTES de `app.enableCors()`
- Reinicia backend
- Revisa logs de error

### "CSP blocking resource"
- Si assets CSS/JS no se cargan en frontend
- Ajusta CSP directives en main.ts (ej: añadir CDN a scriptSrc)
- Recompila backend

## 📚 Referencias

- [Helmet.js Documentation](https://helmetjs.github.io/)
- [OWASP Security Headers](https://owasp.org/www-project-secure-headers/)
- [MDN Content-Security-Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Content-Security-Policy)

---

**Próximos pasos:** Integrar validación de headers en CI/CD pipeline
