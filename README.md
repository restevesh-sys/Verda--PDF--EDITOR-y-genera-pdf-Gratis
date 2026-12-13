# VerdaPDF — Estudio Editorial de PDF y OCR

Suite gratuita, funcional y 100% privada para editar, firmar, extraer texto (nativo y OCR), unir, dividir, optimizar y generar imágenes en alta resolución directamente en el navegador.

- **Sin servidor ni base de datos:** Todo se procesa localmente en el dispositivo del usuario.
- **Sin claves API:** No requiere secretos ni variables de entorno.
- **Formatos soportados:** PDF, PNG, JPG y WebP (exportación hasta 400 DPI).

## Desarrollo local

```bash
npm install
npm run dev
```

## Compilación para producción

```bash
npm run build
```

Los archivos estáticos listos para publicar se generan en la carpeta `dist/`.

## Despliegue en Cloudflare Pages

1. Conecta tu repositorio de GitHub en **Cloudflare Pages**.
2. Configura los parámetros de compilación:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Variable de entorno:** `NODE_VERSION` = `22`
3. Haz clic en **Save and Deploy**.

---

Firmado por **Ai studio RestevesH**.
