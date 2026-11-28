# Pixel Bazaar POS - Sistema de Ventas e Inventario

Sistema completo de Punto de Venta (POS) con soporte multimoneda (PEN/USD), venta por unidades y por kilogramo (kg), generador automático de códigos de barras, Kardex, arqueo de caja, exportación a Excel e impresión térmica. Compatible con **Windows (.exe)** y **Android (.apk y PWA instalable)**.

---

## 📱 Versión para Android (`.apk` automático o Instalación Directa)

Tienes **2 formas** de usar el sistema en celulares y tablets Android:

### Opción 1: Descargar el instalador `.apk` desde GitHub (Recomendado)
Este repositorio incluye `capacitor.config.json` y `.github/workflows/build-android-apk.yml` para que **GitHub compile automáticamente el archivo `.apk`** cada vez que subas cambios a la rama `main`:
1. Sube este proyecto completo a GitHub (ver pasos abajo).
2. Entra a la pestaña **Actions** de tu repositorio en GitHub.
3. Abre la ejecución de **Generar Aplicación Android (.apk)** cuando tenga el check verde ✅.
4. En **Artifacts**, descarga **`Pixel-Bazaar-POS-Android-APK`**, descomprime el `.zip` y pasa el archivo `Pixel-Bazaar-POS-Android-1.0.4.apk` a tu celular o tablet Android para instalarlo.

### Opción 2: Instalar al instante desde Google Chrome en Android (Sin esperar compilación)
1. Abre la aplicación web en **Google Chrome** desde tu celular o tablet Android.
2. Presiona el botón **Instalar App** en la barra superior (o el menú `⋮` → **Instalar aplicación**).
3. Se agregará a tu pantalla de inicio con su ícono, pantalla completa y funcionamiento sin conexión.

---

## 📦 Generar el `.exe` para Windows automáticamente desde GitHub

Este repositorio ya incluye todo configurado (`electron/main.cjs`, `electron-builder.yml` y `.github/workflows/build-exe.yml`) para que **GitHub compile automáticamente la aplicación de escritorio en `.exe` para Windows**, sin necesidad de instalar Visual Studio ni compilar manualmente en tu PC.

### Pasos para subir a GitHub y descargar tu `.exe` y `.apk`:

1. **Crea un repositorio nuevo en GitHub** (público o privado) en [github.com/new](https://github.com/new).
2. **Sube este proyecto completo** a la rama `main` (asegúrate de incluir `.github/`, `electron/` y `capacitor.config.json`):
   ```bash
   git init
   git add .
   git commit -m "Subir sistema Pixel Bazaar POS"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/TU_REPOSITORIO.git
   git push -u origin main
   ```
   *(También puedes usar **GitHub Desktop** para subir la carpeta completa sin usar comandos).*
3. **Espera unos minutos en la pestaña `Actions` de tu repositorio en GitHub:**
   - **Generar Ejecutable Windows (.exe)** → descarga `Pixel-Bazaar-POS-Windows-EXE` (`.exe` portable + instalador).
   - **Generar Aplicación Android (.apk)** → descarga `Pixel-Bazaar-POS-Android-APK` (archivo `.apk` instalable en Android).

---

## 💻 Ejecución en Desarrollo Local (Opcional)

```bash
npm install
npm run dev
```

Para compilar localmente en Windows:

```bash
set ELECTRON_BUILD=true && npm run build
npm install --no-save electron electron-builder
npx electron-builder --win --x64 --config electron-builder.yml
```
